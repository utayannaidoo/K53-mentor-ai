import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * POST /api/ai-report: a learner's report of an AI reply (docs/mobile/handoff.md
 * 8.2, Play's AI-generated content policy).
 *
 * What this pins: it needs an account; it is rate limited per IP before any
 * work and per account before any write; the body is capped on the bytes
 * received and the stored text near 4 KB; demo mode accepts and drops; the row
 * is written with the session's own user id, whatever the body says; and a
 * failing email never fails a report that was stored.
 */

const env = vi.hoisted(() => ({ supabase: true }));
vi.mock("@/lib/env", () => ({
  get isSupabaseConfigured() {
    return env.supabase;
  },
}));

const limitAiReport = vi.fn();
const limitUserDaily = vi.fn();
vi.mock("@/lib/ai/rate-limit", () => ({
  AI_REPORT_DAILY_USER_LIMIT: 20,
  clientIp: () => "203.0.113.7",
  limitAiReport: (...a: unknown[]) => limitAiReport(...a),
  limitUserDaily: (...a: unknown[]) => limitUserDaily(...a),
}));

const getUser = vi.fn();
const insert = vi.fn();
const from = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: () => getUser() },
    from: (table: string) => {
      from(table);
      return { insert: (row: unknown) => insert(row) };
    },
  }),
}));

const email = vi.hoisted(() => ({ configured: true }));
const sendEmail = vi.fn();
vi.mock("@/lib/notify/email", () => ({
  get isEmailConfigured() {
    return email.configured;
  },
  sendEmail: (...a: unknown[]) => sendEmail(...a),
}));

let POST: (req: Request) => Promise<Response>;
let report: typeof import("@/lib/ai/report");
beforeAll(async () => {
  ({ POST } = await import("@/app/api/ai-report/route"));
  report = await import("@/lib/ai/report");
});

const USER = "11111111-1111-1111-1111-111111111111";
const REPORT = {
  surface: "tutor",
  reason: "unsafe",
  note: "Amber means stop if it is safe to.",
  reply: "Speed up when the light turns amber.",
  prompt: "What do I do at an amber light?",
  provider: "deepseek",
};

let restore: () => void;
beforeEach(() => {
  vi.clearAllMocks();
  env.supabase = true;
  email.configured = true;
  limitAiReport.mockResolvedValue({ success: true, retryAfter: 0 });
  limitUserDaily.mockResolvedValue({ success: true, retryAfter: 0 });
  getUser.mockResolvedValue({ data: { user: { id: USER, email: "thandi@example.co.za" } } });
  insert.mockResolvedValue({ error: null });
  sendEmail.mockResolvedValue(true);
  const original = console.error;
  console.error = () => {};
  restore = () => {
    console.error = original;
  };
});
afterEach(() => restore());

function post(body: unknown, headers: Record<string, string> = {}) {
  return POST(
    new Request("https://k53mentorai.co.za/api/ai-report", {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

describe("POST /api/ai-report", () => {
  it("stores the report with the session's user id, then emails support", async () => {
    const res = await post({ ...REPORT, user_id: "22222222-2222-2222-2222-222222222222" });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, stored: true });
    expect(from).toHaveBeenCalledWith("ai_content_reports");
    expect(insert).toHaveBeenCalledWith({
      user_id: USER,
      surface: "tutor",
      reason: "unsafe",
      provider: "deepseek",
      note: REPORT.note,
      reply: REPORT.reply,
      prompt: REPORT.prompt,
    });
    expect(sendEmail).toHaveBeenCalledTimes(1);
    const mail = sendEmail.mock.calls[0][0];
    expect(mail.to).toBe("support@k53mentorai.co.za");
    expect(mail.text).toContain(REPORT.reply);
    expect(mail.text).toContain(USER);
    // The learner's email address is not copied into the report mail.
    expect(mail.text).not.toContain("thandi@example.co.za");
  });

  it("stores the optional fields as null when they are left out", async () => {
    const res = await post({ surface: "scanner", reason: "offensive", reply: "Stop sign." });
    expect(res.status).toBe(200);
    expect(insert).toHaveBeenCalledWith({
      user_id: USER,
      surface: "scanner",
      reason: "offensive",
      provider: null,
      note: null,
      reply: "Stop sign.",
      prompt: null,
    });
  });

  it("needs an account: a signed-out request is refused and nothing is stored", async () => {
    getUser.mockResolvedValue({ data: { user: null } });
    const res = await post(REPORT);
    expect(res.status).toBe(401);
    expect(insert).not.toHaveBeenCalled();
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("is limited per IP before any other work", async () => {
    limitAiReport.mockResolvedValue({ success: false, retryAfter: 120 });
    const res = await post(REPORT);
    expect(res.status).toBe(429);
    expect(res.headers.get("retry-after")).toBe("120");
    expect(limitAiReport).toHaveBeenCalledWith("203.0.113.7");
    expect(getUser).not.toHaveBeenCalled();
    expect(insert).not.toHaveBeenCalled();
  });

  it("is limited per account before anything is written", async () => {
    limitUserDaily.mockResolvedValue({ success: false, retryAfter: 3600 });
    const res = await post(REPORT);
    expect(res.status).toBe(429);
    expect(limitUserDaily).toHaveBeenCalledWith("ai_report", USER, 20);
    expect(insert).not.toHaveBeenCalled();
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("refuses a body over the cap, declared or streamed", async () => {
    const huge = { ...REPORT, reply: "x".repeat(report.AI_REPORT_BODY_MAX_BYTES) };
    expect((await post(huge)).status).toBe(413);
    // Declared too large: refused on the header alone.
    expect((await post(REPORT, { "content-length": String(report.AI_REPORT_BODY_MAX_BYTES + 1) })).status).toBe(413);
    expect(insert).not.toHaveBeenCalled();
  });

  it("cuts the stored text to about 4 KB instead of refusing a long reply", async () => {
    const res = await post({
      ...REPORT,
      reply: "r".repeat(9000),
      prompt: "p".repeat(5000),
      note: "n".repeat(2000),
      provider: "v".repeat(200),
    });
    expect(res.status).toBe(200);
    const row = insert.mock.calls[0][0];
    expect(row.reply).toHaveLength(report.AI_REPORT_REPLY_MAX);
    expect(row.prompt).toHaveLength(report.AI_REPORT_PROMPT_MAX);
    expect(row.note).toHaveLength(report.AI_REPORT_NOTE_MAX);
    expect(row.provider).toHaveLength(report.AI_REPORT_PROVIDER_MAX);
    const stored = row.reply.length + row.prompt.length + row.note.length + row.provider.length;
    expect(stored).toBeLessThanOrEqual(4600);
  });

  it("refuses an unknown surface or reason, an empty reply, and bad JSON", async () => {
    for (const body of [
      { ...REPORT, surface: "landing" },
      { ...REPORT, reason: "spam" },
      { ...REPORT, reply: "   " },
      "{not json",
    ]) {
      expect((await post(body)).status, JSON.stringify(body)).toBe(400);
    }
    expect(insert).not.toHaveBeenCalled();
  });

  it("in demo mode accepts the report and stores nothing", async () => {
    env.supabase = false;
    const res = await post(REPORT);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, stored: false });
    expect(getUser).not.toHaveBeenCalled();
    expect(insert).not.toHaveBeenCalled();
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("still succeeds when the email to support fails or throws", async () => {
    sendEmail.mockResolvedValueOnce(false);
    expect((await post(REPORT)).status).toBe(200);
    sendEmail.mockRejectedValueOnce(new Error("resend down"));
    expect((await post(REPORT)).status).toBe(200);
    expect(insert).toHaveBeenCalledTimes(2);
  });

  it("stores the report when email isn't configured at all", async () => {
    email.configured = false;
    expect((await post(REPORT)).status).toBe(200);
    expect(insert).toHaveBeenCalledTimes(1);
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("says so when the row can't be written, and sends no email for it", async () => {
    insert.mockResolvedValue({ error: { message: 'relation "ai_content_reports" does not exist' } });
    const res = await post(REPORT);
    expect(res.status).toBe(503);
    expect(sendEmail).not.toHaveBeenCalled();
  });
});
