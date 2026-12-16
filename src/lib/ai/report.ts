import { z } from "zod";

/**
 * Reporting AI output: the shape the Report dialog sends and
 * POST /api/ai-report accepts.
 *
 * Google Play's AI-generated content policy requires that a user can report
 * or flag offensive AI output without leaving the app, so every AI reply
 * carries a Report action (src/components/ai/report-ai-output.tsx). A pure
 * module, so the client and server agree on the reasons and the limits, and
 * the route's validation is testable without Supabase.
 */

/** Every place an AI reply is shown. Mirrors the check in migration 0048. */
export const AI_REPORT_SURFACES = [
  "tutor",
  "scanner",
  "coach_plan",
  "session_recap",
  "second_opinion",
] as const;
export type AiReportSurface = (typeof AI_REPORT_SURFACES)[number];

export const AI_REPORT_REASONS = [
  { id: "offensive", label: "Offensive or harmful" },
  { id: "unsafe", label: "Unsafe or wrong road advice" },
  { id: "other", label: "Something else" },
] as const;
export type AiReportReason = (typeof AI_REPORT_REASONS)[number]["id"];

/**
 * What a stored report keeps, in characters. Together about 4 KB a row: enough
 * for a long tutor answer and the question behind it, not a dump of a thread.
 * Longer text is cut, not refused: a learner reporting a long reply should
 * never be told their report is too big.
 */
export const AI_REPORT_REPLY_MAX = 3000;
export const AI_REPORT_PROMPT_MAX = 1000;
export const AI_REPORT_NOTE_MAX = 500;
export const AI_REPORT_PROVIDER_MAX = 40;

/** The request body cap, checked on the bytes received before parsing. */
export const AI_REPORT_BODY_MAX_BYTES = 32_000;

const cut = (max: number) => (s: string) => (s.length > max ? s.slice(0, max) : s);

export const aiReportSchema = z.object({
  surface: z.enum(AI_REPORT_SURFACES),
  reason: z.enum(AI_REPORT_REASONS.map((r) => r.id) as [AiReportReason, ...AiReportReason[]]),
  note: z.string().trim().transform(cut(AI_REPORT_NOTE_MAX)).optional(),
  reply: z.string().trim().min(1).transform(cut(AI_REPORT_REPLY_MAX)),
  prompt: z.string().trim().transform(cut(AI_REPORT_PROMPT_MAX)).optional(),
  provider: z.string().trim().transform(cut(AI_REPORT_PROVIDER_MAX)).optional(),
});
export type AiReport = z.infer<typeof aiReportSchema>;

export const AI_REPORT_SURFACE_LABEL: Record<AiReportSurface, string> = {
  tutor: "Tutor reply",
  scanner: "Sign scanner",
  coach_plan: "Coach plan",
  session_recap: "Session recap",
  second_opinion: "Second opinion",
};

export const AI_REPORT_REASON_LABEL: Record<AiReportReason, string> = Object.fromEntries(
  AI_REPORT_REASONS.map((r) => [r.id, r.label]),
) as Record<AiReportReason, string>;
