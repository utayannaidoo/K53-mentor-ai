import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The daily reminder job, run against a fake database. `daysAway` and
 * `pickNudge` are tested on their own in nudge-cap.test.ts; this pins that the
 * job hands them the learner's last study day, not just their last visit.
 */

const sendEmail = vi.fn(async (_message: { to: string; subject: string }) => true);
vi.mock("@/lib/cron/auth", () => ({ isAuthorizedCron: () => true }));
vi.mock("@/lib/notify/email", () => ({
  isEmailConfigured: true,
  sendEmail: (message: { to: string; subject: string }) => sendEmail(message),
}));

let tables: Record<string, unknown[]> = {};
const inserted: { table: string; row: Record<string, unknown> }[] = [];

/** Every filter returns the same query; awaiting it yields the table's rows. */
function query(table: string) {
  const result = { data: tables[table] ?? [], error: null };
  const proxy: unknown = new Proxy(
    {},
    {
      get(_target, prop) {
        if (prop === "then") return (resolve: (r: typeof result) => void) => resolve(result);
        if (prop === "insert")
          return async (row: Record<string, unknown>) => {
            inserted.push({ table, row });
            return { error: null };
          };
        return () => proxy;
      },
    },
  );
  return proxy;
}
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({ from: query }) }));

import { GET } from "@/app/api/cron/notifications/route";

const NOW = new Date("2026-12-20T16:28:00Z");
const run = () => GET(new Request("https://k53.test/api/cron/notifications"));

function learner(lastStudy: string | null, lastActive: string) {
  tables = {
    profiles: [
      {
        id: "u1",
        email: "learner@gmail.com",
        full_name: "Thando M",
        last_active_at: lastActive,
        email_notifications: true,
        test_date: null,
      },
    ],
    streaks: lastStudy
      ? [
          {
            user_id: "u1",
            current: 1,
            longest: 1,
            last_study_date: lastStudy,
            due_cards: 1,
            next_due_at: "2026-12-14T08:00:00Z",
          },
        ]
      : [],
  };
}

describe("the daily reminder job", () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: NOW });
    sendEmail.mockClear();
    inserted.length = 0;
    return () => vi.useRealTimers();
  });

  it("checks in on someone who stopped studying, though the app was open today", async () => {
    learner("2026-12-16", "2026-12-20T12:39:00Z");
    const body = await (await run()).json();
    expect(body.sent).toMatchObject({ dormant_3d: 1, due_review: 0 });
    expect(sendEmail.mock.calls[0][0].subject).toBe("Your K53 plan is holding your place");
    expect(inserted).toEqual([
      { table: "notifications", row: expect.objectContaining({ user_id: "u1", type: "dormant_3d" }) },
    ]);
  });

  it("still sends the flashcard reminder to someone who studied two days ago", async () => {
    learner("2026-12-18", "2026-12-18T12:00:00Z");
    const body = await (await run()).json();
    expect(body.sent).toMatchObject({ due_review: 1, dormant_3d: 0 });
    expect(sendEmail.mock.calls[0][0].subject).toBe("1 flashcard is ready for review");
  });

  it("goes by the last visit for someone who has never studied", async () => {
    learner(null, "2026-12-12T12:00:00Z");
    expect((await (await run()).json()).sent).toMatchObject({ dormant_7d: 1 });
    learner(null, "2026-12-20T12:00:00Z");
    sendEmail.mockClear();
    await run();
    expect(sendEmail).not.toHaveBeenCalled();
  });
});
