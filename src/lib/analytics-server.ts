import "server-only";

/**
 * Server-side PostHog clean-up for account deletion.
 *
 * The browser identifies a signed-in learner by their Supabase user id
 * (src/lib/analytics.ts → identify), so PostHog holds a person whose distinct
 * id is that UUID, with every event they triggered. Deleting the account resets
 * the device but cannot reach PostHog's copy. This deletes the person and their
 * events through PostHog's private API.
 *
 * OPTIONAL and OFF by default. It runs only when both of these are set:
 *  - POSTHOG_PERSONAL_API_KEY: a personal API key with the `person:write` scope
 *    (never the public project key, which can only capture);
 *  - POSTHOG_PROJECT_ID: the numeric project id.
 * Unset, it does nothing, so demo mode and production without the key behave
 * exactly as before. docs/mobile/handoff.md ("Account deletion") has the setup
 * steps; confirm the endpoint against PostHog's API docs before enabling.
 *
 * It NEVER throws and gives up after a short timeout: the account is already
 * deleted when this runs (from `after()`), and analytics clean-up must never
 * turn an erasure into an error. A failure is logged for the owner to finish
 * by hand in PostHog (Persons → search the user id → Delete person).
 */

/** Long enough for one API call, short enough not to hold the function open. */
export const POSTHOG_DELETE_TIMEOUT_MS = 5_000;

/**
 * Where PostHog's private API lives. It is the app host, not the ingestion
 * host the browser sends events to: `eu.i.posthog.com` captures, the API is
 * on `eu.posthog.com`. A reverse-proxy host (NEXT_PUBLIC_POSTHOG_HOST pointed
 * at our own subdomain) only forwards ingestion, so it falls back to the
 * region analytics.ts already uses for its UI host. POSTHOG_API_HOST overrides
 * both, for a US project behind a proxy.
 */
export function posthogApiHost(env: NodeJS.ProcessEnv = process.env): string {
  const explicit = env.POSTHOG_API_HOST?.trim();
  if (explicit) return explicit.replace(/\/+$/, "");
  const ingest = env.NEXT_PUBLIC_POSTHOG_HOST?.trim() ?? "";
  const region = ingest.match(/^https:\/\/(eu|us)\.i\.posthog\.com\/?$/)?.[1];
  return `https://${region ?? "eu"}.posthog.com`;
}

export function isPosthogDeleteConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return !!env.POSTHOG_PERSONAL_API_KEY?.trim() && /^\d+$/.test(env.POSTHOG_PROJECT_ID?.trim() ?? "");
}

/**
 * Delete the PostHog person whose distinct id is `userId`, with their events
 * and recordings. True when PostHog accepted the request (it deletes events
 * asynchronously, off-peak), false when skipped or refused.
 *
 * Endpoint: POST /api/projects/:project_id/persons/bulk_delete/ with
 * { distinct_ids, delete_events, delete_recordings }, scope `person:write`,
 * answered 202 with the persons queued for deletion. One call, no lookup:
 * bulk delete takes distinct ids directly. An unknown distinct id (the learner
 * never consented to analytics, or analytics was off) is not an error.
 */
export async function forgetAnalyticsPerson(
  userId: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<boolean> {
  if (!userId || !isPosthogDeleteConfigured(env)) return false;
  const projectId = env.POSTHOG_PROJECT_ID!.trim();
  const url = `${posthogApiHost(env)}/api/projects/${projectId}/persons/bulk_delete/`;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.POSTHOG_PERSONAL_API_KEY!.trim()}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ distinct_ids: [userId], delete_events: true, delete_recordings: true }),
      signal: AbortSignal.timeout(POSTHOG_DELETE_TIMEOUT_MS),
    });
    if (!res.ok) {
      // The user id is an opaque UUID, not personal data on its own, and the
      // owner needs it to finish the job by hand.
      console.error(`posthog person delete refused (${res.status}) for ${userId}; delete it in PostHog by hand`);
      return false;
    }
    return true;
  } catch (err) {
    console.error(`posthog person delete failed for ${userId}; delete it in PostHog by hand`, err);
    return false;
  }
}
