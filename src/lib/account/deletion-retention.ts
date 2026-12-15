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
    data: "Reminders and in-app notifications",
    outcome: "Deleted immediately.",
    source: "0001 notifications → CASCADE",
  },
  {
    data: "Your plan record, including any unused AI tutor credits",
    outcome:
      "Deleted immediately, after any live subscription has been cancelled. Unused credits are not refunded.",
    // pending_refunds cascades too: a money-back refund still queued for a
    // cron retry is dropped with the account. Reported in docs/mobile/handoff.md
    // ("Account deletion"), not fixed here: it needs a billing review.
    source: "0001 subscriptions → CASCADE (tutor_credits column, 0007); 0028 pending_refunds → CASCADE",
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
    data: "Billing notices about a refund on your account",
    outcome:
      "Kept in our billing email log. A notice can include your email address and the payment reference.",
    source: "0046 billing_email_outbox; refund-notifications.ts; no purge job exists",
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
      "They stay in your inbox, and our email provider (Resend) keeps its delivery log under its own retention policy.",
    source: "lib/notify/email.ts sends through Resend; nothing calls a Resend delete",
  },
  {
    data: "Product analytics (PostHog)",
    outcome:
      "Events recorded under your internal account number, never your name or email, stay in our analytics until our analytics retention removes them.",
    source: "lib/analytics.ts identify(userId); deletion calls resetAnalytics on the device but no server-side person delete",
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
      "Our database host keeps rolling backups. Deleted data stays in them until those backups expire on the host's schedule.",
    source: "Supabase managed backups (retention set by the Supabase plan; see docs/mobile/handoff.md)",
  },
];
