import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { freshPglite, hasPartnerDb, type TestDb } from "./partner-db";
import { pgSupabase } from "./pg-supabase";

/**
 * A money-back refund owed when the learner deletes their account must still
 * be paid (docs/mobile/handoff.md, "Account deletion", finding 1).
 *
 * Runs the delete route, the refund cron and the refund webhook against real
 * Postgres with the real refund migrations (0028, 0045, 0046, 0047), so the
 * foreign key that used to cascade the debt away, and the trigger that scrubs
 * the receipt address, are what is under test, not a double of them.
 */

const USER = { id: "30000000-0000-0000-0000-000000000001", email: "leaver@example.com", identities: [{ provider: "google" }] };
const REF = "ref_leaver";
const BOOT = 60_000;

const state = vi.hoisted(() => ({ db: null as TestDb | null }));

vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  after: vi.fn(),
}));
vi.mock("@/lib/ai/rate-limit", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/ai/rate-limit")>()),
  clientIp: () => "203.0.113.7",
  limitCheckout: async () => ({ success: true, retryAfter: 0 }),
  limitUserDaily: async () => ({ success: true, retryAfter: 0 }),
}));
vi.mock("@/lib/env", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/env")>()),
  isSupabaseConfigured: true,
  isPaystackConfigured: true,
  supabaseConfig: { url: "https://stub.supabase.co", anonKey: "anon" },
}));
vi.mock("@/lib/supabase/server", async () => {
  const { pgSupabase } = await import("./pg-supabase");
  return {
    createClient: async () => {
      const client = pgSupabase(state.db!) as unknown as Record<string, unknown>;
      return { ...client, from: (client.from as (t: string) => unknown).bind(client), auth: { getUser: async () => ({ data: { user: USER } }) } };
    },
  };
});
vi.mock("@/lib/supabase/admin", async () => {
  const { pgSupabase } = await import("./pg-supabase");
  return {
    createAdminClient: () =>
      pgSupabase(state.db!, {
        auth: {
          admin: {
            deleteUser: async (id: string) => {
              try {
                await state.db!.query("delete from auth.users where id = $1", [id]);
                return { error: null };
              } catch (err) {
                return { error: { message: (err as Error).message } };
              }
            },
          },
        },
      }),
  };
});
vi.mock("@/lib/billing/subscription-cancel", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/billing/subscription-cancel")>()),
  disableActiveSubscriptions: vi.fn(async () => 1),
}));
vi.mock("@/lib/billing/school-billing", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/billing/school-billing")>()),
  routeSchoolEvent: vi.fn(async () => "learner"),
}));
vi.mock("@/lib/paystack/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/paystack/client")>()),
  refundTransaction: vi.fn(),
  verifyTransaction: vi.fn(),
  listTransactionRefunds: vi.fn(),
  fetchRefund: vi.fn(),
}));
vi.mock("@/lib/account/deletion-code", () => ({ verifyDeletionCode: async () => true }));
vi.mock("@/lib/leads/plan-lead-store", () => ({ forgetPlanLead: vi.fn(async () => {}) }));
vi.mock("@/lib/notify/email", () => ({ isEmailConfigured: true, sendEmail: vi.fn(async () => true) }));

import { PaystackError, refundTransaction, verifyTransaction, listTransactionRefunds } from "@/lib/paystack/client";
import { sendEmail } from "@/lib/notify/email";

async function database(): Promise<TestDb> {
  const db = await freshPglite();
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth;
    create table auth.users(id uuid primary key, email text);
    create table public.profiles(id uuid primary key references auth.users(id) on delete cascade, email text, full_name text);
    create table public.subscriptions(
      user_id uuid primary key references auth.users(id) on delete cascade,
      tier text, status text, provider_customer_id text, last_charge_reference text,
      paid_at timestamptz, money_back_used boolean not null default false,
      refunded_at timestamptz, cancel_at_period_end boolean not null default false,
      current_period_end timestamptz);
  `);
  for (const file of [
    "0028_pending_refunds.sql",
    "0045_pending_refunds_manual.sql",
    "0046_refund_lifecycle_and_alerts.sql",
    "0047_pending_refunds_survive_deletion.sql",
  ]) {
    await db.exec(readFileSync(`supabase/migrations/${file}`, "utf8"));
  }
  await db.query("insert into auth.users values ($1, $2)", [USER.id, USER.email]);
  await db.query("insert into public.profiles values ($1, $2, 'Lebo Leaver')", [USER.id, USER.email]);
  await db.query(
    `insert into public.subscriptions(user_id, tier, status, provider_customer_id, last_charge_reference, paid_at)
     values ($1, 'premium', 'active', 'CUS_1', $2, now() - interval '2 days')`,
    [USER.id, REF],
  );
  return db;
}

async function deleteAccount() {
  const { POST } = await import("@/app/api/account/delete/route");
  return POST(
    new Request("https://k53mentorai.co.za/api/account/delete", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ code: "123456" }),
    }),
  );
}

async function one<T = Record<string, unknown>>(sql: string, args: unknown[] = []) {
  return (await state.db!.query<T>(sql, args)).rows[0];
}
const refund = () =>
  one<{ user_id: string | null; status: string; receipt_email: string | null; attempts: number }>(
    "select user_id, status, receipt_email, attempts from pending_refunds where transaction_reference = $1",
    [REF],
  );
const receipt = () =>
  one<{ message: { to: string; text: string } }>("select message from billing_email_outbox where id = $1", [
    `refund-${REF}-customer-processed`,
  ]);
const admin = async () => (await import("@/lib/supabase/admin")).createAdminClient()!;

describe.skipIf(!hasPartnerDb)("an owed refund survives account deletion", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    state.db = await database();
    vi.mocked(verifyTransaction).mockResolvedValue({ id: 1, status: "success", reference: REF, amount: 6000, customer: { customer_code: "CUS_1", email: USER.email } });
    vi.mocked(listTransactionRefunds).mockResolvedValue([]);
  });
  afterEach(async () => {
    await state.db?.close();
    state.db = null;
  });

  it.each([
    [
      "Paystack refuses: insufficient balance",
      () => vi.mocked(refundTransaction).mockRejectedValue(new PaystackError("Insufficient balance to process refund", 400)),
    ],
    [
      "the refund attempt throws before reaching Paystack",
      () => vi.mocked(verifyTransaction).mockRejectedValueOnce(new Error("network down")),
    ],
  ])(
    "%s: queued, user deleted, row kept unlinked, then the cron pays it and scrubs the address",
    async (_label, fail) => {
      fail();

      const res = await deleteAccount();
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ ok: true });

      // The account and everything that cascades from it are gone…
      expect(await one("select count(*)::int as n from auth.users")).toEqual({ n: 0 });
      expect(await one("select count(*)::int as n from subscriptions")).toEqual({ n: 0 });
      expect(await one("select count(*)::int as n from profiles")).toEqual({ n: 0 });
      // …but the refund is still owed, unlinked, with only where its receipt goes.
      expect(await refund()).toMatchObject({ user_id: null, status: "queued", receipt_email: USER.email });
      // Support heard about the request and the failure.
      const alerts = await state.db!.query<{ id: string }>("select id from billing_email_outbox order by id");
      expect(alerts.rows.map((r) => r.id)).toEqual(
        expect.arrayContaining([`refund-${REF}-requested`, expect.stringMatching(`^refund-${REF}-attention-`)]),
      );

      // Next day: the balance has landed, and the cron pays the unlinked row.
      vi.mocked(verifyTransaction).mockResolvedValue({ id: 1, status: "success", reference: REF, amount: 6000, customer: { customer_code: "CUS_1", email: USER.email } });
      vi.mocked(refundTransaction).mockResolvedValue({ id: 9, status: "processed", amount: 6000 });
      const { processPendingRefunds } = await import("@/lib/billing/refund-lifecycle");
      const summary = await processPendingRefunds(await admin());
      expect(summary).toMatchObject({ refunded: 1 });

      expect(await refund()).toMatchObject({ user_id: null, status: "refunded", receipt_email: null });
      const mail = await receipt();
      expect(mail.message.to).toBe(USER.email);
      expect(mail.message.text).toMatch(/account has been deleted/);
      expect(mail.message.text).not.toMatch(/account\/billing/);
    },
    BOOT,
  );

  it("deletes anyway when the refund attempt itself throws, leaving the row for the cron", async () => {
    // The claim write inside processRefund fails: nothing reached Paystack.
    await state.db!.exec(`
      create function no_claim() returns trigger language plpgsql as $$
      begin if new.status = 'submitting' then raise exception 'lock timeout'; end if; return new; end $$;
      create trigger no_claim before update on pending_refunds for each row execute function no_claim();
    `);
    const res = await deleteAccount();
    expect(res.status).toBe(200);
    expect(refundTransaction).not.toHaveBeenCalled();
    expect(await one("select count(*)::int as n from auth.users")).toEqual({ n: 0 });
    expect(await refund()).toMatchObject({ user_id: null, status: "queued", receipt_email: USER.email });
  }, BOOT);

  it("an accepted refund finished by Paystack's webhook after deletion", async () => {
    vi.mocked(refundTransaction).mockResolvedValue({ id: 9, status: "pending", amount: 6000 });
    expect((await deleteAccount()).status).toBe(200);
    expect(await refund()).toMatchObject({ user_id: null, status: "processing", receipt_email: USER.email });

    const { applyRefundEvent } = await import("@/lib/billing/refund-lifecycle");
    await applyRefundEvent(await admin(), "refund.processed", { transaction_reference: REF, amount: 6000 });
    expect(await refund()).toMatchObject({ status: "refunded", receipt_email: null });
    expect((await receipt()).message.to).toBe(USER.email);
    expect(refundTransaction).toHaveBeenCalledTimes(1);
  }, BOOT);

  it("a refund.failed webhook for an unlinked row parks it for support instead of throwing", async () => {
    vi.mocked(refundTransaction).mockResolvedValue({ id: 9, status: "pending", amount: 6000 });
    await deleteAccount();
    const { applyRefundEvent } = await import("@/lib/billing/refund-lifecycle");
    await applyRefundEvent(await admin(), "refund.failed", { transaction_reference: REF });
    // Still owed (repay by EFT), so the address stays until it is settled.
    expect(await refund()).toMatchObject({ user_id: null, status: "failed", receipt_email: USER.email });
  }, BOOT);

  it("an EFT repayment recorded on an unlinked row mails the snapshot, then scrubs it", async () => {
    vi.mocked(refundTransaction).mockRejectedValue(new PaystackError("Insufficient balance to process refund", 400));
    await deleteAccount();
    const db = await admin();
    const { stopRefundRetries, recordManualRefund, refundsForAdmin } = await import("@/lib/billing/pending-refunds");
    const listed = await refundsForAdmin(db);
    expect(listed.ok && listed.open[0]).toMatchObject({ email: USER.email, accountDeleted: true, user_id: null });
    const { id } = (await one<{ id: string }>("select id from pending_refunds"))!;
    expect(await stopRefundRetries(db, id, "owner@example.com")).toMatchObject({ ok: true });
    expect(await recordManualRefund(db, id, { reference: "FNB 1", by: "owner@example.com" })).toMatchObject({ ok: true });
    expect(await refund()).toMatchObject({ status: "refunded", receipt_email: null });
    expect(sendEmail).toHaveBeenCalledWith(expect.objectContaining({ to: USER.email, subject: "Your refund has been paid" }));
  }, BOOT);

  it("a refund queued earlier by a cancellation also survives, with its receipt address", async () => {
    await state.db!.query("update subscriptions set money_back_used = true");
    await state.db!.query(
      "insert into pending_refunds(user_id, transaction_reference, status) values ($1, $2, 'queued'), ($1, 'ref_paid', 'refunded')",
      [USER.id, REF],
    );
    expect((await deleteAccount()).status).toBe(200);
    // The guarantee was already used: no second refund is started.
    expect(refundTransaction).not.toHaveBeenCalled();
    expect(await refund()).toMatchObject({ user_id: null, status: "queued", receipt_email: USER.email });
    // A settled refund never receives the address.
    expect(await one("select receipt_email from pending_refunds where transaction_reference = 'ref_paid'")).toEqual({
      receipt_email: null,
    });
  }, BOOT);

  it("keeps the account, and releases the claim, when the refund cannot be recorded at all", async () => {
    await state.db!.exec(`
      create function refuse() returns trigger language plpgsql as $$ begin raise exception 'disk full'; end $$;
      create trigger refuse before insert on pending_refunds for each row execute function refuse();
    `);
    const res = await deleteAccount();
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: "refund_record_failed" });
    expect(await one("select count(*)::int as n from auth.users")).toEqual({ n: 1 });
    expect(await one("select money_back_used from subscriptions")).toEqual({ money_back_used: false });
    expect(refundTransaction).not.toHaveBeenCalled();
  }, BOOT);

  it("a second deletion attempt after a failed erase does not refund twice", async () => {
    vi.mocked(refundTransaction).mockResolvedValue({ id: 9, status: "pending", amount: 6000 });
    // Erase fails the first time; the refund is already recorded and claimed.
    await state.db!.exec(`
      create function hold() returns trigger language plpgsql as $$ begin raise exception 'busy'; end $$;
      create trigger hold before delete on auth.users for each row execute function hold();
    `);
    expect((await deleteAccount()).status).toBe(500);
    expect(await one("select count(*)::int as n from auth.users")).toEqual({ n: 1 });
    await state.db!.exec("drop trigger hold on auth.users");
    expect((await deleteAccount()).status).toBe(200);
    expect(refundTransaction).toHaveBeenCalledTimes(1);
    expect(await refund()).toMatchObject({ user_id: null, status: "processing" });
  }, BOOT);
});
