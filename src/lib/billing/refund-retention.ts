/**
 * How long a SENT billing email stays in `billing_email_outbox` before the
 * daily refund cron deletes it. Declared here, outside the `server-only`
 * refund-notifications.ts that uses it, so /delete-account (a static page)
 * can quote the same number. The reasoning is on purgeSentBillingEmails.
 */
export const BILLING_EMAIL_RETENTION_DAYS = 30;
