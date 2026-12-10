import { beforeEach, describe, expect, it, vi } from "vitest";
import { createRequire } from "node:module";
import path from "node:path";
import {
  STORE_APP_CHECKOUT_ERROR,
  canCheckoutWithPaystack,
  offersGoogleSignIn,
  parseNativeShell,
  servesWebAds,
} from "@/lib/native/shell";

/**
 * The Android/iOS apps are this web app in a Capacitor WebView. The shell tags
 * its user agent; the web reads the tag to keep Paystack, AdSense and Google
 * sign-in out of the app, which the stores' rules (and Google's OAuth policy)
 * require. See src/lib/native/shell.ts and docs/mobile/plan.md.
 */

const CHROME_ANDROID =
  "Mozilla/5.0 (Linux; Android 14; SM-A146P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
const SAFARI_IOS =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
// What the shell actually sends: the WebView's own UA plus the appended tag.
const APP_ANDROID = `Mozilla/5.0 (Linux; Android 14; SM-A146P; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36 K53MentorApp/1 (android)`;
const APP_IOS = `Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 K53MentorApp/1 (ios)`;

describe("parseNativeShell", () => {
  it("recognises the Android and iOS shells and their capability version", () => {
    expect(parseNativeShell(APP_ANDROID)).toEqual({ platform: "android", version: 1 });
    expect(parseNativeShell(APP_IOS)).toEqual({ platform: "ios", version: 1 });
    expect(parseNativeShell("x K53MentorApp/12 (android)")).toEqual({ platform: "android", version: 12 });
  });

  it("treats every ordinary browser, and a missing header, as the website", () => {
    for (const ua of [CHROME_ANDROID, SAFARI_IOS, "", null, undefined]) {
      expect(parseNativeShell(ua), String(ua)).toBeNull();
    }
  });

  it("ignores tags that are not exactly the shell's format", () => {
    for (const ua of [
      "K53MentorApp/1",
      "K53MentorApp/1 (windows)",
      "K53MentorApp/x (android)",
      "NotK53MentorApp/1 (android)",
      "K53MentorApp/1 (Android)",
    ]) {
      expect(parseNativeShell(ua), ua).toBeNull();
    }
  });
});

describe("what the store apps are offered", () => {
  const app = parseNativeShell(APP_ANDROID);

  it("keeps Paystack, AdSense and Google sign-in on the website only", () => {
    expect(canCheckoutWithPaystack(null)).toBe(true);
    expect(servesWebAds(null)).toBe(true);
    expect(offersGoogleSignIn(null)).toBe(true);

    for (const shell of [app, parseNativeShell(APP_IOS)]) {
      expect(canCheckoutWithPaystack(shell)).toBe(false);
      expect(servesWebAds(shell)).toBe(false);
      expect(offersGoogleSignIn(shell)).toBe(false);
    }
  });
});

describe("the shell and the web agree on the tag", () => {
  // If these drift, the web stops recognising the app and Paystack and
  // AdSense come back inside it with nothing failing.
  const config = createRequire(import.meta.url)(
    path.resolve(__dirname, "../mobile/capacitor.config.js"),
  ) as {
    appId: string;
    server: { url: string; appStartPath: string; errorPath: string };
    android: { appendUserAgent: string };
    ios: { appendUserAgent: string };
  };

  it("parses the tag each platform appends", () => {
    expect(parseNativeShell(`${CHROME_ANDROID} ${config.android.appendUserAgent}`)?.platform).toBe("android");
    expect(parseNativeShell(`${SAFARI_IOS} ${config.ios.appendUserAgent}`)?.platform).toBe("ios");
  });

  it("opens the canonical host at the PWA's start page", () => {
    expect(config.server.url).toBe("https://k53mentorai.co.za");
    expect(config.server.appStartPath).toBe("/dashboard");
    expect(config.server.errorPath).toBe("offline.html");
  });
});

// ── The Paystack routes refuse the app ──────────────────────────────────────

vi.mock("@/lib/env", () => ({
  isPaystackConfigured: true,
  isSupabaseConfigured: true,
  assertSupabaseConfiguredInProduction: () => {},
  assertLivePaystackKeyInProduction: () => {},
  supabaseConfig: { url: "https://stub.supabase.co", anonKey: "anon" },
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: { id: "u1", email: "a@b.com" } } }) },
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null }) }) }),
    }),
  }),
}));

vi.mock("@/lib/ai/rate-limit", () => ({
  clientIp: () => "203.0.113.7",
  limitCheckout: async () => ({ success: true, retryAfter: 0 }),
  limitUserDaily: async () => ({ success: true, retryAfter: 0 }),
  ACCOUNT_DAILY_LIMIT: { cancel: 5 },
}));

vi.mock("@/lib/ops/checkout-alert", () => ({ reportCheckoutFailure: () => {} }));

const initializeTransaction = vi.fn();
const manageSubscriptionLink = vi.fn();
const fetchCustomer = vi.fn();
vi.mock("@/lib/paystack/client", () => ({
  initializeTransaction: (...a: unknown[]) => initializeTransaction(...a),
  manageSubscriptionLink: (...a: unknown[]) => manageSubscriptionLink(...a),
  fetchCustomer: (...a: unknown[]) => fetchCustomer(...a),
}));

const checkout = (await import("@/app/api/checkout/route")).POST;
const updateCard = (await import("@/app/api/billing/update-card/route")).POST;
const schoolCheckout = (await import("@/app/api/schools/checkout/route")).POST;

function post(url: string, userAgent: string, body: unknown = {}) {
  return new Request(`https://k53mentorai.co.za${url}`, {
    method: "POST",
    headers: { "content-type": "application/json", "user-agent": userAgent },
    body: JSON.stringify(body),
  });
}

describe("Paystack never opens inside the store app", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.PAYSTACK_PLAN_PREMIUM_MONTHLY = "PLN_premium_monthly";
    initializeTransaction.mockResolvedValue({ authorization_url: "https://checkout.paystack.com/x" });
  });

  it.each([
    ["subscription checkout", () => checkout(post("/api/checkout", APP_ANDROID, { plan: "premium", cycle: "monthly" }))],
    ["tutor top-up", () => checkout(post("/api/checkout", APP_IOS, { plan: "tutor_topup" }))],
    ["card update", () => updateCard(post("/api/billing/update-card", APP_ANDROID))],
    ["school checkout", () => schoolCheckout(post("/api/schools/checkout", APP_ANDROID, { plan: "x" }))],
  ])("%s is refused before Paystack is called", async (_name, call) => {
    const res = await call();
    expect(res.status).toBe(403);
    expect((await res.json()).error).toBe(STORE_APP_CHECKOUT_ERROR);
    expect(initializeTransaction).not.toHaveBeenCalled();
    expect(manageSubscriptionLink).not.toHaveBeenCalled();
    expect(fetchCustomer).not.toHaveBeenCalled();
  });

  it("still opens checkout for the same request from a browser", async () => {
    const res = await checkout(post("/api/checkout", CHROME_ANDROID, { plan: "premium", cycle: "monthly" }));
    expect(res.status).toBe(200);
    expect((await res.json()).url).toBe("https://checkout.paystack.com/x");
    expect(initializeTransaction).toHaveBeenCalledOnce();
  });
});
