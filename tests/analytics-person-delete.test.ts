import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { forgetAnalyticsPerson, posthogApiHost, POSTHOG_DELETE_TIMEOUT_MS } from "@/lib/analytics-server";

/**
 * Account deletion asks PostHog to delete the person (distinct id = user id)
 * and their events. Optional: a no-op without the keys. Never throws, never
 * waits long. The endpoint is PostHog's documented persons bulk delete; confirm
 * it against PostHog's API docs before enabling (docs/mobile/handoff.md).
 */

const USER_ID = "30000000-0000-0000-0000-000000000001";
const ENV = {
  POSTHOG_PERSONAL_API_KEY: "phx_test",
  POSTHOG_PROJECT_ID: "12345",
  NEXT_PUBLIC_POSTHOG_HOST: "https://eu.i.posthog.com",
} as unknown as NodeJS.ProcessEnv;

const fetchMock = vi.fn();
beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("forgetAnalyticsPerson", () => {
  it("bulk-deletes the person by distinct id, with events and recordings", async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ persons_queued_for_deletion: 1 }), { status: 202 }));
    expect(await forgetAnalyticsPerson(USER_ID, ENV)).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://eu.posthog.com/api/projects/12345/persons/bulk_delete/");
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer phx_test");
    expect(JSON.parse(String(init.body))).toEqual({ distinct_ids: [USER_ID], delete_events: true, delete_recordings: true });
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it.each([
    ["no key", { ...ENV, POSTHOG_PERSONAL_API_KEY: "" }],
    ["no project", { ...ENV, POSTHOG_PROJECT_ID: undefined }],
    ["a non-numeric project", { ...ENV, POSTHOG_PROJECT_ID: "my-project" }],
    ["demo mode: nothing set", {}],
  ])("does nothing with %s", async (_label, env) => {
    expect(await forgetAnalyticsPerson(USER_ID, env as NodeJS.ProcessEnv)).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("never throws: a refusal, a network error and a timeout all resolve false", async () => {
    fetchMock.mockResolvedValueOnce(new Response("forbidden", { status: 403 }));
    expect(await forgetAnalyticsPerson(USER_ID, ENV)).toBe(false);
    fetchMock.mockRejectedValueOnce(new TypeError("fetch failed"));
    expect(await forgetAnalyticsPerson(USER_ID, ENV)).toBe(false);
    fetchMock.mockRejectedValueOnce(new DOMException("The operation was aborted due to timeout", "TimeoutError"));
    expect(await forgetAnalyticsPerson(USER_ID, ENV)).toBe(false);
  });

  it("gives up quickly", () => {
    expect(POSTHOG_DELETE_TIMEOUT_MS).toBeLessThanOrEqual(10_000);
  });
});

describe("posthogApiHost", () => {
  it("maps the ingestion host to the app host of the same region", () => {
    expect(posthogApiHost({ NEXT_PUBLIC_POSTHOG_HOST: "https://us.i.posthog.com" } as never)).toBe("https://us.posthog.com");
    expect(posthogApiHost({ NEXT_PUBLIC_POSTHOG_HOST: "https://eu.i.posthog.com/" } as never)).toBe("https://eu.posthog.com");
  });
  it("falls back to EU (the region analytics.ts uses) for a proxy or nothing", () => {
    expect(posthogApiHost({ NEXT_PUBLIC_POSTHOG_HOST: "https://analytics.example.co.za" } as never)).toBe("https://eu.posthog.com");
    expect(posthogApiHost({} as never)).toBe("https://eu.posthog.com");
  });
  it("lets POSTHOG_API_HOST override both", () => {
    expect(posthogApiHost({ POSTHOG_API_HOST: "https://us.posthog.com/", NEXT_PUBLIC_POSTHOG_HOST: "https://eu.i.posthog.com" } as never)).toBe("https://us.posthog.com");
  });
});
