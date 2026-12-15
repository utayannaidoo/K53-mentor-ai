import { isPaystackConfigured, isSupabaseConfigured, supabaseConfig } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { ACCOUNT_DAILY_LIMIT, clientIp, limitCheckout, limitUserDaily } from "@/lib/ai/rate-limit";
import { disableActiveSubscriptions, refundEligible } from "@/lib/billing/subscription-cancel";
import { processRefund, queuePendingRefund } from "@/lib/billing/refund-lifecycle";
import { flushBillingEmails, notifyRefundOperator } from "@/lib/billing/refund-notifications";
import { forgetAnalyticsPerson } from "@/lib/analytics-server";
import { after } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { verifyDeletionCode } from "@/lib/account/deletion-code";
import { forgetPlanLead } from "@/lib/leads/plan-lead-store";
import { ownedSchool } from "@/lib/schools/ownership";

export const runtime = "nodejs";
// The money-back refund runs inline (processRefund: a verify, a history read,
// at most one POST). Matches the cancel route, and SUBMITTING_STALE_MS.
export const maxDuration = 120;

/**
 * Claim the money-back guarantee on `reference` and record the refund as owed,
 * BEFORE Paystack is asked to move any money — the same order as
 * /api/billing/cancel (refund-lifecycle.ts, rule 1). Then make one attempt.
 *
 * Returns false only when nothing durable could be written: the caller must
 * then keep the account, because deleting it would leave a refund nobody knows
 * is owed. Any later failure — Paystack refusing ("insufficient balance"),
 * timing out, or throwing — leaves the row queued or parked for the refund
 * cron and support, and the account is deleted anyway. The row outlives the
 * user (0047: ON DELETE SET NULL) and is paid by its transaction reference.
 */
async function recordDeletionRefund(
  admin: SupabaseClient,
  user: { id: string; email?: string | null },
  reference: string,
): Promise<boolean> {
  // Written before the claim, as the cancel route does: the refund cron's
  // interrupted-claim sweep starts from this notice if we die mid-way.
  await notifyRefundOperator(admin, {
    reference,
    userId: user.id,
    userEmail: user.email ?? undefined,
    kind: "requested",
    detail:
      "The learner deleted their account inside the money-back window. Refund completion will be confirmed separately.",
  }).catch((err) => console.error("account/delete: refund request notice not recorded", err));

  // Atomic, so a double-submitted deletion (or a cancel racing it) refunds once.
  const claimed = await admin
    .from("subscriptions")
    .update({ money_back_used: true })
    .eq("user_id", user.id)
    .eq("last_charge_reference", reference)
    .eq("money_back_used", false)
    .select("user_id");
  if (claimed.error) {
    console.error("account/delete: could not claim the refund", claimed.error.message);
    return false;
  }
  // Lost the race: the request that won owns this refund and its row.
  if (!claimed.data?.length) return true;

  const queued = await queuePendingRefund(admin, { userId: user.id, reference });
  if (!queued.ok) {
    // No row means no refund may be attempted, and none would survive the
    // deletion. Release the claim so the learner's retry can make it.
    await admin
      .from("subscriptions")
      .update({ money_back_used: false })
      .eq("user_id", user.id)
      .eq("last_charge_reference", reference);
    return false;
  }
  try {
    // A refusal or uncertain outcome is recorded on the row and alerted to
    // support inside processRefund; the cron carries it on from there.
    await processRefund(admin, reference);
  } catch (err) {
    console.error("account/delete: refund attempt failed; queued for the refund cron", err);
  }
  await flushBillingEmails(admin, 4, { prefix: `refund-${reference}-` }).catch((err) =>
    console.error("account/delete: refund notices pending", err),
  );
  return true;
}

/**
 * Copy the learner's email onto every refund still owed to them, so the
 * receipt can reach them once the account (and its profile) are gone. Only
 * owed rows get it, and 0047's trigger clears it when each is settled.
 * Best-effort: a missing receipt must not block erasure, and the refund itself
 * is paid by reference whether or not this lands.
 */
async function keepReceiptAddress(admin: SupabaseClient, user: { id: string; email?: string | null }) {
  if (!user.email) return;
  const { error } = await admin
    .from("pending_refunds")
    .update({ receipt_email: user.email })
    .eq("user_id", user.id)
    .neq("status", "refunded");
  if (error) console.error("account/delete: refund receipt address not kept", error.message);
}

/**
 * Verify a password out of band via GoTrue's password grant, WITHOUT touching
 * the caller's session cookies — a throwaway request whose returned tokens are
 * discarded. Used to reauthenticate the user right before an irreversible
 * action, so a walk-up on an already-open session can't trigger it.
 */
async function verifyPassword(email: string, password: string): Promise<boolean> {
  if (!supabaseConfig.url || !supabaseConfig.anonKey) return false;
  try {
    const res = await fetch(`${supabaseConfig.url}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: { apikey: supabaseConfig.anonKey, "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
      signal: AbortSignal.timeout(10_000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * POPIA right-to-erasure: permanently delete the signed-in user's account.
 * Every user table references auth.users(id) ON DELETE CASCADE, so removing the
 * auth user erases profile, subscription, streaks, attempts, reviews, tutor
 * threads — everything — in one call. Irreversible by design.
 *
 * Two safeguards run before the erase:
 *  1. Re-verify the requester. Password accounts must re-enter their password
 *     (verified out-of-band); OAuth-only accounts (no password) must enter a
 *     one-time code emailed to them first. Either way, someone on an unlocked
 *     session alone can't wipe the account.
 *  2. Cancel any live Paystack subscription first — and refund it if still
 *     inside the money-back window — so the platform never keeps charging a card
 *     attached to an account that no longer exists, and deleting is never a way
 *     to silently forfeit a refund the user would get by cancelling normally.
 */
export async function POST(req: Request) {
  const rl = await limitCheckout(clientIp(req));
  if (!rl.success) {
    return Response.json(
      { error: "rate_limited", retryAfter: rl.retryAfter },
      { status: 429, headers: { "Retry-After": String(rl.retryAfter) } },
    );
  }

  if (!isSupabaseConfigured) {
    // Demo mode has no server account — the client clears localStorage itself.
    return Response.json({ ok: true, demo: true });
  }

  let body: { password?: unknown; code?: unknown } = {};
  try {
    body = (await req.json()) as { password?: unknown; code?: unknown };
  } catch {
    // A missing body is handled by the per-method checks below.
  }
  const password = typeof body.password === "string" ? body.password : "";
  const code = typeof body.code === "string" ? body.code : "";

  const supabase = await createClient();
  const {
    data: { user },
  } = (await supabase?.auth.getUser()) ?? { data: { user: null } };
  if (!user || !supabase) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Per-account cap under the per-IP one. Bounds password/code guessing against
  // this specific account without letting a shared NAT block a real deletion —
  // POPIA erasure is a right, so the limit must not become a way to deny it.
  const userRl = await limitUserDaily("delete", user.id, ACCOUNT_DAILY_LIMIT.delete);
  if (!userRl.success) {
    return Response.json(
      { error: "rate_limited", retryAfter: userRl.retryAfter },
      { status: 429, headers: { "Retry-After": String(userRl.retryAfter) } },
    );
  }

  const admin = createAdminClient();
  if (!admin) {
    return Response.json({ error: "Deletion not configured" }, { status: 500 });
  }

  // ── 1. Reauthenticate ──────────────────────────────────────────────────────
  // Password accounts confirm their password. OAuth-only accounts have none, so
  // they must supply the one-time code we emailed via /send-code — proving both
  // the live session AND control of the account's inbox.
  const hasPassword = (user.identities ?? []).some((i) => i.provider === "email");
  if (hasPassword) {
    if (!password) {
      return Response.json({ error: "password_required" }, { status: 401 });
    }
    if (!user.email || !(await verifyPassword(user.email, password))) {
      return Response.json({ error: "invalid_password" }, { status: 401 });
    }
  } else {
    if (!code) {
      return Response.json({ error: "code_required" }, { status: 401 });
    }
    if (!(await verifyDeletionCode(admin, user.id, code))) {
      return Response.json({ error: "invalid_code" }, { status: 401 });
    }
  }

  // ── 2. A driving-school owner hands the school on first ────────────────────
  // Erasing the owner would leave a school's diary, cash book and learner
  // records with nobody able to manage, bill or close them, so the database
  // refuses it (0041). Ask BEFORE touching billing: finding out at the erase
  // step below would come after every subscription had already been stopped.
  const school = await ownedSchool(admin, user.id);
  if (school === "unknown") {
    return Response.json({ error: "Deletion failed — please try again." }, { status: 502 });
  }
  if (school) {
    return Response.json({ error: "owns_school", school: school.name }, { status: 409 });
  }

  // ── 3. Cancel any live subscription, then record and attempt the refund ────
  const { data } = await supabase
    .from("subscriptions")
    .select("tier, provider_customer_id, last_charge_reference, paid_at, money_back_used")
    .eq("user_id", user.id)
    .maybeSingle();
  const sub = data as {
    tier: string | null;
    provider_customer_id: string | null;
    last_charge_reference: string | null;
    paid_at: string | null;
    money_back_used: boolean | null;
  } | null;
  const customerCode = sub?.provider_customer_id ?? null;

  if (customerCode && isPaystackConfigured) {
    try {
      // "everything": nobody's card is charged after they have left, including
      // for a driving school they once paid for and have since handed on.
      await disableActiveSubscriptions(customerCode, "everything");
    } catch (err) {
      // Billing might still be live — do NOT erase the account, or Paystack
      // keeps charging a card with no account behind it. The user retries.
      console.error("account/delete: could not cancel subscription", err);
      return Response.json({ error: "subscription_cancel_failed" }, { status: 502 });
    }

    const reference = sub?.last_charge_reference ?? null;
    if (
      reference &&
      refundEligible({
        tier: sub?.tier ?? null,
        lastChargeReference: reference,
        paidAt: sub?.paid_at ?? null,
        moneyBackUsed: sub?.money_back_used ?? null,
      }) &&
      !(await recordDeletionRefund(admin, user, reference))
    ) {
      // Billing is stopped, but the refund owed is recorded nowhere. Keep the
      // account so the retry can record it; nothing has been refunded yet.
      return Response.json({ error: "refund_record_failed" }, { status: 502 });
    }
  }

  // A refund still owed (just queued above, or queued earlier by a
  // cancellation) survives the deletion unlinked. Keep where its receipt goes.
  await keepReceiptAddress(admin, user);

  // ── 4. Erase ────────────────────────────────────────────────────────────────
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) {
    console.error("account/delete failed", error.message);
    return Response.json({ error: "Deletion failed — please try again." }, { status: 500 });
  }

  // `plan_leads` is keyed by email, not user id, so nothing cascades into it
  // when the auth user goes. An address captured before this person made an
  // account would have outlived the account itself.
  if (user.email) await forgetPlanLead(user.email);

  // Product analytics are keyed by the user's id. Delete the PostHog person and
  // its events after the response: a no-op without the optional keys, and it
  // never throws, so it can neither block nor fail the deletion.
  after(() => forgetAnalyticsPerson(user.id));

  return Response.json({ ok: true });
}
