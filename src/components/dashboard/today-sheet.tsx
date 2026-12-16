"use client";

import * as React from "react";
import Link from "next/link";
import { ReportAiOutput } from "@/components/ai/report-ai-output";
import { canCheckoutWithPaystack, upgradeHref } from "@/lib/native/shell";
import { useNativeShell } from "@/hooks/use-native-shell";
import { ArrowRight, Check, Flag, Lock, Minus, TrendingDown, TrendingUp, X } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { categoryMastery } from "@/lib/dashboard/mastery";
import { buildDayStrip, dayKey, type StripDay } from "@/lib/dashboard/day-strip";
import { summariseDay, type DaySummary } from "@/lib/dashboard/day-detail";
import { ReadinessPlot } from "@/components/dashboard/readiness-plot";
import type { PlanTask } from "@/lib/plan";
import type { TrendPoint } from "@/components/dashboard/readiness-plot";
import { cn, glassFloat } from "@/lib/utils";
import { SECTION_LABEL, type ExamSection } from "@/lib/constants";
import { track } from "@/lib/analytics";
import type { PassChanceStory } from "@/lib/diagnostic/pass-chance";
import type { CategoryId, UserState } from "@/types";

/**
 * Today, as one sheet.
 *
 * The page was a grid of cards — and every attempt to fix it by rearranging the
 * grid produced another grid. A statement doesn't do that: it is a single
 * surface, and its sections are separated by rules, not by gaps. So there is
 * exactly one bordered object on this page, and everything below is a band
 * inside it.
 *
 * Reading order is a ledger's: the balance first, the figures that qualify it
 * beneath, the period it covers, then the entries. Readiness is the balance
 * because it is the number that moves when you study; the countdown sits beside
 * it because a balance with no date against it has no urgency.
 *
 * The rules to keep if this is edited: no nested bordered box anywhere inside,
 * no banner — an alert is a band like any other — and no second card added
 * beside it. The moment there are two objects the composition is a grid again.
 */
export function TodaySheet({
  firstName,
  vehicleLabel,
  readiness,
  delta,
  streak,
  cp,
  daysToTest,
  testDate,
  planDonePct,
  perCategory,
  perCategoryEvidence,
  blocking,
  hasAttempts,
  measured,
  baselineRemaining,
  activeDays,
  tasks,
  doneMap,
  scenariosUnlocked,
  planLocked,
  mockDue,
  rationale,
  alert,
  trend,
  daySource,
  rankLine,
  firstPlanExperience,
  passChance,
}: {
  firstName: string;
  vehicleLabel: string;
  readiness: number;
  delta: number | null;
  streak: number;
  cp: number;
  daysToTest: number | null;
  testDate: string | null;
  planDonePct: number;
  perCategory: Record<CategoryId, number>;
  /** Answered questions behind each category; zero means "not assessed". */
  perCategoryEvidence: Record<CategoryId, number>;
  /**
   * The section sitting furthest under its own pass mark, if one is. This is
   * what turns an overall readiness figure into an instruction when a single
   * section remains short of its own minimum.
   */
  blocking: ExamSection | null;
  hasAttempts: boolean;
  /** Readiness has enough evidence behind it to be printed. */
  measured: boolean;
  /** Answers still needed before it is; 0 once measured. */
  baselineRemaining: number;
  activeDays: ReadonlySet<string>;
  tasks: PlanTask[];
  doneMap: Record<string, boolean>;
  scenariosUnlocked: boolean;
  planLocked: boolean;
  /**
   * True when a mock is due (never taken, or timed evidence has gone stale —
   * `mockRetestStatus`). The plan-complete line then points the freed
   * time at a quick mock instead of ending on "come back tomorrow".
   */
  mockDue?: boolean;
  /** The coach's one-line reason for today's plan, once it has resolved. */
  rationale: React.ReactNode;
  /** The single most urgent thing, already chosen — rendered as a band. */
  alert: {
    tone: "warning" | "primary";
    title: string;
    body: string;
    href: string;
    cta: string;
    /** Present only where the alert's condition is stored state, not a fact. */
    onDismiss?: () => void;
  } | null;
  /** Readiness history — plotted at the top, beside the balance. */
  trend: TrendPoint[];
  /** The slices a clicked day is summarised from. */
  daySource: Pick<
    UserState,
    "attempts" | "sessions" | "mockExams" | "scenarioAttempts" | "cardStates" | "readinessHistory"
  >;
  /** Driver-rank line, e.g. "Learner Driver · 150 CP to Road Ready". */
  rankLine: string;
  /** Keep the one-line orientation until the learner starts independent work. */
  firstPlanExperience: boolean;
  /** Present only once practice has measured every section. */
  passChance: PassChanceStory | null;
}) {
  // Store apps sell nothing: locked rows go to billing with no `?buy=`, and
  // the "unlock it" link isn't there (src/lib/native/shell.ts).
  const shell = useNativeShell();
  const strip = React.useMemo(
    () => buildDayStrip({ activeDays, testDate }),
    [activeDays, testDate],
  );
  const mastery = React.useMemo(
    () =>
      categoryMastery(perCategory)
        // Measured needs come first. An untouched category carries the model's
        // internal prior, not a real 18% score, and must not outrank evidence.
        .sort((a, b) => {
          const aMeasured = perCategoryEvidence[a.id] > 0;
          const bMeasured = perCategoryEvidence[b.id] > 0;
          if (aMeasured !== bMeasured) return aMeasured ? -1 : 1;
          return a.value - b.value;
        })
        .slice(0, 5),
    [perCategory, perCategoryEvidence],
  );
  // Which day the learner has opened, if any. Closing returns the strip to a
  // plain summary rather than leaving a panel pinned open.
  const [openDay, setOpenDay] = React.useState<string | null>(null);
  const detail = React.useMemo<DaySummary | null>(
    () => (openDay ? summariseDay(daySource, openDay) : null),
    [openDay, daySource],
  );
  const firstIncomplete = tasks.find((t) => !doneMap[t.id]) ?? null;
  const totalMin = tasks.reduce((s, t) => s + t.estMinutes, 0);

  const DeltaIcon = delta === null || delta === 0 ? Minus : delta > 0 ? TrendingUp : TrendingDown;
  const deltaTone =
    delta && delta > 0 ? "text-success" : delta && delta < 0 ? "text-danger" : "text-muted-foreground";

  return (
    <div className={cn(glassFloat, "overflow-hidden rounded-3xl border")}>
      {/* ── The balance, and the line it has traced ─────────────────────── */}
      <div className="grid gap-px bg-border/40 lg:grid-cols-[minmax(0,auto)_minmax(0,1fr)]">
        <div className="flex flex-row items-end justify-between gap-6 bg-card/[0.01] px-6 py-6 lg:flex-col lg:items-start lg:justify-start lg:gap-0 lg:py-7">
          <div>
            <p className="text-2xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">
              Readiness
            </p>
            {!measured ? (
              <>
                <p className="mt-1.5 font-mono text-6xl font-semibold leading-none tabular-nums text-muted-foreground">
                  —<span className="align-top text-2xl">%</span>
                </p>
                <p className="mt-2.5 text-sm text-muted-foreground">
                  {baselineRemaining} more {baselineRemaining === 1 ? "answer" : "answers"} to measure it
                </p>
                <Link
                  href="/study/questions"
                  className={cn(buttonVariants({ size: "sm" }), "mt-3 w-fit")}
                >
                  Start 12 questions <ArrowRight className="h-4 w-4" />
                </Link>
              </>
            ) : (
              <>
                <p className="mt-1.5 font-mono text-6xl font-semibold leading-none tabular-nums">
                  {readiness}
                  <span className="align-top text-2xl text-muted-foreground">%</span>
                </p>
                <p className={cn("mt-2.5 inline-flex items-center gap-1.5 text-sm font-medium", deltaTone)}>
                  <DeltaIcon className="h-4 w-4" />
                  {delta === null
                    ? "First week"
                    : delta === 0
                      ? "Level with last week"
                      : `${delta > 0 ? "+" : ""}${delta} this week`}
                </p>
              </>
            )}
          </div>

          <div className="text-right lg:mt-6 lg:text-left">
            {/* A date that has gone by is not a countdown — it once read as
                "Test day · Today" forever, for a test already sat. Ask for the
                new one instead. */}
            {daysToTest === null || daysToTest < 0 ? (
              <>
                <p className="text-2xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                  {daysToTest === null ? "Test date" : "Test date passed"}
                </p>
                <Link href="/account" className="mt-1 block text-sm font-medium text-primary hover:underline">
                  {daysToTest === null ? "Set a date" : "Set a new date"}
                </Link>
              </>
            ) : (
              <>
                <p className="text-2xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                  {daysToTest === 0 ? "Test day" : "Days to test"}
                </p>
                <p className="mt-1 font-mono text-3xl font-semibold leading-none tabular-nums">
                  {daysToTest === 0 ? "Today" : daysToTest}
                </p>
              </>
            )}
            <p className="mt-3 text-2xs uppercase tracking-[0.18em] text-muted-foreground">Studying</p>
            <p className="mt-0.5 max-w-[18ch] text-xs font-medium">{vehicleLabel}</p>
          </div>
        </div>

        {/* The chart is the top of the sheet now, not a footnote at the bottom. */}
        <div className="min-w-0 bg-card/[0.01] pb-2 pr-2 pt-4">
          <ReadinessPlot data={measured ? trend : []} current={readiness} unmeasured={!measured} />
        </div>
      </div>

      {/* ── The figures that qualify it ──────────────────────────────────── */}
      <div className="grid grid-cols-2 gap-px border-t border-border/50 bg-border/40 sm:grid-cols-4">
        <Figure
          label="Questions answered"
          value={Object.values(perCategoryEvidence).reduce((sum, count) => sum + count, 0).toLocaleString()}
        />
        <Figure label="Today's plan" value={`${planDonePct}%`} />
        <Figure label="Streak" value={streak} unit={streak === 1 ? "day" : "days"} />
        <Figure label="Points" value={cp.toLocaleString()} unit="CP" />
      </div>

      {/* ── Pass chance: a band, with its next step always attached ─────── */}
      {passChance && (
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 border-t border-border/50 px-6 py-3.5">
          <p className="text-2xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            Pass chance today
          </p>
          <p className={cn("font-mono text-lg font-semibold leading-none tabular-nums", passChance.tone)}>
            {passChance.display}
          </p>
          <p className="min-w-0 flex-1 basis-64 text-xs leading-relaxed text-muted-foreground">
            <span className="font-medium text-foreground">{passChance.headline}</span>{" "}
            {passChance.liftLine ?? passChance.detail}
          </p>
        </div>
      )}

      {/* ── An interruption, if there is one. A band, never a floating card. */}
      {alert && (
        <div
          className={cn(
            "flex flex-wrap items-center justify-between gap-3 border-t px-6 py-3.5",
            alert.tone === "warning"
              ? "border-t-border/50 bg-warning/[0.07] shadow-[inset_3px_0_0_hsl(var(--warning))]"
              : "border-t-border/50 bg-primary/[0.05] shadow-[inset_3px_0_0_hsl(var(--primary))]",
          )}
        >
          <div className="min-w-0">
            <p className="text-sm font-medium">{alert.title}</p>
            <p className="text-xs text-muted-foreground">{alert.body}</p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <Link
              href={alert.href}
              className={cn(buttonVariants({ size: "sm", variant: "outline" }))}
            >
              {alert.cta}
            </Link>
            {/* Only the alerts that outlive their own condition need this. The
                cram and trial bands clear themselves when the situation does;
                `pendingComeback` is stored state and clears only when asked. */}
            {alert.onDismiss && (
              <button
                type="button"
                onClick={alert.onDismiss}
                aria-label={`Dismiss: ${alert.title}`}
                className="press rounded-full p-1.5 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/25"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* ── The period, and whichever day is open ───────────────────────── */}
      <DayStrip
        days={strip}
        openDay={openDay}
        onSelect={(key) => setOpenDay((cur) => (cur === key ? null : key))}
      />
      {detail && <DayPanel detail={detail} onClose={() => setOpenDay(null)} />}

      {/* ── The entries ──────────────────────────────────────────────────── */}
      <div className="grid border-t border-border/50 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <section data-tutorial="today-plan" className="min-w-0 border-b border-border/50 px-6 py-5 lg:border-b-0 lg:border-r">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-display text-sm font-semibold uppercase tracking-[0.14em]">
              Today
            </h2>
            <span className="text-xs tabular-nums text-muted-foreground">~{totalMin} min</span>
          </div>

          {firstPlanExperience && (
            <p className="mt-2 text-sm font-medium leading-relaxed text-primary text-balance">
              This is your daily route. Start with the first task; the plan adapts as you answer.
            </p>
          )}

          {rationale ? (
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground text-balance">
              {rationale}
              {/* The coach's words (/api/coach): reportable in place, per
                  Play's AI-generated content policy. */}
              {typeof rationale === "string" ? (
                <ReportAiOutput surface="coach_plan" reply={rationale} className="-my-2 ml-1 align-middle" />
              ) : null}
            </p>
          ) : null}

          <ul className="mt-4 divide-y divide-border/50">
            {tasks.map((task) => {
              const done = doneMap[task.id];
              const locked = task.premium && !scenariosUnlocked;
              return (
                <li key={task.id}>
                  <Link
                    href={locked ? upgradeHref("premium", shell) : task.href}
                    className="group flex items-center gap-3 py-2.5 transition-colors duration-200 ease-soft hover:text-primary"
                  >
                    <span
                      className={cn(
                        "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border",
                        done
                          ? "border-success bg-success text-success-foreground"
                          : "border-border text-transparent",
                      )}
                      aria-hidden
                    >
                      <Check className="h-3 w-3" strokeWidth={3} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span
                        className={cn(
                          "block truncate text-sm font-medium",
                          done ? "text-muted-foreground line-through" : "text-foreground",
                        )}
                      >
                        {task.title}
                      </span>
                      {/* One line is enough for these on a desktop row, where
                          every subtitle fits whole. On a phone the column is
                          161–271px and the longest needs 429px, so a single
                          truncated line dropped up to 62% of the sentence —
                          including the second half of "Short on time? A mini
                          mock counts too", which is an action the learner then
                          never sees. Two lines on small screens, unchanged
                          above `sm`. */}
                      <span className="line-clamp-2 text-xs text-muted-foreground sm:block sm:truncate">
                        {task.subtitle}
                      </span>
                    </span>
                    {locked && <Lock className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />}
                    <span className="shrink-0 font-mono text-xs tabular-nums text-muted-foreground">
                      {task.estMinutes}m
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>

          {planLocked && (
            <p className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">
              <Lock className="h-3 w-3" /> The full daily plan is a Premium feature
              {canCheckoutWithPaystack(shell) ? (
                <span className="web-only">
                  {" "}—{" "}
                  <Link href={upgradeHref("premium", shell)} className="font-medium text-primary hover:underline">
                    unlock it
                  </Link>
                </span>
              ) : null}
            </p>
          )}

          {firstIncomplete ? (
            <Link
              href={firstIncomplete.href}
              onClick={() =>
                track("today_plan_started", {
                  task: firstIncomplete.type,
                  target_count: firstIncomplete.targetCount,
                  first_plan: firstPlanExperience,
                })
              }
              className={cn(buttonVariants(), "mt-4 w-full sm:w-auto")}
            >
              {firstIncomplete.actionLabel} <ArrowRight />
            </Link>
          ) : mockDue ? (
            // The sentence stays success-coloured; the action follows the
            // sheet's standard inline link so it reads as the next step.
            <p className="mt-4 text-sm font-medium text-success">
              Plan complete —{" "}
              <Link
                href="/study/mock-exam?mode=mini"
                className="font-medium text-primary hover:underline"
              >
                a quick mock
              </Link>{" "}
              would refresh your timed-practice evidence.
            </p>
          ) : (
            <p className="mt-4 text-sm font-medium text-success">
              Plan complete — come back tomorrow to keep your streak.
            </p>
          )}
        </section>

        <section data-tutorial="study-areas" className="min-w-0 px-6 py-5">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-display text-sm font-semibold uppercase tracking-[0.14em]">
              Study areas
            </h2>
            <Link
              href="/dashboard/progress"
              className="text-xs font-medium text-primary hover:underline"
            >
              All
            </Link>
          </div>

          {measured && hasAttempts && (
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              {blocking ? (
                <>
                  <span className="font-medium text-warning">{SECTION_LABEL[blocking]}</span> is
                  under its own mark — practise it before your next full mock.
                </>
              ) : (
                <>
                  <span className="font-medium text-success">Every section</span> is clearing its
                  own mark.
                </>
              )}
            </p>
          )}

          <ul className="mt-4 space-y-3">
            {mastery.map((row) => {
              const answerCount = perCategoryEvidence[row.id];
              // A practice answer is useful direction, but it is not a
              // starting-check score. Until that check is completed, show the
              // evidence count rather than printing a model percentage as a
              // measurement.
              const assessed = measured && answerCount > 0;
              const status = assessed
                ? `${row.value}%`
                : answerCount > 0
                  ? `${answerCount} ${answerCount === 1 ? "answer" : "answers"} recorded`
                  : "Not assessed";
              return (
                <li key={row.id}>
                {/* Weakness named here is weakness the learner can act on —
                    each row drills its category directly rather than dead-ending
                    as display-only numbers. */}
                <Link
                  href={`/study/questions?category=${row.id}`}
                  className="group block rounded-md focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/25"
                  aria-label={`Practise ${row.name} — ${status}, against a ${row.required}% pass mark`}
                >
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="min-w-0 truncate font-medium text-foreground transition-colors duration-200 ease-soft group-hover:text-primary">
                      {row.name}
                    </span>
                    <span className="shrink-0 font-mono tabular-nums text-muted-foreground">
                      {status}
                      <span className="text-muted-foreground/60"> / {row.required}%</span>
                    </span>
                  </div>
                  <div className="relative mt-1.5 h-1 overflow-hidden rounded-full bg-muted">
                    <div
                      className={cn(
                        "h-full rounded-full transition-[width] duration-500 ease-glass",
                        row.clearing && assessed ? "bg-success" : "bg-primary",
                      )}
                      style={{ width: `${assessed ? row.value : 0}%` }}
                    />
                    <span
                      aria-hidden
                      className="absolute top-0 h-full w-px bg-foreground/40"
                      style={{ left: `${row.required}%` }}
                    />
                  </div>
                </Link>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 text-2xs leading-relaxed text-muted-foreground">
            The tick is the mark that section needs to pass. Tap any to practise it.
          </p>
        </section>
      </div>

      {/* ── The closing line ─────────────────────────────────────────────── */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border/50 px-6 py-3.5">
        <span className="text-xs text-muted-foreground">{rankLine}</span>
        <Link
          href="/dashboard/progress"
          data-tutorial="detailed-progress"
          className="text-xs font-medium text-primary hover:underline"
        >
          Detailed progress
        </Link>
      </div>
    </div>
  );
}

function Figure({
  label,
  value,
  unit,
}: {
  label: string;
  value: React.ReactNode;
  unit?: string;
}) {
  return (
    // Between 768 and ~830 the `md:` sidebar takes 256px while the figures are
    // already four across, leaving each cell 72px of content — 12px short of
    // "Predicted", which then painted outside its own cell. The wide padding
    // waits for `lg`, by which point the column has the room for it again.
    <div className="bg-card/[0.01] px-3 py-4 text-center lg:px-5">
      <p className="text-2xs uppercase tracking-[0.16em] text-muted-foreground">{label}</p>
      <p className="mt-1.5 font-mono text-2xl font-semibold leading-none tabular-nums">
        {value}
        {unit && <span className="ml-1 text-xs font-normal text-muted-foreground">{unit}</span>}
      </p>
    </div>
  );
}

const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];

/**
 * Two weeks as columns, each one a button.
 *
 * Nothing is booked in a study app, so a day carries only whether it was
 * worked — the run of filled marks is the streak made visible. Opening one
 * answers the question the mark provokes: what did I actually do?
 *
 * Future days are inert rather than hidden. Greying them out keeps the two-week
 * grid whole, which is what makes the distance to test day legible.
 */
function DayStrip({
  days,
  openDay,
  onSelect,
}: {
  days: StripDay[];
  openDay: string | null;
  onSelect: (key: string) => void;
}) {
  return (
    <div className="border-t border-border/50 px-6 py-4">
      <div className="grid grid-cols-7 gap-y-2">
        {WEEKDAYS.map((d, i) => (
          <span
            key={i}
            className="text-center text-2xs font-semibold uppercase tracking-wider text-muted-foreground"
          >
            {d}
          </span>
        ))}
        {days.map((d) => {
          const openable = d.state !== "future";
          const isOpen = openDay === d.key;
          return (
            <div key={d.key} className="flex justify-center">
              <button
                type="button"
                disabled={!openable}
                aria-pressed={isOpen}
                aria-current={d.isToday ? "date" : undefined}
                aria-label={`${new Date(`${d.key}T00:00:00`).toLocaleDateString("en-ZA", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}: ${
                  d.state === "test"
                    ? "test day"
                    : d.state === "today"
                      ? "today"
                      : d.state === "worked"
                        ? "studied; open details"
                        : d.state === "missed"
                          ? "no study recorded"
                          : "future day"
                }`}
                onClick={() => onSelect(d.key)}
                title={
                  d.state === "test"
                    ? "Test day"
                    : d.state === "today"
                      ? "Today"
                      : d.state === "worked"
                        ? "Studied — open for the detail"
                        : d.state === "missed"
                          ? "No study recorded"
                          : undefined
                }
                className={cn(
                  "press flex h-8 w-8 items-center justify-center rounded-full text-2xs font-medium tabular-nums",
                  "transition-colors duration-200 ease-soft focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/25",
                  openable && "hover:bg-foreground/10",
                  d.state === "test" && "bg-warning text-warning-foreground",
                  d.state === "today" && "bg-primary text-primary-foreground",
                  d.state === "worked" && "bg-success/20 text-success",
                  d.state === "missed" && "text-muted-foreground/50",
                  d.state === "future" && "cursor-default text-muted-foreground/40",
                  isOpen && "ring-2 ring-primary ring-offset-2 ring-offset-card",
                )}
              >
                {d.state === "test" ? <Flag className="h-3 w-3" /> : d.day}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Seconds as the shortest honest phrase — "0m" is not a study session. */
function duration(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const m = Math.round(seconds / 60);
  if (m < 60) return `${m}m`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}

/**
 * One day, opened.
 *
 * A band inside the sheet rather than a popover, for the same reason nothing
 * else here floats: a layer on top would be a second object. It pushes the
 * entries down while it is open and disappears when the day is closed.
 */
function DayPanel({ detail, onClose }: { detail: DaySummary; onClose: () => void }) {
  const date = new Date(`${detail.key}T00:00:00`);
  const label = date.toLocaleDateString(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  const stats: { label: string; value: string; sub?: string }[] = [];
  if (detail.studiedSeconds > 0) {
    stats.push({ label: "Time studied", value: duration(detail.studiedSeconds) });
  }
  if (detail.questions.answered > 0) {
    stats.push({
      label: "Questions",
      value: `${detail.questions.answered}`,
      sub: `${detail.questions.correct} right · ${detail.questions.accuracy}%`,
    });
  }
  if (detail.flashcards > 0) {
    stats.push({ label: "Flashcards", value: `${detail.flashcards}`, sub: "reviewed" });
  }
  if (detail.mocks.count > 0) {
    stats.push({
      label: detail.mocks.count === 1 ? "Mock exam" : "Mock exams",
      value: detail.mocks.total ? `${detail.mocks.bestScore}/${detail.mocks.total}` : `${detail.mocks.count}`,
      sub:
        detail.mocks.count > 1
          ? `best of ${detail.mocks.count} · ${detail.mocks.passed} passed`
          : detail.mocks.passed
            ? "passed"
            : "not passed",
    });
  }
  if (detail.scenarios.count > 0) {
    stats.push({
      label: detail.scenarios.count === 1 ? "Scenario" : "Scenarios",
      value: `${detail.scenarios.count}`,
      sub: `${detail.scenarios.correct} right`,
    });
  }
  if (detail.readiness !== null) {
    stats.push({ label: "Readiness", value: `${detail.readiness}%`, sub: "recorded that day" });
  }

  return (
    <div className="border-t border-border/50 bg-foreground/[0.03] px-6 py-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-sm font-semibold uppercase tracking-[0.14em]">{label}</h2>
        <button
          type="button"
          onClick={onClose}
          className="press -mr-1 rounded-full p-1 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/25"
          aria-label="Close day detail"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {detail.isEmpty ? (
        <p className="mt-2 text-sm text-muted-foreground">
          Nothing recorded on this day. A missed day costs the streak, not the progress — the
          reviews just wait for you.
        </p>
      ) : (
        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3 lg:grid-cols-6">
          {stats.map((s) => (
            <div key={s.label}>
              <dt className="text-2xs uppercase tracking-[0.14em] text-muted-foreground">
                {s.label}
              </dt>
              <dd className="mt-0.5 font-mono text-lg font-semibold leading-none tabular-nums">
                {s.value}
              </dd>
              {s.sub && <dd className="mt-1 text-2xs text-muted-foreground">{s.sub}</dd>}
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
