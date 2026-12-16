import { SUPPORT_EMAIL } from "@/lib/constants";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { AI_REPORT_DAILY_USER_LIMIT, clientIp, limitAiReport, limitUserDaily } from "@/lib/ai/rate-limit";
import { readJsonCapped } from "@/lib/http/request-size";
import {
  AI_REPORT_BODY_MAX_BYTES,
  AI_REPORT_REASON_LABEL,
  AI_REPORT_SURFACE_LABEL,
  aiReportSchema,
} from "@/lib/ai/report";
import { isEmailConfigured, sendEmail } from "@/lib/notify/email";
import { buildAiReportEmail } from "@/lib/notify/templates";

export const runtime = "nodejs";

const tooMany = (retryAfter: number) =>
  Response.json(
    { error: "rate_limited", retryAfter },
    { status: 429, headers: { "Retry-After": String(retryAfter) } },
  );

/**
 * POST a learner's report of an AI reply: the tutor, the sign scanner or the
 * coach (src/lib/ai/report.ts says why this exists).
 *
 * - **Signed-in only.** An open endpoint that stores text and emails us is a
 *   spam relay. Demo mode has no accounts and no database, so there the route
 *   accepts the report and drops it, and the dialog says thanks either way.
 * - **Rate limited** per IP before anything else, and per account once we
 *   know who it is.
 * - **Stored first, emailed second.** The row is written with the learner's
 *   own session, so RLS (migration 0048) is what lets it in. The email to
 *   support is best-effort: a mail outage never turns a stored report into an
 *   error the learner sees.
 */
export async function POST(req: Request) {
  const rl = await limitAiReport(clientIp(req));
  if (!rl.success) return tooMany(rl.retryAfter);

  const body = await readJsonCapped(req, AI_REPORT_BODY_MAX_BYTES);
  if (!body.ok) {
    return body.reason === "too_large"
      ? Response.json({ error: "too_large" }, { status: 413 })
      : Response.json({ error: "invalid" }, { status: 400 });
  }

  // Demo mode: nothing to store it in, and nobody to store it for.
  if (!isSupabaseConfigured) return Response.json({ ok: true, stored: false });

  const supabase = await createClient();
  const {
    data: { user },
  } = (await supabase?.auth.getUser()) ?? { data: { user: null } };
  if (!supabase || !user) return Response.json({ error: "unauthorized" }, { status: 401 });

  const parsed = aiReportSchema.safeParse(body.value);
  if (!parsed.success) return Response.json({ error: "invalid" }, { status: 400 });
  const report = parsed.data;

  const userRl = await limitUserDaily("ai_report", user.id, AI_REPORT_DAILY_USER_LIMIT);
  if (!userRl.success) return tooMany(userRl.retryAfter);

  const row = {
    user_id: user.id,
    surface: report.surface,
    reason: report.reason,
    provider: report.provider || null,
    note: report.note || null,
    reply: report.reply,
    prompt: report.prompt || null,
  };
  // No `.select()`: learners can't read the table, not even their own rows.
  const { error } = await supabase.from("ai_content_reports").insert(row);
  if (error) {
    console.error("ai-report insert failed", error.message);
    return Response.json({ error: "unavailable" }, { status: 503 });
  }

  if (isEmailConfigured) {
    try {
      const mail = buildAiReportEmail({
        ...row,
        surface: AI_REPORT_SURFACE_LABEL[report.surface],
        reason: AI_REPORT_REASON_LABEL[report.reason],
        userId: user.id,
      });
      const sent = await sendEmail({ to: SUPPORT_EMAIL, ...mail });
      if (!sent) console.error("ai-report stored, but the email to support was not sent");
    } catch (err) {
      console.error("ai-report stored, but the email to support failed", err);
    }
  }

  return Response.json({ ok: true, stored: true });
}
