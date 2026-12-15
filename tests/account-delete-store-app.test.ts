import { beforeEach, describe, expect, it, vi } from "vitest";

// after() needs a request scope; the analytics clean-up it schedules has its own tests.
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  after: vi.fn(),
}));
import fs from "node:fs";
import path from "node:path";

/**
 * Google Play requires that an account created in the app can be deleted from
 * inside the app. The Android shell tags its user agent `K53MentorApp/<n>`, and
 * the routes that open Paystack refuse that tag (refuseInStoreApp). Deletion
 * must never join them: cancelling or refunding a plan server-side as part of
 * erasure is not a purchase, and erasure is a POPIA right.
 */

const APP_UA =
  "Mozilla/5.0 (Linux; Android 14; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36 K53MentorApp/2 (android)";

const env = vi.hoisted(() => ({ supabase: true }));

vi.mock("@/lib/ai/rate-limit", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/ai/rate-limit")>();
  return {
    ...actual,
    clientIp: () => "203.0.113.7",
    limitCheckout: async () => ({ success: true, retryAfter: 0 }),
    limitUserDaily: async () => ({ success: true, retryAfter: 0 }),
  };
});

vi.mock("@/lib/env", () => ({
  get isSupabaseConfigured() {
    return env.supabase;
  },
  isPaystackConfigured: true,
  supabaseConfig: { url: "https://stub.supabase.co", anonKey: "anon" },
}));

// An OAuth-only account with a paid plan, so both the code path and billing run.
const USER = { id: "learner-1", email: "learner@example.com", identities: [{ provider: "google" }] };

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: USER } }) },
    from: () => ({
      select: () => ({
        eq: () => ({ maybeSingle: async () => ({ data: { provider_customer_id: "CUS_1", tier: "premium" } }) }),
      }),
    }),
  }),
}));

const deleteUser = vi.fn();
function chain() {
  const builder: Record<string, unknown> = {};
  for (const m of ["select", "eq", "neq", "in", "is", "limit", "delete", "update", "insert", "upsert"]) builder[m] = () => builder;
  builder.maybeSingle = async () => ({ data: null, error: null });
  builder.then = (resolve: (v: unknown) => unknown) => Promise.resolve({ data: [], error: null }).then(resolve);
  return builder;
}
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: () => chain(),
    auth: { admin: { deleteUser: (...a: unknown[]) => deleteUser(...a) } },
    rpc: async () => ({ data: true, error: null }),
  }),
}));

const disableActiveSubscriptions = vi.fn();
vi.mock("@/lib/billing/subscription-cancel", () => ({
  disableActiveSubscriptions: (...a: unknown[]) => disableActiveSubscriptions(...a),
  refundEligible: () => false,
}));
vi.mock("@/lib/paystack/client", () => ({ refundTransaction: vi.fn() }));
vi.mock("@/lib/account/deletion-code", () => ({
  verifyDeletionCode: async () => true,
  generateDeletionCode: () => "123456",
  storeDeletionCode: async () => true,
}));
vi.mock("@/lib/notify/email", () => ({ isEmailConfigured: true, sendEmail: vi.fn(async () => ({ ok: true })) }));
vi.mock("@/lib/leads/plan-lead-store", () => ({ forgetPlanLead: vi.fn(async () => {}) }));
const forgetAnalyticsPerson = vi.fn(async () => true);
vi.mock("@/lib/analytics-server", () => ({ forgetAnalyticsPerson: (...a: unknown[]) => forgetAnalyticsPerson(...(a as [])) }));

function post(url: string, body: unknown) {
  return new Request(`https://k53mentorai.co.za${url}`, {
    method: "POST",
    headers: { "content-type": "application/json", "user-agent": APP_UA },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  env.supabase = true;
  deleteUser.mockResolvedValue({ error: null });
  disableActiveSubscriptions.mockResolvedValue(1);
});

describe("account deletion from inside the store app", () => {
  it("deletes the account, cancelling billing first, for the app's user agent", async () => {
    const { POST } = await import("@/app/api/account/delete/route");
    const res = await POST(post("/api/account/delete", { code: "123456" }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(disableActiveSubscriptions).toHaveBeenCalledWith("CUS_1", "everything");
    expect(deleteUser).toHaveBeenCalledWith("learner-1");
  });

  it("deletes the PostHog person only after the response, and only once the user is gone", async () => {
    const { after } = await import("next/server");
    const { POST } = await import("@/app/api/account/delete/route");
    await POST(post("/api/account/delete", { code: "123456" }));
    expect(forgetAnalyticsPerson).not.toHaveBeenCalled();
    expect(after).toHaveBeenCalledTimes(1);
    await (vi.mocked(after).mock.calls[0][0] as () => Promise<unknown>)();
    expect(forgetAnalyticsPerson).toHaveBeenCalledWith("learner-1");

    vi.mocked(after).mockClear();
    deleteUser.mockResolvedValueOnce({ error: { message: "boom" } });
    expect((await POST(post("/api/account/delete", { code: "123456" }))).status).toBe(500);
    expect(after).not.toHaveBeenCalled();
  });

  it("sends the confirmation code to a Google-sign-in account in the app", async () => {
    const { POST } = await import("@/app/api/account/delete/send-code/route");
    const res = await POST(post("/api/account/delete/send-code", {}));
    expect(res.status).toBe(200);
  });

  it("answers demo mode (no accounts) with ok, so the app clears the device", async () => {
    env.supabase = false;
    const { POST } = await import("@/app/api/account/delete/route");
    const res = await POST(post("/api/account/delete", {}));
    expect(await res.json()).toEqual({ ok: true, demo: true });
    expect(deleteUser).not.toHaveBeenCalled();
  });

  it("never refuses the store app: neither route uses refuseInStoreApp", () => {
    const root = path.resolve(__dirname, "..");
    for (const file of ["src/app/api/account/delete/route.ts", "src/app/api/account/delete/send-code/route.ts"]) {
      const src = fs.readFileSync(path.join(root, file), "utf8");
      expect(src, file).not.toMatch(/refuseInStoreApp|parseNativeShell|K53MentorApp/);
    }
  });
});

describe("the in-app delete dialog", () => {
  const account = fs.readFileSync(
    path.resolve(__dirname, "..", "src/app/(app)/account/page.tsx"),
    "utf8",
  );
  const dialog = account.slice(account.indexOf("{showDelete && ("), account.indexOf("Keep my account"));

  it("quotes no price and links nowhere to buy", () => {
    expect(dialog.length).toBeGreaterThan(500);
    expect(dialog).not.toMatch(/\bR\s?\d/);
    expect(dialog).not.toMatch(/\/pricing|[?&](plan|buy)=|\/account\/billing/);
    expect(dialog).not.toMatch(/web-only/);
  });

  it("tells a demo-mode user it only clears this device, and links the deletion page", () => {
    expect(dialog).toMatch(/isSupabaseConfigured \?/);
    expect(dialog).toMatch(/without an account[\s\S]*clears everything saved on this device/);
    expect(dialog).toContain('href="/delete-account"');
  });
});
