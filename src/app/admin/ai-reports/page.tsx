import { notFound } from "next/navigation";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn, formatDate, glass, glassSubtle } from "@/lib/utils";
import { adminEmail } from "@/lib/admin/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  AI_REPORT_REASON_LABEL,
  AI_REPORT_SURFACE_LABEL,
  type AiReportReason,
  type AiReportSurface,
} from "@/lib/ai/report";

/** How many of the newest reports the page shows. */
const SHOWN = 200;

interface ReportRow {
  id: string;
  user_id: string;
  surface: AiReportSurface;
  provider: string | null;
  reason: AiReportReason;
  note: string | null;
  reply: string;
  prompt: string | null;
  created_at: string;
}

/**
 * Learners' reports of AI output (POST /api/ai-report, migration 0048).
 *
 * Read with the service role: learners can insert a report but nobody can
 * read the table through the API, their own rows included. The layout gates
 * the area; this page checks again, as every admin page should.
 */
export default async function AdminAiReports() {
  if (!(await adminEmail())) notFound();

  const admin = createAdminClient();
  const read = admin
    ? await admin
        .from("ai_content_reports")
        .select("id, user_id, surface, provider, reason, note, reply, prompt, created_at")
        .order("created_at", { ascending: false })
        .limit(SHOWN)
    : null;

  if (!read || read.error) {
    return (
      <Card className={cn(glass, "p-6")}>
        <h1 className="font-display text-lg font-semibold">AI reports could not be read</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {read?.error
            ? `Supabase said: ${read.error.message}. If it names ai_content_reports, migration 0048 has not been applied yet.`
            : "The admin area needs SUPABASE_SERVICE_ROLE_KEY."}
        </p>
      </Card>
    );
  }

  const rows = (read.data ?? []) as ReportRow[];
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">AI reports</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {rows.length === 0
            ? "Nobody has reported an AI reply."
            : `The ${rows.length === SHOWN ? `newest ${SHOWN}` : rows.length} report${rows.length === 1 ? "" : "s"}, newest first.`}
        </p>
        <p className="mt-3 max-w-2xl text-sm text-muted-foreground">
          A learner tapped Report on a tutor reply, a sign-scanner result or the coach&apos;s text.
          Each one was also emailed to support. Fix a wrong answer at its source (the prompt or the
          fact file), not by replying to the learner.
        </p>
      </div>

      {rows.length === 0 ? null : (
        <Card className={cn(glassSubtle, "divide-y divide-border/60")}>
          {rows.map((row) => (
            <article key={row.id} className="space-y-2 p-4 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={row.reason === "other" ? "secondary" : "default"}>
                  {AI_REPORT_REASON_LABEL[row.reason] ?? row.reason}
                </Badge>
                <span className="font-medium">{AI_REPORT_SURFACE_LABEL[row.surface] ?? row.surface}</span>
                {row.provider ? <span className="text-2xs text-muted-foreground">{row.provider}</span> : null}
                <span className="ml-auto text-2xs text-muted-foreground">{formatDate(row.created_at)}</span>
              </div>
              {row.note ? <p className="text-foreground">&ldquo;{row.note}&rdquo;</p> : null}
              {row.prompt ? (
                <p className="text-muted-foreground">
                  <span className="font-medium text-foreground">Asked: </span>
                  {row.prompt}
                </p>
              ) : null}
              <p className="whitespace-pre-wrap rounded-md bg-muted/40 p-3 text-foreground">{row.reply}</p>
              <p className="text-2xs text-muted-foreground">Account {row.user_id}</p>
            </article>
          ))}
        </Card>
      )}
    </div>
  );
}
