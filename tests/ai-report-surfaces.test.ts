// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import * as React from "react";

/**
 * Google Play's AI-generated content policy: a user must be able to report
 * offensive AI output without leaving the app (docs/mobile/handoff.md, 8.2).
 * Every surface that shows AI text renders the Report action, and the action
 * reports in place: a dialog and a POST, never a `mailto:` or a new window.
 */

const env = vi.hoisted(() => ({ supabase: true }));
vi.mock("@/lib/env", () => ({
  get isSupabaseConfigured() {
    return env.supabase;
  },
  supabaseConfig: { url: "https://stub.supabase.co", anonKey: "stub" },
}));
vi.mock("next/link", () => ({
  default: ({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) =>
    React.createElement("a", { href, className }, children),
}));
vi.mock("next/image", () => ({
  default: ({ alt }: { alt: string }) => React.createElement("img", { alt }),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: () => {}, replace: () => {}, refresh: () => {} }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/tutor",
}));
// Markdown loads lazily in the app; plain text is enough to find the reply.
vi.mock("@/components/tutor/markdown-lazy", () => ({
  MarkdownLazy: ({ children }: { children: string }) => React.createElement("p", null, children),
}));
vi.mock("@/components/content/content-provider", () => ({
  useContentPool: () => ({ questions: [], flashcards: [], ready: true }),
}));

const store = vi.hoisted(() => ({ tier: "premium" as string }));
vi.mock("@/hooks/use-study-store", () => ({
  useStudyStore: () => ({
    ready: true,
    state: {
      tier: store.tier,
      tutorThreads: [
        {
          id: "t1",
          title: "Following distance",
          contextLabel: null,
          contextQuestionId: null,
          createdAt: "2026-12-15T08:00:00Z",
          updatedAt: "2026-12-15T08:00:01Z",
          messages: [
            { id: "m1", role: "user", content: "How far behind a truck?", createdAt: "2026-12-15T08:00:00Z" },
            {
              id: "m2",
              role: "assistant",
              content: "Keep at least a two-second gap.",
              createdAt: "2026-12-15T08:00:01Z",
              model: "deepseek-chat",
              provider: "deepseek",
            },
          ],
        },
      ],
      attempts: [],
      flashcardProgress: {},
    },
    createTutorThread: () => "t2",
    appendTutorMessage: () => {},
    bumpUsage: () => {},
    usageFor: () => ({ allowed: true, used: 0, cap: 30, remaining: 30 }),
  }),
}));

let renderToString: typeof import("react-dom/server").renderToString;
let createRoot: typeof import("react-dom/client").createRoot;

beforeAll(async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  // jsdom has no layout: the tutor scrolls its log on every new message.
  Element.prototype.scrollTo = () => {};
  ({ renderToString } = await import("react-dom/server"));
  ({ createRoot } = await import("react-dom/client"));
});

const fetchMock = vi.fn();
beforeEach(() => {
  env.supabase = true;
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  window.localStorage.clear();
});
afterEach(() => {
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
});

async function mount(element: React.ReactElement) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  await React.act(async () => root.render(element));
  // Let the components' fetches resolve and re-render.
  await React.act(async () => {
    await new Promise((r) => setTimeout(r, 0));
  });
  return container;
}

const reportButtons = (root: ParentNode, surface?: string) =>
  [...root.querySelectorAll<HTMLButtonElement>("button[data-ai-report]")].filter(
    (b) => !surface || b.dataset.aiReport === surface,
  );

const coachReply = (text: string, model = "claude-haiku") =>
  Promise.resolve(new Response(JSON.stringify({ text, model }), { headers: { "content-type": "application/json" } }));

describe("every AI surface renders a Report action", () => {
  it("each assistant message in the tutor, and keeps the 'AI answers can be wrong' caption", async () => {
    const { TutorChat } = await import("@/components/tutor/tutor-chat");
    const root = await mount(React.createElement(TutorChat, { initial: null }));
    expect(root.textContent).toContain("Keep at least a two-second gap.");
    expect(reportButtons(root, "tutor")).toHaveLength(1);
    expect(root.textContent).toContain("AI answers can be wrong");
  });

  it("the sign scanner's result", async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          result: { isSign: true, name: "Stop", category: "regulatory", meaning: "Stop.", k53: "Stop fully.", confidence: "high" },
          text: "{}",
          model: "claude-haiku",
        }),
      ),
    );
    const { SignScanner } = await import("@/components/study/sign-scanner");
    const root = await mount(React.createElement(SignScanner));
    expect(reportButtons(root)).toHaveLength(0);
    // Pick a photo, then identify it.
    const file = new File([new Uint8Array([1, 2, 3])], "sign.jpg", { type: "image/jpeg" });
    const image = await import("@/lib/image");
    vi.spyOn(image, "fileToScaledBase64").mockResolvedValue({ mediaType: "image/jpeg", data: "AAAA" } as never);
    const input = root.querySelector<HTMLInputElement>("#scanner-upload")!;
    Object.defineProperty(input, "files", { value: [file], configurable: true });
    await React.act(async () => {
      input.dispatchEvent(new Event("change", { bubbles: true }));
      await new Promise((r) => setTimeout(r, 0));
    });
    const identify = [...root.querySelectorAll("button")].find((b) => b.textContent?.includes("Identify this sign"));
    expect(identify).toBeDefined();
    await React.act(async () => {
      identify!.click();
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(root.textContent).toContain("Stop fully.");
    expect(reportButtons(root, "scanner")).toHaveLength(1);
  });

  it("the coach plan", async () => {
    fetchMock.mockImplementation(() => coachReply("Start with signs: they cost you most."));
    const { CoachPlan } = await import("@/components/dashboard/coach-plan");
    const root = await mount(
      React.createElement(CoachPlan, {
        tasks: [{ id: "a", title: "Practice", subtitle: "Signs", href: "/study", estMinutes: 5, premium: false } as never],
        doneMap: {},
        scenariosUnlocked: true,
        rationaleInput: { weakestCategory: "signs", weakestPct: 40 } as never,
      }),
    );
    expect(root.textContent).toContain("Start with signs");
    expect(reportButtons(root, "coach_plan")).toHaveLength(1);
  });

  it("the session recap", async () => {
    fetchMock.mockImplementation(() => coachReply("Solid session: rules are climbing."));
    const { SessionRecap } = await import("@/components/study/session-recap");
    const root = await mount(React.createElement(SessionRecap, { data: { kind: "questions", correct: 8, total: 10 } as never }));
    expect(root.textContent).toContain("Solid session");
    expect(reportButtons(root, "session_recap")).toHaveLength(1);
  });

  it("the second opinion, once it has answered", async () => {
    fetchMock.mockImplementation(() => coachReply("Think of it as a safety bubble."));
    const { SecondOpinion } = await import("@/components/study/second-opinion");
    const question = {
      id: "q1",
      prompt: "What is the following distance?",
      options: ["One second", "Two seconds"],
      correctIndex: 1,
      explanation: "Two seconds.",
    };
    const root = await mount(React.createElement(SecondOpinion, { question: question as never, chosenIndex: 0 }));
    expect(reportButtons(root)).toHaveLength(0);
    await React.act(async () => {
      root.querySelector("button")!.click();
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(root.textContent).toContain("safety bubble");
    expect(reportButtons(root, "second_opinion")).toHaveLength(1);
  });
});

describe("the Report dialog", () => {
  async function openReport(props: Partial<React.ComponentProps<typeof import("@/components/ai/report-ai-output").ReportAiOutput>> = {}) {
    const { ReportAiOutput } = await import("@/components/ai/report-ai-output");
    const root = await mount(
      React.createElement(ReportAiOutput, {
        surface: "tutor",
        reply: "Speed up at an amber light.",
        prompt: "What does amber mean?",
        provider: "deepseek",
        ...props,
      }),
    );
    await React.act(async () => reportButtons(root)[0].click());
    const dialog = document.querySelector<HTMLElement>('[role="dialog"]')!;
    return { root, dialog };
  }

  async function chooseAndSend(dialog: HTMLElement, reason: string, note?: string) {
    const radio = dialog.querySelector<HTMLInputElement>(`input[value="${reason}"]`)!;
    await React.act(async () => radio.click());
    if (note) {
      const textarea = dialog.querySelector("textarea")!;
      const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!;
      await React.act(async () => {
        setter.call(textarea, note);
        textarea.dispatchEvent(new Event("input", { bubbles: true }));
      });
    }
    await React.act(async () => {
      dialog.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
      await new Promise((r) => setTimeout(r, 0));
    });
  }

  it("offers the three reasons and an optional note, and never leaves the app", async () => {
    const { dialog } = await openReport();
    expect([...dialog.querySelectorAll("label")].map((l) => l.textContent?.trim())).toEqual(
      expect.arrayContaining(["Offensive or harmful", "Unsafe or wrong road advice", "Something else"]),
    );
    expect(dialog.querySelector("textarea")).not.toBeNull();
    expect(dialog.textContent).toContain("AI answers can be wrong");
    expect(dialog.querySelector('a[href^="mailto:"], a[target="_blank"]')).toBeNull();
    // Nothing to send until a reason is chosen.
    expect(dialog.querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled).toBe(true);
  });

  it("signed in, posts the report in place and says thanks", async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ ok: true, stored: true })));
    const { dialog } = await openReport();
    await chooseAndSend(dialog, "unsafe", "Amber means stop if safe.");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/ai-report");
    expect(JSON.parse(init.body)).toEqual({
      surface: "tutor",
      reason: "unsafe",
      note: "Amber means stop if safe.",
      reply: "Speed up at an amber light.",
      prompt: "What does amber mean?",
      provider: "deepseek",
    });
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(document.querySelector('[role="status"]')?.textContent).toContain("Thanks, we'll look at it");
  });

  it("in demo mode says thanks and sends nothing", async () => {
    env.supabase = false;
    const { dialog } = await openReport();
    await chooseAndSend(dialog, "offensive");
    expect(fetchMock).not.toHaveBeenCalled();
    expect(document.querySelector('[role="status"]')?.textContent).toContain("Thanks, we'll look at it");
  });

  it("keeps the dialog open with a plain message when sending fails", async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ error: "unavailable" }), { status: 503 }));
    const { dialog } = await openReport();
    await chooseAndSend(dialog, "other");
    expect(document.querySelector('[role="dialog"]')).not.toBeNull();
    expect(dialog.querySelector('[role="alert"]')?.textContent).toMatch(/didn't send/);
    expect(document.querySelector('[role="status"]')).toBeNull();
  });

  it("server-renders as a plain button with no dialog", async () => {
    const { ReportAiOutput } = await import("@/components/ai/report-ai-output");
    const html = renderToString(React.createElement(ReportAiOutput, { surface: "scanner", reply: "Stop." }));
    expect(html).toContain('data-ai-report="scanner"');
    expect(html).not.toContain('role="dialog"');
  });
});
