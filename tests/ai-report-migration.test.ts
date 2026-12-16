import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { freshPglite, hasPartnerDb, type TestDb } from "./partner-db";

/**
 * Migration 0048, ai_content_reports, under the conditions that matter in
 * production: `authenticated` without BYPASSRLS, `service_role` with it,
 * `auth.uid()` read from the JWT claims as PostgREST sets them, and Supabase's
 * default privileges, which grant everything on a new public table to anon
 * and authenticated. A migration that forgot to revoke them would pass on a
 * vanilla Postgres and leak in production, so the stub recreates them.
 */

const LEARNER = "30000000-0000-0000-0000-000000000001";
const OTHER = "30000000-0000-0000-0000-000000000002";

async function reportsDb(): Promise<TestDb> {
  const db = await freshPglite();
  await db.exec(`
    create role anon nologin;
    create role authenticated nologin;
    create role service_role nologin bypassrls;
    create schema auth;
    grant usage on schema auth to anon, authenticated, service_role;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$
      select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid
    $$;
    grant execute on function auth.uid() to anon, authenticated, service_role;
    grant usage on schema public to anon, authenticated, service_role;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    insert into auth.users values ('${LEARNER}'), ('${OTHER}');
  `);
  await db.exec(readFileSync("supabase/migrations/0048_ai_content_reports.sql", "utf8"));
  return db;
}

/** Run `sql` as a PostgREST request would: a role, and for a learner their JWT. */
async function as(db: TestDb, role: "anon" | "authenticated" | "service_role", sql: string, sub?: string) {
  await db.exec(`reset role; select set_config('request.jwt.claims', '${sub ? JSON.stringify({ sub }) : ""}', false);`);
  await db.exec(`set role ${role}`);
  try {
    return await db.query(sql);
  } finally {
    await db.exec("reset role");
  }
}

const insertFor = (userId: string, extra = "") =>
  `insert into public.ai_content_reports (user_id, surface, reason, reply${extra ? ", note" : ""})
   values ('${userId}', 'tutor', 'unsafe', 'Speed up at amber.'${extra ? `, '${extra}'` : ""})`;

describe.skipIf(!hasPartnerDb)("migration 0048: ai_content_reports", () => {
  it("lets a learner insert their own report, and nothing else", async () => {
    const db = await reportsDb();
    try {
      await as(db, "authenticated", insertFor(LEARNER), LEARNER);
      // Someone else's id: RLS's WITH CHECK refuses it.
      await expect(as(db, "authenticated", insertFor(OTHER), LEARNER)).rejects.toThrow(/row-level security/);
      // No reading, not even their own rows.
      await expect(as(db, "authenticated", "select * from public.ai_content_reports", LEARNER)).rejects.toThrow(
        /permission denied/,
      );
      // Append-only: no update or delete through the API.
      await expect(
        as(db, "authenticated", "update public.ai_content_reports set reason = 'other'", LEARNER),
      ).rejects.toThrow(/permission denied/);
      await expect(as(db, "authenticated", "delete from public.ai_content_reports", LEARNER)).rejects.toThrow(
        /permission denied/,
      );
      // Signed out: nothing at all.
      await expect(as(db, "anon", insertFor(LEARNER))).rejects.toThrow(/permission denied/);
      await expect(as(db, "anon", "select * from public.ai_content_reports")).rejects.toThrow(/permission denied/);
    } finally {
      await db.close();
    }
  }, 60_000);

  it("is read by the service role only, and goes with the account", async () => {
    const db = await reportsDb();
    try {
      await as(db, "authenticated", insertFor(LEARNER), LEARNER);
      const { rows } = await as(db, "service_role", "select user_id, surface, reason from public.ai_content_reports");
      expect(rows).toEqual([{ user_id: LEARNER, surface: "tutor", reason: "unsafe" }]);
      await expect(
        as(db, "service_role", "update public.ai_content_reports set reason = 'other'"),
      ).rejects.toThrow(/permission denied/);

      const privileges = await db.query<{ anon: boolean; auth_select: boolean; rls: boolean }>(`select
        has_table_privilege('anon', 'public.ai_content_reports', 'INSERT') as anon,
        has_table_privilege('authenticated', 'public.ai_content_reports', 'SELECT') as auth_select,
        relrowsecurity as rls
        from pg_class where oid = 'public.ai_content_reports'::regclass`);
      expect(privileges.rows[0]).toEqual({ anon: false, auth_select: false, rls: true });

      await db.exec(`delete from auth.users where id = '${LEARNER}'`);
      const after = await db.query("select count(*)::int as n from public.ai_content_reports");
      expect(after.rows[0]).toEqual({ n: 0 });
    } finally {
      await db.close();
    }
  }, 60_000);

  it("holds the stored text to the route's limits and its known values", async () => {
    const db = await reportsDb();
    try {
      const bad = [
        `insert into public.ai_content_reports (user_id, surface, reason, reply) values ('${LEARNER}', 'landing', 'unsafe', 'x')`,
        `insert into public.ai_content_reports (user_id, surface, reason, reply) values ('${LEARNER}', 'tutor', 'spam', 'x')`,
        `insert into public.ai_content_reports (user_id, surface, reason, reply) values ('${LEARNER}', 'tutor', 'other', '')`,
        `insert into public.ai_content_reports (user_id, surface, reason, reply) values ('${LEARNER}', 'tutor', 'other', repeat('x', 3001))`,
        `insert into public.ai_content_reports (user_id, surface, reason, reply, prompt) values ('${LEARNER}', 'tutor', 'other', 'x', repeat('x', 1001))`,
        `insert into public.ai_content_reports (user_id, surface, reason, reply, note) values ('${LEARNER}', 'tutor', 'other', 'x', repeat('x', 501))`,
      ];
      for (const sql of bad) await expect(as(db, "service_role", sql), sql).rejects.toThrow(/violates check/);
    } finally {
      await db.close();
    }
  }, 60_000);

  it("matches the surfaces and reasons the route accepts", async () => {
    const { AI_REPORT_SURFACES, AI_REPORT_REASONS, AI_REPORT_REPLY_MAX, AI_REPORT_PROMPT_MAX, AI_REPORT_NOTE_MAX } =
      await import("@/lib/ai/report");
    const sql = readFileSync("supabase/migrations/0048_ai_content_reports.sql", "utf8");
    for (const s of AI_REPORT_SURFACES) expect(sql).toContain(`'${s}'`);
    for (const r of AI_REPORT_REASONS) expect(sql).toContain(`'${r.id}'`);
    expect(sql).toContain(`between 1 and ${AI_REPORT_REPLY_MAX}`);
    expect(sql).toContain(`char_length(prompt) <= ${AI_REPORT_PROMPT_MAX}`);
    expect(sql).toContain(`char_length(note) <= ${AI_REPORT_NOTE_MAX}`);
  });
});
