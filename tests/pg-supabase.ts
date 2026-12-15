import type { SupabaseClient } from "@supabase/supabase-js";
import type { TestDb } from "./partner-db";

/**
 * A Supabase query-builder double that runs REAL SQL on an in-process
 * Postgres (PGlite). Unlike refundDb it executes the migrations' foreign keys,
 * constraints and triggers, so a test can prove what the database does, e.g.
 * that deleting a user leaves an owed refund behind, unlinked.
 *
 * Covers only the builder calls the refund and deletion code makes. Errors come
 * back as `{ error: { message, code } }`, as PostgREST would return them.
 */
type Filter = { sql: (n: () => string) => string; args: unknown[] };

function param(value: unknown) {
  if (value !== null && typeof value === "object" && !Array.isArray(value) && !(value instanceof Date)) {
    return JSON.stringify(value);
  }
  return value;
}

function plain(row: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) out[k] = v instanceof Date ? v.toISOString() : v;
  return out;
}

const ident = (name: string) => {
  if (!/^[a-z_][a-z0-9_]*$/.test(name)) throw new Error(`pgSupabase: unexpected identifier ${name}`);
  return `"${name}"`;
};

export function pgSupabase(db: TestDb, extra: Record<string, unknown> = {}) {
  const client = {
    ...extra,
    rpc: async () => ({ data: null, error: { message: "rpc not supported by pgSupabase" } }),
    from(table: string) {
      let op: "select" | "update" | "upsert" | "insert" | "delete" = "select";
      let values: Record<string, unknown> = {};
      let conflict = "id";
      let ignore = false;
      let single = false;
      let max: number | null = null;
      let sort: { col: string; ascending: boolean; nullsFirst?: boolean } | null = null;
      const filters: Filter[] = [];
      const where = (sql: Filter["sql"], ...args: unknown[]) => {
        filters.push({ sql, args });
        return q;
      };
      const q = {
        select() { return q; },
        update(v: Record<string, unknown>) { op = "update"; values = v; return q; },
        insert(v: Record<string, unknown>) { op = "insert"; values = v; return q; },
        delete() { op = "delete"; return q; },
        upsert(v: Record<string, unknown>, opts?: { onConflict?: string; ignoreDuplicates?: boolean }) {
          op = "upsert"; values = v; conflict = opts?.onConflict ?? "id"; ignore = !!opts?.ignoreDuplicates; return q;
        },
        eq: (k: string, v: unknown) => where((n) => `${ident(k)} = ${n()}`, v),
        neq: (k: string, v: unknown) => where((n) => `${ident(k)} <> ${n()}`, v),
        gte: (k: string, v: unknown) => where((n) => `${ident(k)} >= ${n()}`, v),
        lte: (k: string, v: unknown) => where((n) => `${ident(k)} <= ${n()}`, v),
        lt: (k: string, v: unknown) => where((n) => `${ident(k)} < ${n()}`, v),
        like: (k: string, v: unknown) => where((n) => `${ident(k)} like ${n()}`, v),
        in: (k: string, v: unknown[]) => where((n) => `${ident(k)}::text = any(${n()}::text[])`, v.map(String)),
        is(k: string, v: null) {
          if (v !== null) throw new Error("pgSupabase: is() supports null only");
          return where(() => `${ident(k)} is null`);
        },
        not(k: string, operator: string, v: null) {
          if (operator !== "is" || v !== null) throw new Error("pgSupabase: not() supports is null only");
          return where(() => `${ident(k)} is not null`);
        },
        order(col: string, o?: { ascending?: boolean; nullsFirst?: boolean }) {
          sort = { col, ascending: o?.ascending ?? true, nullsFirst: o?.nullsFirst }; return q;
        },
        limit(n: number) { max = n; return q; },
        maybeSingle() { single = true; return q; },
        then(resolve: (value: unknown) => unknown, reject?: (err: unknown) => unknown) {
          return run().then(resolve, reject);
        },
      };

      async function run() {
        const args: unknown[] = [];
        const next = () => `$${args.length}`;
        const push = (v: unknown) => { args.push(param(v)); return next(); };
        const whereSql = () => {
          if (!filters.length) return "";
          return " where " + filters.map((f) => {
            let i = 0;
            return f.sql(() => push(f.args[i++]));
          }).join(" and ");
        };
        let sql: string;
        const t = `public.${ident(table)}`;
        if (op === "select") {
          sql = `select * from ${t}${whereSql()}`;
          if (sort) sql += ` order by ${ident(sort.col)} ${sort.ascending ? "asc" : "desc"}${sort.nullsFirst ? " nulls first" : ""}`;
          if (max !== null) sql += ` limit ${max}`;
        } else if (op === "update") {
          const set = Object.entries(values).map(([k, v]) => `${ident(k)} = ${push(v)}`).join(", ");
          sql = `update ${t} set ${set}${whereSql()} returning *`;
        } else if (op === "delete") {
          sql = `delete from ${t}${whereSql()} returning *`;
        } else {
          const cols = Object.keys(values);
          const vals = cols.map((c) => push(values[c]));
          sql = `insert into ${t} (${cols.map(ident).join(", ")}) values (${vals.join(", ")})`;
          if (op === "upsert") {
            sql += ignore
              ? ` on conflict (${ident(conflict)}) do nothing`
              : ` on conflict (${ident(conflict)}) do update set ${cols.map((c) => `${ident(c)} = excluded.${ident(c)}`).join(", ")}`;
          }
          sql += " returning *";
        }
        try {
          const { rows } = await db.query<Record<string, unknown>>(sql, args);
          const data = rows.map(plain);
          return { data: single ? (data[0] ?? null) : data, error: null };
        } catch (err) {
          const e = err as { message?: string; code?: string };
          return { data: null, error: { message: e.message ?? String(err), code: e.code } };
        }
      }
      return q;
    },
  };
  return client as unknown as SupabaseClient;
}
