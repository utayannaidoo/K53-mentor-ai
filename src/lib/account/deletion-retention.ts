/**
 * What deleting a K53 Mentor account erases, and what outlives it.
 *
 * Rendered on /delete-account, the page Google Play's Data safety form links
 * to as the "Delete account URL". Every row is derived from the code, not from
 * what we would like to be true: `source` names the migration, route or module
 * that makes the statement true, and tests/delete-account-page.test.ts reads
 * the migrations to keep the "deleted" rows honest. Change the code, this list
 * and docs/mobile/handoff.md ("Account deletion") together.
 *
 * The mechanism: POST /api/account/delete ends in
 * `admin.auth.admin.deleteUser(user.id)` (a hard delete; no soft-delete flag),
 * and every user table references auth.users. What happens to each table is
 * whatever its foreign key says: ON DELETE CASCADE erases the row, ON DELETE SET
 * NULL keeps the row and drops the pointer to you, and a table with no foreign
 * key is untouched unless the route clears it by hand.
 */

import { BILLING_EMAIL_RETENTION_DAYS } from "@/lib/billing/refund-retention";

/**
 * How long PostHog keeps analytics events: the project's event retention
 * (PostHog → Project settings → Data retention, `project_retention_months`),
 * set to 3 on 2026-12-16. PostHog clears older events once a month, so an
 * event can outlive this by up to a month. Change it here and in PostHog
 * together; /delete-account and /privacy both state it.
 */
export const ANALYTICS_RETENTION_MONTHS = 3;

export type RetentionItem = {
  /** What the data is, in a learner's words. */
  data: string;
  /** What happens to it, and for how long anything is kept. Plain language. */
  outcome: string;
  /** Where in the code this is decided. Never rendered; for reviewers. */
  source: string;
};

/** Erased as soon as the deletion completes. */
export const DELETED_ON_DELETION: RetentionItem[] = [
  {
    data: "Your sign-in: email address, password and any linked Google sign-in",
    outcome: "Deleted immediately.",
    source: "api/account/delete/route.ts → admin.auth.admin.deleteUser",
  },
  {
    data: "Your profile: name, licence code, goal, test dates and onboarding answers",
    outcome: "Deleted immediately.",
    source: "0001 profiles → ON DELETE CASCADE (profiles.id references auth.users)",
  },
  {
    data:
      "Your study history: question attempts, flashcard reviews, mock exams, scenarios, diagnostic results, study sessions, study plan, readiness history, yard-test progress, streak and points",
    outcome: "Deleted immediately.",
    source:
      "0001 question_attempts, flashcard_review_log, scenario_attempts, mock_exam_attempts(+responses), diagnostic_attempts(+responses), study_sessions, study_plans, readiness_history, user_procedure_progress, streaks → ON DELETE CASCADE",
  },
  {
    data: "AI tutor conversations and messages",
    outcome: "Deleted immediately.",
    source: "0001 tutor_conversations → CASCADE; tutor_messages → tutor_conversations CASCADE",
  },
  {
    data: "Reports you sent about an AI answer",
    outcome:
      "Deleted immediately from our database. When you sent a report, a copy went to our support inbox: it holds the reported text and your internal account number, not your name or email.",
    source:
      "0048 ai_content_reports → CASCADE; api/ai-report/route.ts emails buildAiReportEmail (userId, prompt, reply) to SUPPORT_EMAIL",
  },
  {
    data: "Reminders and in-app notifications",
    outcome: "Deleted immediately.",
    source: "0001 notifications → CASCADE",
  },
  {
    data: "Your plan record, including any unused AI tutor credits",
    outcome:
      "Deleted immediately, after any live subscription has been cancelled. Unused credits are not refunded.",
    source: "0001 subscriptions → CASCADE (tutor_credits column, 0007)",
  },
  {
    data: "Daily AI usage counts",
    outcome: "Deleted immediately.",
    source: "0021 ai_usage_daily → CASCADE",
  },
  {
    data: "Your link to a driving school's roster, and a school referral you used",
    outcome: "Deleted immediately.",
    source: "0043 school_learners.linked_user_id → SET NULL (consent cleared by trigger); 0033 school_referrals → CASCADE",
  },
  {
    data: "A plan-by-email address you left before signing up",
    outcome: "Deleted immediately, matched on your account's email address.",
    source: "api/account/delete/route.ts → forgetPlanLead (plan_leads has no foreign key)",
  },
  {
    data: "Pending deletion codes",
    outcome: "Deleted immediately.",
    source: "0016 account_deletion_codes → CASCADE",
  },
  {
    data: "Study progress saved on the device you delete from",
    outcome:
      "Cleared on that device straight away. Another phone or browser you were signed in on clears its copy when it finds that its sign-in has ended.",
    source: "account/page.tsx handleDelete → resetProgress + signOut; use-study-store.tsx clears an account's state on a definitive sign-out",
  },
  {
    data: "Daily rate-limit counters tied to your account",
    outcome: "Expire on their own within about a day (25 hours).",
    source: "lib/ai/rate-limit.ts limitUserDaily → key k53:u:<surface>:<userId>:<day>, expire 90 000 s",
  },
];

/** Kept after deletion, with the reason the code gives. */
export const KEPT_AFTER_DELETION: RetentionItem[] = [
  {
    data: "Payment records held by Paystack, our payment processor",
    outcome:
      "Deleting your account cancels your subscriptions with Paystack but does not erase Paystack's own record of the payments you made. Paystack keeps those under its own policies.",
    source: "route.ts only calls disableActiveSubscriptions + refundTransaction; no Paystack customer delete exists",
  },
  {
    data: "Our payment ledger: the Paystack transaction numbers we have processed",
    outcome:
      "Kept, so that a payment can never be applied twice. Holds the event type and transaction number only, not your name or email.",
    source: "0007/0008 payment_events (no user column, no foreign key)",
  },
  {
    data: "If you joined through a partner driving school and paid: the school's commission record",
    outcome:
      "Kept as part of our financial records. It holds an internal account number, the transaction reference, amounts and dates, not your name or email.",
    source: "0033 partner_commissions / partner_first_payments: user_id has no foreign key, retained by design",
  },
  {
    data: "A money-back refund we still owe you",
    outcome:
      "Kept until it is paid, so deleting your account never cancels a refund. It is no longer linked to your account: it holds the payment reference and, only until the refund is paid, your email address so we can send the receipt. The address is removed as soon as the refund is settled; the payment reference stays with our financial records.",
    source:
      "0047 pending_refunds.user_id → SET NULL (was 0028 CASCADE); receipt_email copied by api/account/delete/route.ts keepReceiptAddress, cleared by 0047's pending_refunds_scrub_receipt trigger when status = refunded",
  },
  {
    data: "Billing notices about a refund on your account",
    outcome: `Kept in our billing email log for ${BILLING_EMAIL_RETENTION_DAYS} days after they are sent, then deleted. A notice can include your email address and the payment reference. A notice that hasn't been sent yet is kept until it is.`,
    source:
      "0046 billing_email_outbox; refund-notifications.ts purgeSentBillingEmails, run daily by api/cron/refunds",
  },
  {
    data: "An address that bounced or marked our email as spam",
    outcome:
      "Kept on our do-not-email list so we never mail it again. It holds the address and the reason only.",
    source: "0022 email_suppressions (deliberately no foreign key: must outlive deletion)",
  },
  {
    data: "A driving school's own records about you",
    outcome:
      "If a driving school added you to its roster, or you worked for one, that school's records (lessons, payments, notes) belong to the school and stay with it. Your account's link to them is removed. Ask the school to delete them.",
    source:
      "0041 school_members detached (user_id SET NULL, suspended); audit columns SET NULL on schools, school_invites, school_learners, school_lessons, school_lesson_notes, school_lesson_modules, school_packages, school_payments, school_enquiries, school_test_results; 0043 school_learner_link_codes.created_by and 0044 school_closures.closed_by SET NULL; 0036 school_learners rows are school-owned",
  },
  {
    data: "Emails we have already sent you",
    outcome:
      "They stay in your inbox. Our email provider (Resend) keeps its copy and delivery log for 30 days, then deletes them.",
    source:
      "lib/notify/email.ts sends through Resend; nothing calls a Resend delete. 30 days: Resend's published retention for every plan (resend.com/pricing); account on the Free plan (confirmed 2026-12-15)",
  },
  {
    data: "Product analytics (PostHog)",
    outcome:
      `Events are recorded under your internal account number, never your name or email. When you delete your account we ask our analytics provider (PostHog) to delete that record and its events; it removes the events in the background. Either way, PostHog keeps events for ${ANALYTICS_RETENTION_MONTHS} months and clears older ones once a month, so nothing it holds is more than about ${ANALYTICS_RETENTION_MONTHS + 1} months old. It never records your screen.`,
    source:
      "lib/analytics.ts identify(userId); api/account/delete/route.ts after() → lib/analytics-server.ts forgetAnalyticsPerson (POSTHOG_PERSONAL_API_KEY + POSTHOG_PROJECT_ID; a no-op until set); PostHog project event retention = ANALYTICS_RETENTION_MONTHS (project_retention_months, checked 2026-12-16) as the backstop; analytics.ts disable_session_recording",
  },
  {
    data: "Messages already sent to the AI tutor",
    outcome:
      "Our AI providers (DeepSeek, Anthropic, OpenAI) may keep request logs under their own policies. Those requests never include your name, email or payment details.",
    source: "/privacy 'AI processing'; tutor routes send question + study summary only",
  },
  {
    data: "Database backups",
    outcome:
      "Our database plan currently includes no scheduled backups, so no backup keeps your deleted data. If we move to a plan with backups, deleted data will stay in them until they expire, and we'll say how long here.",
    source:
      "Supabase organisation on the Free plan (confirmed 2026-12-15). Supabase docs: daily backups for Pro (7 days), Team (14), Enterprise (30) only. Update this row if the plan changes (docs/mobile/handoff.md)",
  },
];
