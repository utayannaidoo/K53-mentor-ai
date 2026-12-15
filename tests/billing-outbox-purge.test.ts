import { beforeEach, describe, expect, it, vi } from "vitest";
import { refundDb } from "./refund-db";

/**
 * billing_email_outbox holds learner email addresses (operator alerts name the
 * learner; refund receipts are addressed to them). The daily refund cron
 * deletes rows SENT more than BILLING_EMAIL_RETENTION_DAYS ago and never an
 * unsent one, and the period must outlast everything that reads the outbox.
 */

vi.mock("@/lib/notify/email", () => ({ sendEmail: vi.fn(async () => true), isEmailConfigured: true }));
vi.mock("@/lib/cron/auth", () => ({ isAuthorizedCron: () => true }));
const admin = vi.hoisted(() => ({ client: null as unknown }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => admin.client }));
vi.mock("@/lib/billing/refund-lifecycle", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/billing/refund-lifecycle")>()),
  processPendingRefunds: vi.fn(async () => ({ attempted: 0, refunded: 0, failed: 0, waiting: 0, recovered: 0 })),
}));

import { BILLING_EMAIL_RETENTION_DAYS, purgeSentBillingEmails } from "@/lib/billing/refund-notifications";
import { RECOVERY_LOOKBACK_MS, REFUND_MAX_ATTEMPTS } from "@/lib/billing/refund-lifecycle";

const DAY = 86_400_000;
const NOW = Date.parse("2026-12-15T03:30:00Z");
const ago = (days: number) => new Date(NOW - days * DAY).toISOString();
const row = (id: string, createdDaysAgo: number, sentDaysAgo: number | null, attempted: number | null = sentDaysAgo) => ({
  id,
  message: { to: "learner@example.com" },
  created_at: ago(createdDaysAgo),
  last_attempt_at: attempted === null ? null : ago(attempted),
  sent_at: sentDaysAgo === null ? null : ago(sentDaysAgo),
});

function outbox() {
  return refundDb({
    billing_email_outbox: [
      row("sent-long-ago", 90, 89),
      row("sent-just-past", 32, BILLING_EMAIL_RETENTION_DAYS + 1),
      row("sent-recently", 40, BILLING_EMAIL_RETENTION_DAYS - 1),
      // Unsent: never purged, however old, while it is still owed a send.
      row("never-tried", 120, null, null),
      row("still-retrying", 120, null, 1),
    ],
  });
}

beforeEach(() => vi.clearAllMocks());

describe("purgeSentBillingEmails", () => {
  it("deletes only rows sent longer ago than the retention period", async () => {
    const db = outbox();
    expect(await purgeSentBillingEmails(db.client, NOW)).toBe(2);
    expect(db.tables.billing_email_outbox.map((r) => r.id).sort()).toEqual(["never-tried", "sent-recently", "still-retrying"]);
  });

  it("never deletes an unsent row", async () => {
    const db = outbox();
    await purgeSentBillingEmails(db.client, NOW + 10 * 365 * DAY);
    expect(db.tables.billing_email_outbox.map((r) => r.id).sort()).toEqual(["never-tried", "still-retrying"]);
  });

  it("throws on a database error so the caller can log it", async () => {
    const db = outbox();
    db.errors.add("billing_email_outbox:delete");
    await expect(purgeSentBillingEmails(db.client, NOW)).rejects.toThrow(/purge failed/);
  });

  it("outlasts the interrupted-claim sweep and the whole daily retry schedule", () => {
    // The sweep reads `-requested` rows created in its lookback; a row is
    // purged only after it was sent, which is never before it was created.
    expect(BILLING_EMAIL_RETENTION_DAYS * DAY).toBeGreaterThanOrEqual(2 * RECOVERY_LOOKBACK_MS);
    // A queued refund re-raises the same alert daily; the row is its dedupe key.
    expect(BILLING_EMAIL_RETENTION_DAYS).toBeGreaterThanOrEqual(2 * REFUND_MAX_ATTEMPTS);
  });

  it("keeps a recent `refund-…-requested` notice the sweep still needs", async () => {
    const db = refundDb({ billing_email_outbox: [row("refund-ref_1-requested", RECOVERY_LOOKBACK_MS / DAY, RECOVERY_LOOKBACK_MS / DAY)] });
    await purgeSentBillingEmails(db.client, NOW);
    expect(db.tables.billing_email_outbox).toHaveLength(1);
  });
});

describe("the refund cron runs the purge", () => {
  it("reports how many rows it purged", async () => {
    const db = refundDb({ billing_email_outbox: [row("old", 400, 399)] });
    admin.client = db.client;
    const { GET } = await import("@/app/api/cron/refunds/route");
    const body = await (await GET(new Request("https://k53mentorai.co.za/api/cron/refunds"))).json();
    expect(body.notificationsPurged).toBe(1);
    expect(db.tables.billing_email_outbox).toHaveLength(0);
  });

  it("a purge failure does not fail the refund pass", async () => {
    const db = refundDb({ billing_email_outbox: [row("old", 400, 399)] });
    db.errors.add("billing_email_outbox:delete");
    admin.client = db.client;
    const { GET } = await import("@/app/api/cron/refunds/route");
    const res = await GET(new Request("https://k53mentorai.co.za/api/cron/refunds"));
    expect(res.status).toBe(200);
    expect((await res.json()).notificationsPurged).toBeNull();
  });
});
