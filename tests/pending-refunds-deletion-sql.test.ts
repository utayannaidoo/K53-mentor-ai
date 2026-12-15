import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { freshPglite, hasPartnerDb, type TestDb } from "./partner-db";

/**
 * 0047 against real Postgres, on top of the refund migrations before it:
 * deleting a user keeps their owed refund (unlinked), the receipt snapshot is
 * cleared in the same write that settles a row, the migration re-runs cleanly
 * (prod applies migrations by hand), and nothing about access changed.
 */
const USER = "20000000-0000-0000-0000-000000000001";
const BOOT = 60_000;
const FILES = [
  "0028_pending_refunds.sql",
  "0045_pending_refunds_manual.sql",
  "0046_refund_lifecycle_and_alerts.sql",
  "0047_pending_refunds_survive_deletion.sql",
];

describe.skipIf(!hasPartnerDb)("0047 pending_refunds survive account deletion", () => {
  let db: TestDb | null = null;
  afterEach(async () => {
    await db?.close();
    db = null;
  });

  async function migrated(): Promise<TestDb> {
    const fresh = await freshPglite();
    await fresh.exec(`create role anon; create role authenticated; create role service_role bypassrls;
      create schema auth; create table auth.users(id uuid primary key);
      insert into auth.users values ('${USER}');`);
    for (const file of FILES) await fresh.exec(readFileSync(`supabase/migrations/${file}`, "utf8"));
    db = fresh;
    return fresh;
  }

  it("deleting the user keeps every refund row, unlinked, whatever its status", async () => {
    const sql = await migrated();
    for (const status of ["queued", "submitting", "processing", "needs_attention", "failed", "refunded"]) {
      await sql.query("insert into pending_refunds(user_id, transaction_reference, status) values ($1, $2, $2)", [USER, status]);
    }
    await sql.query("delete from auth.users where id = $1", [USER]);
    const { rows } = await sql.query<{ n: number; linked: number }>(
      "select count(*)::int as n, count(user_id)::int as linked from pending_refunds",
    );
    expect(rows[0]).toEqual({ n: 6, linked: 0 });
  }, BOOT);

  it("still refuses a user id that never existed", async () => {
    const sql = await migrated();
    await expect(
      sql.query("insert into pending_refunds(user_id, transaction_reference) values ('20000000-0000-0000-0000-000000000009', 'r')"),
    ).rejects.toThrow(/pending_refunds_user_id_fkey/);
  }, BOOT);

  it("still allows only one row per charge", async () => {
    const sql = await migrated();
    await sql.query("insert into pending_refunds(user_id, transaction_reference) values (null, 'ref_1')");
    await expect(sql.query("insert into pending_refunds(user_id, transaction_reference) values (null, 'ref_1')")).rejects.toThrow();
  }, BOOT);

  it("clears the receipt address in the write that settles the row, and only then", async () => {
    const sql = await migrated();
    await sql.query(
      "insert into pending_refunds(user_id, transaction_reference, status, receipt_email) values (null, 'ref_1', 'queued', 'a@example.com')",
    );
    for (const status of ["submitting", "processing", "needs_attention", "failed"]) {
      await sql.query("update pending_refunds set status = $1", [status]);
      const { rows } = await sql.query<{ receipt_email: string | null }>("select receipt_email from pending_refunds");
      expect(rows[0].receipt_email, status).toBe("a@example.com");
    }
    const { rows } = await sql.query<{ receipt_email: string | null; manual_reference: string }>(
      `update pending_refunds set status = 'refunded', refunded_at = now(), manual_reference = 'FNB 1'
        returning receipt_email, manual_reference`,
    );
    expect(rows[0]).toEqual({ receipt_email: null, manual_reference: "FNB 1" });
    // A settled row can never be given one back.
    await sql.query("update pending_refunds set receipt_email = 'b@example.com'");
    const after = await sql.query<{ receipt_email: string | null }>("select receipt_email from pending_refunds");
    expect(after.rows[0].receipt_email).toBeNull();
  }, BOOT);

  it("re-runs cleanly and leaves the table service-only", async () => {
    const sql = await migrated();
    await sql.exec(readFileSync("supabase/migrations/0047_pending_refunds_survive_deletion.sql", "utf8"));
    const { rows } = await sql.query<{ rls: boolean; policies: number; anon: boolean; nullable: string; action: string; triggers: number }>(`
      select c.relrowsecurity as rls,
        (select count(*)::int from pg_policies where tablename = 'pending_refunds') as policies,
        has_table_privilege('anon', 'pending_refunds', 'SELECT') as anon,
        (select is_nullable from information_schema.columns where table_name = 'pending_refunds' and column_name = 'user_id') as nullable,
        (select confdeltype::text from pg_constraint where conname = 'pending_refunds_user_id_fkey') as action,
        (select count(*)::int from pg_trigger where tgrelid = c.oid and not tgisinternal) as triggers
      from pg_class c where c.oid = 'pending_refunds'::regclass`);
    // confdeltype 'n' = SET NULL.
    expect(rows[0]).toEqual({ rls: true, policies: 0, anon: false, nullable: "YES", action: "n", triggers: 1 });
    const fn = await sql.query<{ anon: boolean; authenticated: boolean }>(`select
      has_function_privilege('anon', 'public.pending_refunds_scrub_receipt()', 'EXECUTE') as anon,
      has_function_privilege('authenticated', 'public.pending_refunds_scrub_receipt()', 'EXECUTE') as authenticated`);
    expect(fn.rows[0]).toEqual({ anon: false, authenticated: false });
  }, BOOT);
});
