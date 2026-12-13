import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * A password reset email that uses token_hash (so it works from any browser,
 * and opens in the store app through the /auth/callback App Link) is verified
 * by /auth/callback with verifyOtp type `recovery`. It must always land on the
 * set-a-new-password form: the session it creates is what that form's
 * updateUser() needs, and a template with a dropped or wrong `next` must not
 * leave someone signed in without the password they came to change.
 */

const verifyOtp = vi.fn();
const exchangeCodeForSession = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { verifyOtp, exchangeCodeForSession } }),
}));
vi.mock("@/lib/notify/welcome", () => ({ sendWelcomeOnce: vi.fn() }));
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  after: vi.fn(),
}));

const { GET } = await import("@/app/auth/callback/route");

const ORIGIN = "https://k53mentorai.co.za";
const call = (query: string) => GET(new Request(`${ORIGIN}/auth/callback?${query}`));
const user = { id: "u1", created_at: new Date().toISOString() };

beforeEach(() => {
  vi.clearAllMocks();
  verifyOtp.mockResolvedValue({ data: { user, session: {} }, error: null });
});

describe("/auth/callback with a recovery token_hash", () => {
  it("verifies server-side and lands on the new-password form", async () => {
    const res = await call("token_hash=abc&type=recovery&next=%2Freset-password%2Fupdate");
    expect(verifyOtp).toHaveBeenCalledWith({ type: "recovery", token_hash: "abc" });
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe(`${ORIGIN}/reset-password/update`);
  });

  it("goes to the form even when next is missing or points elsewhere", async () => {
    for (const q of ["token_hash=abc&type=recovery", "token_hash=abc&type=recovery&next=%2Fdashboard"]) {
      const res = await call(q);
      expect(res.headers.get("location"), q).toBe(`${ORIGIN}/reset-password/update`);
    }
  });

  it("sends an expired recovery link to /login with a reason", async () => {
    verifyOtp.mockResolvedValue({ data: {}, error: { message: "Token has expired or is invalid" } });
    const res = await call("token_hash=old&type=recovery&next=%2Freset-password%2Fupdate");
    expect(res.headers.get("location")).toBe(`${ORIGIN}/login?error=expired`);
  });

  it("leaves the other link types following their own next", async () => {
    const res = await call("token_hash=abc&type=email&next=%2Fcontinue");
    expect(res.headers.get("location")).toBe(`${ORIGIN}/continue`);
  });
});
