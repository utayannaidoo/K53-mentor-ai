"use client";

/**
 * Product analytics (PostHog), fully gated by NEXT_PUBLIC_POSTHOG_KEY —
 * without it every call is a no-op, so demo/dev deployments send nothing.
 *
 * posthog-js is loaded DYNAMICALLY, and that is load-bearing: statically it
 * cost ~60KB gzipped inside the chunk shared by every route on the site —
 * paid by every visitor on SA mobile data before this page's first question,
 * including the marketing pages whose whole job is to load fast on a weak
 * signal. Now the library is fetched after hydration, off the critical path,
 * and not at all when unconfigured.
 *
 * The public API stays synchronous: callers keep writing plain `track(...)`.
 * Calls that land before the library has loaded are buffered (in call order)
 * and flushed on load, so nothing fired during first paint is lost — the
 * diagnostic-start event a learner triggers 300ms into the session still
 * arrives. Ordering holds because `.then` callbacks on one promise resolve in
 * registration order.
 *
 * Pageviews are captured manually (App Router route changes don't reload).
 */

const KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY;
// Must match the region the PostHog project was created in (this one is EU) —
// a mismatch drops events silently, with no error anywhere. If a managed
// reverse proxy is ever added to dodge ad blockers, point it at a DEDICATED
// SUBDOMAIN, never the apex: the proxy setup replaces the domain's DNS record,
// and on the apex that takes the whole site down (happened 2026-08-25).
const HOST = process.env.NEXT_PUBLIC_POSTHOG_HOST ?? "https://eu.i.posthog.com";
// With a proxy api_host, PostHog-generated links (session replay, toolbar)
// would otherwise point at our domain instead of the dashboard.
const UI_HOST = "https://eu.posthog.com";

type PostHog = typeof import("posthog-js").default;

let instance: PostHog | null = null;
let loading: Promise<void> | null = null;
/** Ops captured before init finished; flushed in order once it has. */
let buffer: Array<(ph: PostHog) => void> = [];
/** Buffered ops are non-critical telemetry — never let the queue grow unbounded. */
const BUFFER_CAP = 100;

function load(): Promise<void> {
  if (!loading) {
    loading = import("posthog-js")
      .then((m) => {
        const ph = m.default;
        ph.init(KEY!, {
          api_host: HOST,
          ui_host: UI_HOST,
          defaults: "2026-05-30",
          // Only signed-in (identified) learners get person profiles —
          // anonymous pageviews stay profile-less.
          person_profiles: "identified_only",
          capture_pageview: false, // manual — see trackPageview
          capture_pageleave: true,
          autocapture: false, // explicit events only; keeps payloads and noise down
          // Never record screens, even if session replay is switched on in the
          // PostHog project. /privacy promises only named events, and the Play
          // Data safety form declares no screen recording. It was on in the
          // project and recording until 2026-12-16.
          disable_session_recording: true,
          persistence: "localStorage",
        });
        return ph;
      })
      .then((ph) => {
        instance = ph;
        const ops = buffer;
        buffer = [];
        for (const op of ops) {
          try {
            op(ph);
          } catch {
            /* one bad event must not kill the flush */
          }
        }
      })
      // Analytics is never allowed to break the app — an ad-blocker or a
      // failed chunk fetch just means no telemetry this page load.
      .catch(() => {});
  }
  return loading;
}

function run(op: (ph: PostHog) => void): void {
  if (!KEY || typeof window === "undefined") return;
  if (instance) {
    op(instance);
    return;
  }
  if (buffer.length < BUFFER_CAP) buffer.push(op);
  void load();
}

/**
 * First-touch campaign attribution.
 *
 * PostHog reads utm_* off `$current_url` on a pageview, and `trackPageview`
 * below deliberately sends origin + path with no query string — so without this
 * the tags never reach PostHog at all. It is also *first*-touch on purpose: a
 * learner who arrives from a TikTok link, leaves, and comes back a week later by
 * typing the domain should still be credited to TikTok, so the stored value is
 * written once and never overwritten.
 *
 * Reading the URL is synchronous even though posthog-js is not, so
 * `attributionProps()` is already correct on the first render — only the person
 * property rides the buffer and waits for the dynamic import.
 *
 * Kept out of super properties: attaching five more fields to every event would
 * undo the payload restraint the rest of this file is built around (autocapture
 * off, small named vocabulary). Attribution rides on the person record, plus the
 * two conversion events where a funnel actually needs it inline.
 */
const ATTRIBUTION_KEY = "k53:attribution";
const UTM_PARAMS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"] as const;

type Attribution = Partial<Record<(typeof UTM_PARAMS)[number], string>>;

let attribution: Attribution = {};

function readStoredAttribution(): Attribution | null {
  try {
    const raw = window.localStorage.getItem(ATTRIBUTION_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    // Junk that parses but is not an object (a bare string, an array) would
    // otherwise pass the emptiness check below and stand in for real tags.
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Attribution)
      : null;
  } catch {
    // Private mode, quota, or hand-edited junk — attribution is never worth
    // breaking a page load over.
    return null;
  }
}

function captureAttribution(): void {
  const stored = readStoredAttribution();
  if (stored && Object.keys(stored).length > 0) {
    attribution = stored;
    return;
  }

  const params = new URLSearchParams(window.location.search);
  const fresh: Attribution = {};
  for (const key of UTM_PARAMS) {
    // Cap the length: these land in a person property and arrive from a URL
    // anyone can craft.
    const value = params.get(key)?.trim().slice(0, 120);
    if (value) fresh[key] = value;
  }
  if (Object.keys(fresh).length === 0) return;

  attribution = fresh;
  try {
    window.localStorage.setItem(ATTRIBUTION_KEY, JSON.stringify(fresh));
  } catch {
    // Non-fatal — the in-memory copy still tags this session's events.
  }
  // The undefined first argument is $set_once, so a later visit carrying
  // different tags cannot rewrite the origin even on a device that lost its
  // localStorage.
  run((ph) => ph.setPersonProperties(undefined, fresh));
}

/** First-touch utm_* tags, for events where the funnel needs them inline. */
export function attributionProps(): Record<string, string> {
  return { ...attribution };
}

/** Boots PostHog (no-op without a key). Called by AnalyticsProvider on mount. */
export function initAnalytics(): void {
  if (!KEY || typeof window === "undefined") return;
  // Before load(): the tags must be readable synchronously by anything that
  // fires a conversion event during first paint.
  captureAttribution();
  void load();
}

export function trackPageview(path: string): void {
  // Resolve the URL now: a buffered pageview must describe where the learner
  // was when it fired, not where they are when the flush happens.
  const url = window.location.origin + path;
  run((ph) => ph.capture("$pageview", { $current_url: url }));
}

export type AnalyticsEvent =
  | "signup_completed"
  /**
   * Top-of-funnel CTA. Every marketing CTA fires this with a `location`
   * prop ("hero" | "nav" | "cta_band" | "pricing_premium" | …) so the
   * landing → signup funnel can be attributed per section — before this,
   * the first measured step sat deep inside onboarding and no landing
   * section's contribution could be compared.
   */
  | "cta_clicked"
  | "signup_started"
  | "login_completed"
  | "onboarding_completed"
  /** Started the placement diagnostic (completes are `diagnostic_completed`). */
  | "diagnostic_started"
  | "diagnostic_completed"
  | "diagnostic_skipped"
  /** A mock/drill paper was opened (completions are `mock_completed`). */
  | "mock_started"
  | "trial_end_shown"
  | "checkout_started"
  | "plan_activated"
  | "payment_return_unverified"
  /**
   * The other end of `plan_activated`. Without it the funnel could show people
   * arriving and never show them leaving, so retention was unanswerable — you
   * could count subscribers but not how long they stayed. `refunded` separates
   * a money-back cancellation inside the 7-day window from someone leaving
   * months later; those are different problems wearing the same event name.
   */
  | "subscription_cancelled"
  | "mock_completed"
  | "drill_started"
  | "drill_completed"
  /**
   * Tutor events. `provider` on tutor_message_sent is the load-bearing one:
   * when a provider is down or out of credit the cascade falls through to the
   * local explainer and the learner is served the lesser product without
   * anything erroring. A breakdown by provider is the only place that shows
   * up — and, because the fallback costs roughly nine times DeepSeek, it is
   * also the cheapest margin alarm available.
   */
  | "tutor_message_sent"
  | "tutor_cap_hit"
  | "tutor_topup_shown"
  | "tutor_topup_completed"
  | "tts_used"
  | "share_card_shared"
  | "share_card_downloaded"
  | "share_text_copied"
  | "guided_step_completed"
  | "guided_paywall_shown"
  | "guided_practice_completed"
  | "navi_tour_step_viewed"
  | "navi_tour_completed"
  | "navi_tour_skipped"
  | "today_plan_started"
  /** The upgrade card rendered. Says nothing about whether anyone saw it. */
  | "paywall_viewed"
  /** Its button was in plain view for about a second (hooks/use-seen.ts). */
  | "paywall_cta_seen"
  /** `button` is "unlock" (the main one) or "compare" (Compare plans). */
  | "paywall_cta_clicked"
  | "landing_preview_interacted"
  /** The ungated /free-quiz reached its result screen. */
  | "free_quiz_completed";

export function track(event: AnalyticsEvent, props?: Record<string, string | number | boolean>): void {
  run((ph) => ph.capture(event, props));
}

/**
 * Send an exception to PostHog's error tracking, which groups repeats into one
 * issue and can alert on a spike.
 *
 * This runs alongside the POST to /api/log rather than replacing it: the log
 * line is the only report that still works when analytics is unconfigured or
 * blocked, and ad blockers drop a meaningful share of PostHog traffic on SA
 * mobile. Two sinks, neither load-bearing on its own.
 */
export function captureException(error: Error, props?: Record<string, string>): void {
  run((ph) => ph.captureException(error, props));
}

/** Tie events to the account (called after sign-in). */
export function identify(userId: string, props?: Record<string, string>): void {
  run((ph) => ph.identify(userId, props));
}

/** Clear the current person before another learner can use this device. */
export function resetAnalytics(): void {
  if (!KEY || typeof window === "undefined") return;
  buffer = [];
  run((ph) => ph.reset());
}
