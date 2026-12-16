import { afterEach, describe, expect, it, vi } from "vitest";

/**
 * What the PostHog client is allowed to collect.
 *
 * /privacy says PostHog receives only events we name, with automatic capture
 * of clicks and keystrokes turned off, and the Play Data safety answers
 * (docs/mobile/store-listing.md) declare no screen recording. Both are
 * promises about the init options, not about the PostHog project: session
 * replay was switched on in the project and recording visitors until
 * 2026-12-16, because nothing in the code turned it off. These options keep
 * the promises true whatever the project settings say.
 */

const init = vi.fn();

vi.mock("posthog-js", () => ({
  default: {
    init,
    capture: vi.fn(),
    captureException: vi.fn(),
    identify: vi.fn(),
    setPersonProperties: vi.fn(),
  },
}));

const ORIGINAL_KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY;

afterEach(() => {
  delete (globalThis as { window?: unknown }).window;
  if (ORIGINAL_KEY === undefined) delete process.env.NEXT_PUBLIC_POSTHOG_KEY;
  else process.env.NEXT_PUBLIC_POSTHOG_KEY = ORIGINAL_KEY;
});

describe("PostHog init options", () => {
  it("never records sessions and never autocaptures", async () => {
    vi.resetModules();
    process.env.NEXT_PUBLIC_POSTHOG_KEY = "phc_test";
    (globalThis as { window?: unknown }).window = {
      location: { search: "", origin: "https://k53mentorai.co.za" },
      localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    };
    const { initAnalytics } = await import("@/lib/analytics");

    initAnalytics();
    await vi.waitFor(() => expect(init).toHaveBeenCalledTimes(1));

    const options = init.mock.calls[0][1];
    expect(options.disable_session_recording).toBe(true);
    expect(options.autocapture).toBe(false);
  });
});
