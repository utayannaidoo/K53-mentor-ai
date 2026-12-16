"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { Check, Flag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { isSupabaseConfigured } from "@/lib/env";
import {
  AI_REPORT_NOTE_MAX,
  AI_REPORT_REASONS,
  type AiReportReason,
  type AiReportSurface,
} from "@/lib/ai/report";
import { cn, glassFloat } from "@/lib/utils";

const THANKS = "Thanks, we'll look at it.";

/**
 * "Report" on an AI reply: the tutor, the sign scanner and the coach.
 *
 * Google Play's AI-generated content policy requires that a user can report
 * offensive AI output without leaving the app, so this is a dialog that sends
 * in place: no `mailto:`, no new window, nothing the store app can't do.
 *
 * Demo mode has no account and no server to keep a report, so it says thanks
 * and stores nothing. Signed in, POST /api/ai-report stores the report and
 * emails support (src/app/api/ai-report/route.ts).
 */
export function ReportAiOutput({
  surface,
  reply,
  prompt,
  provider,
  className,
}: {
  surface: AiReportSurface;
  /** The reply exactly as the learner saw it. */
  reply: string;
  /** What the learner asked, when there was a question. */
  prompt?: string;
  /** Which provider or model wrote it, when the client knows. */
  provider?: string;
  className?: string;
}) {
  const [open, setOpen] = React.useState(false);
  const [reason, setReason] = React.useState<AiReportReason | null>(null);
  const [note, setNote] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [toast, setToast] = React.useState(false);
  const formId = React.useId();

  React.useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(false), 4000);
    return () => window.clearTimeout(t);
  }, [toast]);

  function close() {
    setOpen(false);
    setError(null);
  }

  function thank() {
    setOpen(false);
    setReason(null);
    setNote("");
    setError(null);
    setToast(true);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!reason || busy) return;
    // Demo mode: nowhere to send it. Say thanks, keep nothing.
    if (!isSupabaseConfigured) {
      thank();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/ai-report", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          surface,
          reason,
          note: note.trim() || undefined,
          reply,
          prompt: prompt?.trim() || undefined,
          provider: provider || undefined,
        }),
      });
      if (res.ok) {
        thank();
      } else if (res.status === 401) {
        setError("Sign in again to send a report.");
      } else if (res.status === 429) {
        setError("You've sent a lot of reports today. Please try again later.");
      } else {
        setError("That didn't send. Please try again in a moment.");
      }
    } catch {
      setError("You seem to be offline. Try again when you have signal.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          "inline-flex min-h-8 items-center gap-1 rounded-md px-1.5 text-2xs font-medium text-muted-foreground transition-colors duration-200 ease-soft hover:bg-muted/60 hover:text-foreground",
          className,
        )}
        aria-label="Report this AI reply"
        data-ai-report={surface}
      >
        <Flag className="h-3 w-3" aria-hidden /> Report
      </button>

      <Dialog open={open} onClose={close} label="Report this AI reply">
        <form id={formId} onSubmit={submit} className="space-y-4">
          <div className="pr-8">
            <h2 className="font-display text-lg font-semibold tracking-tight">Report this reply</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              AI answers can be wrong. Tell us what&apos;s wrong with this one and we&apos;ll look at it.
            </p>
          </div>

          <fieldset className="space-y-2">
            <legend className="mb-2 text-sm font-medium text-foreground">What&apos;s the problem?</legend>
            {AI_REPORT_REASONS.map((r) => (
              <label
                key={r.id}
                className={cn(
                  "flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border px-3 text-sm transition-colors duration-200 ease-soft",
                  reason === r.id
                    ? "border-primary/40 bg-primary/[0.07] text-foreground"
                    : "border-border/70 text-foreground hover:bg-muted/50",
                )}
              >
                <input
                  type="radio"
                  name="ai-report-reason"
                  value={r.id}
                  checked={reason === r.id}
                  onChange={() => setReason(r.id)}
                  className="h-4 w-4 accent-[hsl(var(--primary))]"
                />
                {r.label}
              </label>
            ))}
          </fieldset>

          <div>
            <label htmlFor={`${formId}-note`} className="text-sm font-medium text-foreground">
              Anything to add? <span className="font-normal text-muted-foreground">(optional)</span>
            </label>
            <Textarea
              id={`${formId}-note`}
              value={note}
              onChange={(e) => setNote(e.target.value.slice(0, AI_REPORT_NOTE_MAX))}
              maxLength={AI_REPORT_NOTE_MAX}
              rows={3}
              className="mt-1.5"
              placeholder="What it got wrong, or what it should have said"
            />
          </div>

          {error ? (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          ) : null}

          <p className="text-2xs leading-relaxed text-muted-foreground">
            We keep the reply, your question and your note with your account so we can check it.
          </p>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={close}>
              Cancel
            </Button>
            <Button type="submit" disabled={!reason} loading={busy} loadingText="Sending…" className="press">
              Send report
            </Button>
          </div>
        </form>
      </Dialog>

      {toast ? <ReportToast /> : null}
    </>
  );
}

/** The "thanks" after a report. Portalled so a glass ancestor can't clip it. */
function ReportToast() {
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);
  if (!mounted) return null;
  return createPortal(
    <div
      className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center px-4 md:bottom-8"
      role="status"
      aria-live="polite"
    >
      <div
        className={cn(
          glassFloat,
          "flex animate-scale-in items-center gap-2 rounded-full border px-4 py-2.5 text-sm font-medium text-foreground",
        )}
      >
        <Check className="h-4 w-4 text-success" aria-hidden /> {THANKS}
      </div>
    </div>,
    document.body,
  );
}
