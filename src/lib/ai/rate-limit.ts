import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { reportLimiterOutage } from "@/lib/ops/limiter-alert";

/**
 * Server-side rate limiting for the AI tutor route.
 *
 * Two stacked windows keyed by client IP:
 *   - burst:  short window that stops scripted floods.
 *   - daily:  a generous per-IP ceiling that bounds total AI-provider spend.
 *
 * Uses Upstash Redis when configured (works across Vercel's ephemeral
 * instances). Falls back to an in-memory limiter when no Upstash env is set —
 * good enough for local dev / single-instance hosting, but NOT reliable on
 * serverless (memory resets per cold start and isn't shared between instances).
 */

const hasUpstash = Boolean(
  process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN,
);

/** Whether this deploy can spend money on a model at all. */
const aiConfigured = Boolean(
  process.env.DEEPSEEK_API_KEY || process.env.ANTHROPIC_API_KEY || process.env.OPENAI_API_KEY,
);
export interface LimitResult {
  success: boolean;
  /** Seconds the caller should wait before retrying (0 when allowed). */
  retryAfter: number;
  /** Set only when shared accounting failed, so text routes can answer locally without spending. */
  reason?: "backend_unavailable";
}

/**
 * A hosted deploy that has an AI provider but no Redis cannot cap spend: the
 * in-memory fallback resets on every cold start and is not shared between
 * serverless instances.
 */
const capsUnenforceable =
  process.env.NODE_ENV === "production" &&
  Boolean(process.env.VERCEL) &&
  process.env.NEXT_PHASE !== "phase-production-build" &&
  aiConfigured &&
  !hasUpstash;

// Production must not ship in that state at all.
//
// Scoped to the production deployment, not every hosted one. Previews match
// `NODE_ENV=production && VERCEL` too, and this throw runs at module scope — so
// on a Preview scope carrying an AI key but no Upstash (which is exactly how
// this project is configured) every AI route answered an opaque 500 instead of
// a reason. Previews are handled below by refusing to serve AI rather than by
// refusing to boot: same protection for the money, without taking the
// deployment down to get it.
if (capsUnenforceable && process.env.VERCEL_ENV === "production") {
  throw new Error(
    "UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN must be set in production when an AI provider is configured — the in-memory rate limiter cannot cap spend on serverless.",
  );
}

/** Uncappable provider spend is refused, while callers may still use a cost-free fallback. */
const BACKEND_UNAVAILABLE: LimitResult = {
  success: false,
  retryAfter: 60,
  reason: "backend_unavailable",
};

const BURST_LIMIT = Number(process.env.TUTOR_BURST_LIMIT ?? 8); // requests
const BURST_WINDOW_S = Number(process.env.TUTOR_BURST_WINDOW_S ?? 10); // seconds
// Shared-IP ceilings only slow coordinated abuse. The server still enforces
// each subscriber's paid allowance by user ID after this guard.
export const AI_IP_DAILY_LIMITS = {
  tutor: Number(process.env.TUTOR_DAILY_IP_LIMIT ?? 100),
  // Two Premium Plus learners can each use their 100-call server allowance
  // behind one household/campus IP without this abuse guard becoming the cap.
  coach: Number(process.env.COACH_DAILY_IP_LIMIT ?? 240),
  vision: Number(process.env.VISION_DAILY_IP_LIMIT ?? 60),
} as const;
const DAILY_LIMIT = AI_IP_DAILY_LIMITS.tutor;
const COACH_DAILY_LIMIT = AI_IP_DAILY_LIMITS.coach;
const VISION_DAILY_LIMIT = AI_IP_DAILY_LIMITS.vision;
const CONTENT_HOURLY_LIMIT = Number(process.env.CONTENT_HOURLY_IP_LIMIT ?? 20); // pack syncs / hour
// Entitlement probes (`/api/content/pack?probe=1`) fire on every app-shell
// mount and on every `online` event — ordinary browsing, not syncing. Sharing
// the tight download bucket above meant a handful of mounts from one mobile
// carrier-grade NAT address exhausted the cap in minutes, and the probe then
// 429'd paying learners into the offline-grace path. Probes get their own
// generous bucket; only full downloads pay the tight one.
const CONTENT_PROBE_HOURLY_LIMIT = Number(process.env.CONTENT_PROBE_HOURLY_IP_LIMIT ?? 120);
// Email triggers: each request makes GoTrue send a real email, so the caps are
// tight — this is an anti-email-bombing bound, not a UX allowance.
const AUTH_RESET_DAILY_LIMIT = Number(process.env.AUTH_RESET_DAILY_IP_LIMIT ?? 10); // reset emails / IP / day
const AUTH_RESEND_DAILY_LIMIT = Number(process.env.AUTH_RESEND_DAILY_IP_LIMIT ?? 6); // confirmation emails / IP / day
// Plan emails to signed-out visitors: an open endpoint that sends mail, so
// the cap is the anti-bombing bound. A shared phone or a classroom on one IP
// still has room for a handful of genuine sends a day.
const PLAN_EMAIL_DAILY_LIMIT = Number(process.env.PLAN_EMAIL_DAILY_IP_LIMIT ?? 8);
// Unsigned or forged unsubscribe attempts — what probing that endpoint looks
// like. Its own bucket rather than the plan-email one: sharing meant a handful
// of bad links (a scanner, or a mail client that wrapped a real link across two
// lines) spent the daily plan-email allowance for everyone behind the same
// address, and South African mobile traffic is heavily CGNAT'd. A valid
// signature is never counted here at all, so this only ever bounds probing.
const UNSUBSCRIBE_PROBE_DAILY_LIMIT = Number(process.env.UNSUBSCRIBE_PROBE_DAILY_IP_LIMIT ?? 20);

// Reports of AI output (/api/ai-report). Each one is a stored row and an email
// to support, so the per-IP bound is what keeps the endpoint from being a
// mail relay. A learner who reports a bad answer does it a few times, not
// thirty; a classroom on one address still has room.
const AI_REPORT_HOURLY_IP_LIMIT = 30;
/** Per account, per day: well above any honest use, low enough to bound an inbox. */
export const AI_REPORT_DAILY_USER_LIMIT = 20;

let redis: Redis | null = null;
let burst: Ratelimit | null = null;
let daily: Ratelimit | null = null;
let checkout: Ratelimit | null = null;
let coachBurst: Ratelimit | null = null;
let coachDaily: Ratelimit | null = null;
let visionBurst: Ratelimit | null = null;
let visionDaily: Ratelimit | null = null;
let content: Ratelimit | null = null;
let contentProbe: Ratelimit | null = null;
let logLimiter: Ratelimit | null = null;
let authReset: Ratelimit | null = null;
let authResend: Ratelimit | null = null;
let planEmail: Ratelimit | null = null;
let unsubscribeProbe: Ratelimit | null = null;
let aiReport: Ratelimit | null = null;

if (hasUpstash) {
  redis = Redis.fromEnv();
  burst = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(BURST_LIMIT, `${BURST_WINDOW_S} s`),
    prefix: "k53:tutor:burst",
    analytics: false,
  });
  daily = new Ratelimit({
    redis,
    limiter: Ratelimit.fixedWindow(DAILY_LIMIT, "1 d"),
    prefix: "k53:tutor:day",
    analytics: false,
  });
  checkout = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(10, "60 s"),
    prefix: "k53:checkout",
    analytics: false,
  });
  coachBurst = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(6, "10 s"),
    prefix: "k53:coach:burst",
    analytics: false,
  });
  coachDaily = new Ratelimit({
    redis,
    limiter: Ratelimit.fixedWindow(COACH_DAILY_LIMIT, "1 d"),
    prefix: "k53:coach:day",
    analytics: false,
  });
  visionBurst = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(4, "60 s"),
    prefix: "k53:vision:burst",
    analytics: false,
  });
  visionDaily = new Ratelimit({
    redis,
    limiter: Ratelimit.fixedWindow(VISION_DAILY_LIMIT, "1 d"),
    prefix: "k53:vision:day",
    analytics: false,
  });
  content = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(CONTENT_HOURLY_LIMIT, "1 h"),
    prefix: "k53:content",
    analytics: false,
  });
  contentProbe = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(CONTENT_PROBE_HOURLY_LIMIT, "1 h"),
    prefix: "k53:content:probe",
    analytics: false,
  });
  logLimiter = new Ratelimit({
    redis,
    limiter: Ratelimit.fixedWindow(10, "60 s"),
    prefix: "k53:log",
    analytics: false,
  });
  authReset = new Ratelimit({
    redis,
    limiter: Ratelimit.fixedWindow(AUTH_RESET_DAILY_LIMIT, "1 d"),
    prefix: "k53:auth:reset",
    analytics: false,
  });
  authResend = new Ratelimit({
    redis,
    limiter: Ratelimit.fixedWindow(AUTH_RESEND_DAILY_LIMIT, "1 d"),
    prefix: "k53:auth:resend",
    analytics: false,
  });
  planEmail = new Ratelimit({
    redis,
    limiter: Ratelimit.fixedWindow(PLAN_EMAIL_DAILY_LIMIT, "1 d"),
    prefix: "k53:plan:email",
    analytics: false,
  });
  unsubscribeProbe = new Ratelimit({
    redis,
    limiter: Ratelimit.fixedWindow(UNSUBSCRIBE_PROBE_DAILY_LIMIT, "1 d"),
    prefix: "k53:unsub:probe",
    analytics: false,
  });
  aiReport = new Ratelimit({
    redis,
    limiter: Ratelimit.fixedWindow(AI_REPORT_HOURLY_IP_LIMIT, "1 h"),
    prefix: "k53:ai:report",
    analytics: false,
  });
}

// ── In-memory fallback ───────────────────────────────────────────────────────
interface Bucket {
  count: number;
  resetAt: number;
}
const memBuckets = new Map<string, Bucket>();

function memLimit(key: string, limit: number, windowMs: number): LimitResult {
  const now = Date.now();
  // Buckets are keyed per IP/user/day and never expire on their own — sweep
  // stale ones occasionally so a long-lived instance doesn't grow forever.
  if (memBuckets.size > 10_000) {
    for (const [k, v] of memBuckets) {
      if (now > v.resetAt) memBuckets.delete(k);
    }
  }
  const b = memBuckets.get(key);
  if (!b || now > b.resetAt) {
    memBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return { success: true, retryAfter: 0 };
  }
  if (b.count >= limit) {
    return { success: false, retryAfter: Math.ceil((b.resetAt - now) / 1000) };
  }
  b.count += 1;
  return { success: true, retryAfter: 0 };
}

/**
 * Bound request work on this instance while forbidding shared provider spend.
 * `reason` remains present on allowed requests so routes select their local,
 * cost-free fallback. Once the emergency bucket fills, the ordinary refusal
 * has no reason and routes return 429 before auth or body parsing.
 */
function allowCostFreeFallback(
  surface: "tutor" | "coach",
  ip: string,
  burstLimit: number,
  burstWindowMs: number,
  dailyLimit: number,
): LimitResult {
  const burstResult = memLimit(`outage:${surface}:burst:${ip}`, burstLimit, burstWindowMs);
  if (!burstResult.success) return burstResult;
  const dailyResult = memLimit(`outage:${surface}:day:${ip}`, dailyLimit, 86_400_000);
  if (!dailyResult.success) return dailyResult;
  return { success: true, retryAfter: 0, reason: "backend_unavailable" };
}

/** Whether real (Redis-backed) limiting is active. Useful for diagnostics. */
export const rateLimitBackend: "upstash" | "memory" = hasUpstash ? "upstash" : "memory";

/**
 * Client IP from proxy headers. `x-real-ip` is set by the hosting platform
 * (Vercel) and can't be forged by the caller. In `x-forwarded-for` only the
 * RIGHTMOST entry was appended by the trusted proxy — the leftmost values are
 * client-supplied and spoofable, so they must never key a rate limit.
 */
export function clientIp(req: Request): string {
  const real = req.headers.get("x-real-ip")?.trim();
  if (real) return real;
  const xff = req.headers.get("x-forwarded-for");
  if (xff) {
    const parts = xff.split(",").map((p) => p.trim()).filter(Boolean);
    if (parts.length > 0) return parts[parts.length - 1];
  }
  return "anon";
}

/** Seconds until the daily fixed window (UTC midnight) resets. */
function secondsToUtcMidnight(): number {
  const now = new Date();
  const midnight = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
  return Math.max(1, Math.ceil((midnight - now.getTime()) / 1000));
}

/**
 * Per-user daily allowance for an AI surface — the server-enforced version of
 * the plan caps (see entitlements.server.ts). Keyed by user id so shared IPs
 * (campus Wi-Fi, mobile CGNAT) never eat a paying user's quota, and a
 * tampered client can't exceed its tier. `limit <= 0` means the tier doesn't
 * include the feature at all.
 */
export async function limitUserDaily(
  surface: string,
  userId: string,
  limit: number,
): Promise<LimitResult> {
  if (limit <= 0) return { success: false, retryAfter: 0 };
  const day = new Date().toISOString().slice(0, 10);
  const key = `k53:u:${surface}:${userId}:${day}`;
  try {
    if (redis) {
      // One round-trip instead of two: incr and expire are pipelined into a
      // single HTTP call. Re-running expire on every increment is harmless —
      // the key is date-scoped, so extending its 25h TTL only delays garbage
      // collection of a key that can never be reused.
      const pipe = redis.pipeline();
      pipe.incr(key);
      pipe.expire(key, 90_000);
      const [n] = await pipe.exec<number[]>();
      return n <= limit
        ? { success: true, retryAfter: 0 }
        : { success: false, retryAfter: secondsToUtcMidnight() };
    }
    return memLimit(key, limit, 86_400_000);
  } catch (err) {
    // Redis outage: degrade to the per-instance in-memory limiter — weaker
    // than shared state, but the caps stay bounded instead of vanishing.
    console.error("rate-limit error", err);
    return memLimit(key, limit, 86_400_000);
  }
}

/**
 * Give back ONE unit of a per-user daily allowance after the fact.
 *
 * Vision meters the scan before the provider call (the cap must gate
 * concurrency, not trail it), so a call whose provider died still burned a
 * paid scan without serving anything. This refunds it. The counter is floored
 * at zero — a refund can never mint allowance that wasn't spent.
 */
export async function refundUserDaily(surface: string, userId: string): Promise<void> {
  const day = new Date().toISOString().slice(0, 10);
  const key = `k53:u:${surface}:${userId}:${day}`;
  try {
    if (redis) {
      const n = await redis.decr(key);
      if (n < 0) await redis.incr(key); // restore to zero, never below
      return;
    }
    const b = memBuckets.get(key);
    if (b && b.count > 0) b.count -= 1;
  } catch (err) {
    // Best-effort by definition — a failed refund just leaves the burn.
    console.error("rate-limit refund error", err);
  }
}

/**
 * Per-user daily caps for the account-management actions.
 *
 * These routes shared exactly one bucket — `limitCheckout`, keyed on IP — and
 * that is the wrong axis for them. Cancelling and deleting
 * are per-account actions, and South African mobile traffic is heavily CGNAT'd:
 * one person hammering the endpoint from a campus or mobile network took the
 * whole IP's budget, so a stranger could stop somebody else from cancelling
 * their own subscription or deleting their own account. The IP limit stays as
 * the outer abuse guard; these are the per-account ones underneath it.
 *
 * Deliberately generous. Nobody legitimately cancels five times in a day, but
 * this cap must never be the reason a person cannot stop being billed — that
 * failure is worse than the abuse it prevents.
 */
export const ACCOUNT_DAILY_LIMIT = {
  /** Self-serve cancellation (and the auto-refund it can trigger). */
  cancel: 5,
  /** Irreversible account deletion. */
  delete: 5,
  /** Server-side progress reset — destructive, but not deletion-level. */
  reset: 3,
  /** Deletion-code emails. Doubles as the anti-email-bombing cap. */
  deletion_code: 5,
} as const;

/**
 * Client error reports: tight per-IP cap so the log can't be flooded.
 *
 * Shared (Redis-backed) like every other limiter when Upstash is configured:
 * a per-instance counter on serverless multiplies by instance count, so the
 * effective cap was "10/min × N cold starts" — enough to flood platform logs
 * (which are billed per GB ingested) from one IP. The memory fallback stays
 * for local dev and single-instance hosts, where it genuinely is shared state.
 */
export async function limitLog(ip: string): Promise<LimitResult> {
  try {
    if (logLimiter) {
      const r = await logLimiter.limit(ip);
      return r.success
        ? { success: true, retryAfter: 0 }
        : { success: false, retryAfter: Math.max(1, Math.ceil((r.reset - Date.now()) / 1000)) };
    }
  } catch (err) {
    console.error("rate-limit error", err);
  }
  return memLimit(`log:${ip}`, 10, 60_000);
}

/**
 * Content-pack downloads.
 *
 * A real device syncs once and then serves from its cache, re-syncing only when
 * CONTENT_VERSION moves — a handful of times a month. Anything hitting this
 * repeatedly is scraping the bank, so the cap can be tight without ever
 * touching a legitimate learner. 6/hour leaves room for a flaky connection
 * retrying, a second device, and a content release landing mid-session.
 *
 * Redis-backed like the other paid surfaces, not memLimit: the whole point of
 * this endpoint is that it guards the product, and a per-instance counter that
 * resets on cold start is not a guard on serverless. The in-memory path stays
 * only as the local-dev fallback.
 */
export async function limitContent(ip: string): Promise<LimitResult> {
  try {
    if (content) {
      const r = await content.limit(ip);
      return r.success
        ? { success: true, retryAfter: 0 }
        : { success: false, retryAfter: Math.max(1, Math.ceil((r.reset - Date.now()) / 1000)) };
    }
    return memLimit(`content:${ip}`, CONTENT_HOURLY_LIMIT, 3_600_000);
  } catch (err) {
    console.error("rate-limit error", err);
    return memLimit(`content:${ip}`, CONTENT_HOURLY_LIMIT, 3_600_000);
  }
}

/**
 * Entitlement probes — see CONTENT_PROBE_HOURLY_LIMIT. Deliberately generous:
 * this endpoint answers "is this account still paid?" on every mount, and its
 * failure mode (429) silently degrades paying learners to the grace path, so
 * the cap must never be reachable by ordinary browsing.
 */
export async function limitContentProbe(ip: string): Promise<LimitResult> {
  try {
    if (contentProbe) {
      const r = await contentProbe.limit(ip);
      return r.success
        ? { success: true, retryAfter: 0 }
        : { success: false, retryAfter: Math.max(1, Math.ceil((r.reset - Date.now()) / 1000)) };
    }
    return memLimit(`content:probe:${ip}`, CONTENT_PROBE_HOURLY_LIMIT, 3_600_000);
  } catch (err) {
    console.error("rate-limit error", err);
    return memLimit(`content:probe:${ip}`, CONTENT_PROBE_HOURLY_LIMIT, 3_600_000);
  }
}

/** Modest per-IP limit for checkout-session creation (10/min). */
export async function limitCheckout(ip: string): Promise<LimitResult> {
  try {
    if (checkout) {
      const r = await checkout.limit(ip);
      return r.success
        ? { success: true, retryAfter: 0 }
        : { success: false, retryAfter: Math.max(1, Math.ceil((r.reset - Date.now()) / 1000)) };
    }
    return memLimit(`checkout:${ip}`, 10, 60_000);
  } catch (err) {
    console.error("rate-limit error", err);
    return memLimit(`checkout:${ip}`, 10, 60_000);
  }
}

/**
 * Reports of AI output (/api/ai-report): per-IP, hourly. Fails open to the
 * in-memory fallback on a Redis outage, like checkout: a report costs nothing
 * but a row and an email, and refusing one because the limiter hiccupped
 * would hide exactly the content Play wants reported.
 */
export async function limitAiReport(ip: string): Promise<LimitResult> {
  try {
    if (aiReport) {
      const r = await aiReport.limit(ip);
      return r.success
        ? { success: true, retryAfter: 0 }
        : { success: false, retryAfter: Math.max(1, Math.ceil((r.reset - Date.now()) / 1000)) };
    }
  } catch (err) {
    console.error("rate-limit error", err);
  }
  return memLimit(`ai-report:${ip}`, AI_REPORT_HOURLY_IP_LIMIT, 3_600_000);
}

/**
 * Password-reset emails (/api/auth/request-reset): tight per-IP daily cap.
 *
 * The reset page used to call GoTrue directly from the browser, where the only
 * bound on how many reset emails one IP could trigger was GoTrue's own limiter
 * — so a script could email-bomb any inbox all day. Proxying through the API
 * with this cap makes the bound ours. Deliberately fail-open to the in-memory
 * fallback on a Redis outage (like checkout, unlike vision): nobody spends
 * money here, and locking people out of resetting their own password because
 * a limiter hiccupped is worse than the abuse it invites for a few minutes.
 */
export async function limitAuthReset(ip: string): Promise<LimitResult> {
  try {
    if (authReset) {
      const r = await authReset.limit(ip);
      return r.success
        ? { success: true, retryAfter: 0 }
        : { success: false, retryAfter: Math.max(1, Math.ceil((r.reset - Date.now()) / 1000)) };
    }
    return memLimit(`auth:reset:${ip}`, AUTH_RESET_DAILY_LIMIT, 86_400_000);
  } catch (err) {
    console.error("rate-limit error", err);
    return memLimit(`auth:reset:${ip}`, AUTH_RESET_DAILY_LIMIT, 86_400_000);
  }
}

/**
 * Confirmation-resend emails (/api/auth/resend-confirmation): same posture as
 * `limitAuthReset`, slightly tighter — resends are rarer legitimate traffic
 * (one lost email, maybe two) and an equally attractive bombing vector.
 */
export async function limitAuthResend(ip: string): Promise<LimitResult> {
  try {
    if (authResend) {
      const r = await authResend.limit(ip);
      return r.success
        ? { success: true, retryAfter: 0 }
        : { success: false, retryAfter: Math.max(1, Math.ceil((r.reset - Date.now()) / 1000)) };
    }
    return memLimit(`auth:resend:${ip}`, AUTH_RESEND_DAILY_LIMIT, 86_400_000);
  } catch (err) {
    console.error("rate-limit error", err);
    return memLimit(`auth:resend:${ip}`, AUTH_RESEND_DAILY_LIMIT, 86_400_000);
  }
}

/**
 * Plan emails (/api/plan-email).
 *
 * Same posture as the auth email triggers: each request puts a real message in
 * someone's inbox, and the endpoint has no account behind it to key on, so IP
 * is all there is. The unsubscribe endpoints used to share this bucket — see
 * `limitUnsubscribeProbe` for why they no longer do.
 */
export async function limitPlanEmail(ip: string): Promise<LimitResult> {
  try {
    if (planEmail) {
      const r = await planEmail.limit(ip);
      return r.success
        ? { success: true, retryAfter: 0 }
        : { success: false, retryAfter: Math.max(1, Math.ceil((r.reset - Date.now()) / 1000)) };
    }
    return memLimit(`plan:email:${ip}`, PLAN_EMAIL_DAILY_LIMIT, 86_400_000);
  } catch (err) {
    console.error("rate-limit error", err);
    return memLimit(`plan:email:${ip}`, PLAN_EMAIL_DAILY_LIMIT, 86_400_000);
  }
}

/**
 * Unsubscribe attempts that carry no valid signature (/api/unsubscribe,
 * /api/unsubscribe/reminders).
 *
 * A valid HMAC proves the caller holds a link we minted, so those are never
 * counted — the #102 lesson, since Gmail sends one-click POSTs from Google's
 * shared IP ranges. What is left is probing, and it gets a bucket of its own so
 * it cannot spend the plan-email allowance of every real visitor behind the
 * same CGNAT address.
 */
export async function limitUnsubscribeProbe(ip: string): Promise<LimitResult> {
  try {
    if (unsubscribeProbe) {
      const r = await unsubscribeProbe.limit(ip);
      return r.success
        ? { success: true, retryAfter: 0 }
        : { success: false, retryAfter: Math.max(1, Math.ceil((r.reset - Date.now()) / 1000)) };
    }
    return memLimit(`unsub:probe:${ip}`, UNSUBSCRIBE_PROBE_DAILY_LIMIT, 86_400_000);
  } catch (err) {
    console.error("rate-limit error", err);
    return memLimit(`unsub:probe:${ip}`, UNSUBSCRIBE_PROBE_DAILY_LIMIT, 86_400_000);
  }
}

/** Burst + daily limits for the coach route (recaps / plan rationale). */
export async function limitCoach(ip: string): Promise<LimitResult> {
  if (capsUnenforceable) return allowCostFreeFallback("coach", ip, 6, 10_000, COACH_DAILY_LIMIT);
  try {
    if (coachBurst && coachDaily) {
      const [b, d] = await Promise.all([coachBurst.limit(ip), coachDaily.limit(ip)]);
      if (!b.success) {
        return { success: false, retryAfter: Math.max(1, Math.ceil((b.reset - Date.now()) / 1000)) };
      }
      if (!d.success) {
        return { success: false, retryAfter: Math.max(1, Math.ceil((d.reset - Date.now()) / 1000)) };
      }
      return { success: true, retryAfter: 0 };
    }
    const b = memLimit(`coach:burst:${ip}`, 6, 10_000);
    if (!b.success) return b;
    return memLimit(`coach:day:${ip}`, COACH_DAILY_LIMIT, 86_400_000);
  } catch (err) {
    console.error("rate-limit error", err);
    reportLimiterOutage("coach", err);
    return allowCostFreeFallback("coach", ip, 6, 10_000, COACH_DAILY_LIMIT);
  }
}

/** Vision scans: 4/min burst, tight daily cap — these are the priciest calls. */
export async function limitVision(ip: string): Promise<LimitResult> {
  if (capsUnenforceable) return BACKEND_UNAVAILABLE;
  try {
    if (visionBurst && visionDaily) {
      const [b, d] = await Promise.all([visionBurst.limit(ip), visionDaily.limit(ip)]);
      if (!b.success) {
        return { success: false, retryAfter: Math.max(1, Math.ceil((b.reset - Date.now()) / 1000)) };
      }
      if (!d.success) {
        return { success: false, retryAfter: Math.max(1, Math.ceil((d.reset - Date.now()) / 1000)) };
      }
      return { success: true, retryAfter: 0 };
    }
    const b = memLimit(`vision:burst:${ip}`, 4, 60_000);
    if (!b.success) return b;
    return memLimit(`vision:day:${ip}`, VISION_DAILY_LIMIT, 86_400_000);
  } catch (err) {
    // Vision calls are the priciest in the app — if the limiter itself is
    // down we cannot know how much has been spent, so fail CLOSED.
    console.error("rate-limit error", err);
    reportLimiterOutage("vision", err);
    return BACKEND_UNAVAILABLE;
  }
}

/** Apply burst + daily limits for a client IP. Shared-backend errors forbid provider spend. */
export async function limitTutor(ip: string): Promise<LimitResult> {
  if (capsUnenforceable) {
    return allowCostFreeFallback("tutor", ip, BURST_LIMIT, BURST_WINDOW_S * 1000, DAILY_LIMIT);
  }
  try {
    if (burst && daily) {
      // Both windows fire in one round-trip instead of two serial ones — this
      // runs before auth on every AI request, so the saved RTT is paid by
      // every message. Trade-off: a burst-rejected request also ticks the
      // daily counter, which only ever tightens the cap on an active flood.
      const [b, d] = await Promise.all([burst.limit(ip), daily.limit(ip)]);
      if (!b.success) {
        return { success: false, retryAfter: Math.max(1, Math.ceil((b.reset - Date.now()) / 1000)) };
      }
      if (!d.success) {
        return { success: false, retryAfter: Math.max(1, Math.ceil((d.reset - Date.now()) / 1000)) };
      }
      return { success: true, retryAfter: 0 };
    }

    // No Upstash configured — in-memory fallback.
    const b = memLimit(`burst:${ip}`, BURST_LIMIT, BURST_WINDOW_S * 1000);
    if (!b.success) return b;
    return memLimit(`day:${ip}`, DAILY_LIMIT, 86_400_000);
  } catch (err) {
    // A per-instance provider budget multiplies by the number of serverless
    // instances. Bound request work locally, but force a cost-free answer.
    console.error("rate-limit error", err);
    reportLimiterOutage("tutor", err);
    return allowCostFreeFallback("tutor", ip, BURST_LIMIT, BURST_WINDOW_S * 1000, DAILY_LIMIT);
  }
}
