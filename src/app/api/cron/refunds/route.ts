import { createAdminClient } from "@/lib/supabase/admin";
import { isAuthorizedCron } from "@/lib/cron/auth";
import { processPendingRefunds } from "@/lib/billing/refund-lifecycle";
import { flushBillingEmails, purgeSentBillingEmails } from "@/lib/billing/refund-notifications";
export const runtime = "nodejs";
export const maxDuration = 300;

export async function GET(req: Request) {
  if (!isAuthorizedCron(req)) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const admin = createAdminClient();
  if (!admin) return Response.json({ error: "Storage unavailable" }, { status: 503 });
  try {
    const refunds = await processPendingRefunds(admin);
    const notificationsSent = await flushBillingEmails(admin, 5);
    // Housekeeping after the money: a purge failure is logged and retried
    // tomorrow, never allowed to report the refund pass itself as failed.
    const notificationsPurged = await purgeSentBillingEmails(admin).catch((error) => {
      console.error("billing outbox purge failed", error);
      return null;
    });
    return Response.json({ refunds, notificationsSent, notificationsPurged });
  } catch (error) {
    console.error("refund cron incomplete", error);
    // A provider outage must not prevent delivery of already-recorded alerts.
    await flushBillingEmails(admin, 3).catch((e) => console.error("refund alerts pending", e));
    return Response.json({ error: "Refund processing incomplete" }, { status: 502 });
  }
}
