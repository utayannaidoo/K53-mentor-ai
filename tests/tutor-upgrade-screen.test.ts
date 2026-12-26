// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import * as React from "react";
import fs from "node:fs";
import path from "node:path";
import { PLANS } from "@/lib/billing/plans";
import type { SubscriptionTier } from "@/types";

/**
 * The upgrade a free learner meets on the tutor tab, and the tour around it.
 *
 * The button used to open underneath the bottom nav on a common phone, and the
 * first-run tour walked new learners onto the page, laid its panel over the
 * card, and described prompts, a message box and a free allowance that no
 * longer existed.
 */

const tracked: { event: string; props?: Record<string, unknown> }[] = [];
vi.mock("@/lib/analytics", () => ({
  track: (event: string, props?: Record<string, unknown>) => tracked.push({ event, props }),
}));

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("next/link", () => ({
  default: React.forwardRef<HTMLAnchorElement, React.AnchorHTMLAttributes<HTMLAnchorElement>>(
    function Link({ onClick, ...props }, ref) {
      return React.createElement("a", {
        ...props,
        ref,
        onClick: (e: React.MouseEvent<HTMLAnchorElement>) => {
          e.preventDefault();
          onClick?.(e);
        },
      });
    },
  ),
}));

let tier: SubscriptionTier = "free";
let threads: unknown[] = [];
let tutorAllowed = false;
const createTutorThread = vi.fn(() => "new");
vi.mock("@/hooks/use-study-store", async () => {
  const { defaultUserState } = await import("@/lib/store/local-store");
  const { dailyCap } = await import("@/lib/billing/plans");
  return {
    useStudyStore: () => ({
      ready: true,
      state: { ...defaultUserState(), tier, tutorThreads: threads },
      createTutorThread,
      appendTutorMessage: vi.fn(),
      bumpUsage: vi.fn(),
      usageFor: () => ({
        allowed: tutorAllowed,
        used: tutorAllowed ? 0 : dailyCap(tier, "tutorPerDay"),
        cap: dailyCap(tier, "tutorPerDay"),
      }),
      completeFirstRunTour: vi.fn(),
    }),
  };
});
vi.mock("@/components/content/content-provider", () => ({
  useContentPool: () => ({ questions: [], flashcards: [] }),
}));

let createRoot: typeof import("react-dom/client").createRoot;
let Paywall: typeof import("@/components/app/paywall").Paywall;
let TutorChat: typeof import("@/components/tutor/tutor-chat").TutorChat;
let StudyNavigator: typeof import("@/components/onboarding/study-navigator").StudyNavigator;
let TutorNavigator: typeof import("@/components/onboarding/tutor-navigator").TutorNavigator;
let TutorPageNavigator: typeof import("@/components/onboarding/route-navigator").TutorPageNavigator;

beforeAll(async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  window.matchMedia ??= ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
  Element.prototype.scrollTo ??= () => {};
  Element.prototype.scrollIntoView ??= () => {};
  ({ createRoot } = await import("react-dom/client"));
  ({ Paywall } = await import("@/components/app/paywall"));
  ({ TutorChat } = await import("@/components/tutor/tutor-chat"));
  ({ StudyNavigator } = await import("@/components/onboarding/study-navigator"));
  ({ TutorNavigator } = await import("@/components/onboarding/tutor-navigator"));
  ({ TutorPageNavigator } = await import("@/components/onboarding/route-navigator"));
});

let unmount: (() => Promise<void>) | null = null;
async function render(element: React.ReactElement): Promise<HTMLElement> {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  await React.act(async () => root.render(element));
  unmount = async () => React.act(async () => root.unmount());
  return host;
}
const click = (el: Element | undefined) =>
  React.act(async () => {
    el!.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
  });
const byText = (root: Element, selector: string, text: RegExp) =>
  [...root.querySelectorAll(selector)].find((el) => text.test(el.textContent ?? ""));

beforeEach(() => {
  tier = "free";
  threads = [];
  tutorAllowed = false;
  tracked.length = 0;
  push.mockClear();
  createTutorThread.mockClear();
  window.history.replaceState(null, "", "/");
});
afterEach(async () => {
  await unmount?.();
  unmount = null;
  document.body.innerHTML = "";
  vi.useRealTimers();
});

const card = () =>
  React.createElement(Paywall, {
    feature: "tutor",
    plan: "premium",
    title: "The AI tutor is a Premium feature",
    description: "Ask Navi anything.",
  });

describe("upgrade card", () => {
  it("puts the button and the price above the benefits, so they aren't the part below the fold", async () => {
    const root = await render(card());
    const text = root.textContent ?? "";
    const button = text.indexOf("Unlock with Premium");
    expect(button).toBeGreaterThan(-1);
    expect(button).toBeLessThan(text.indexOf("From R60/month"));
    expect(text.indexOf("From R60/month")).toBeLessThan(text.indexOf("AI road-sign scanner"));
  });

  it("records which of its two links was clicked", async () => {
    const root = await render(card());
    await click(byText(root, "a", /Unlock with Premium/));
    await click(byText(root, "a", /Compare plans/));
    expect(tracked.filter((t) => t.event === "paywall_cta_clicked").map((t) => t.props)).toEqual([
      { feature: "tutor", button: "unlock" },
      { feature: "tutor", button: "compare" },
    ]);
  });
});

describe("paywall_cta_seen", () => {
  const seen = () => tracked.filter((t) => t.event === "paywall_cta_seen").length;
  /** jsdom has no layout, so say where the button is and what is on top there. */
  function place(root: Element, box: { top: number }, onTop: () => Element | null) {
    const button = byText(root, "a", /Unlock with Premium/)!;
    button.getBoundingClientRect = () => new DOMRect(20, box.top, 300, 48);
    document.elementFromPoint = () => onTop();
    return button;
  }
  const wait = (ms: number) => React.act(async () => void vi.advanceTimersByTime(ms));

  it("counts once, after about a second in plain view", async () => {
    vi.useFakeTimers();
    const root = await render(card());
    const button = place(root, { top: 100 }, () => button);
    await wait(500);
    expect(seen()).toBe(0);
    await wait(5000);
    expect(seen()).toBe(1);
  });

  it("does not count while something covers the button, and does once it is uncovered", async () => {
    vi.useFakeTimers();
    const nav = document.body.appendChild(document.createElement("nav"));
    const root = await render(card());
    let covered = true;
    const button = place(root, { top: 100 }, () => (covered ? nav : button));
    await wait(5000);
    expect(seen()).toBe(0);
    covered = false;
    await wait(1000);
    expect(seen()).toBe(1);
  });

  it("does not count a button below the bottom of the screen", async () => {
    vi.useFakeTimers();
    const root = await render(card());
    const button = place(root, { top: window.innerHeight + 10 }, () => button);
    await wait(5000);
    expect(seen()).toBe(0);
  });
});

describe("tutor page", () => {
  const chat = (initial: React.ComponentProps<typeof TutorChat>["initial"] = null) =>
    React.createElement(TutorChat, { initial });
  const asked = { type: "question" as const, id: "q1", label: "Rules of the road", prompt: "Why?" };

  it("on Free is the upgrade card, without a chat nobody can use", async () => {
    const root = await render(chat());
    expect(root.querySelector("h1")?.textContent).toBe("Navi");
    expect(root.textContent).toContain("Unlock with Premium");
    expect(root.querySelector('[role="log"]')).toBeNull();
    expect(root.querySelector("form")).toBeNull();
    expect(root.textContent).not.toMatch(/Try a prompt below|New conversation|past conversations/);
  });

  it("on Free does not open an empty conversation for every 'Ask the tutor' tap", async () => {
    await render(chat(asked));
    expect(createTutorThread).not.toHaveBeenCalled();
  });

  it("on Free keeps old conversations readable, below the card", async () => {
    threads = [
      { id: "empty", title: "Rules", contextLabel: "Rules", contextQuestionId: null, messages: [], createdAt: "2026-10-01T08:00:00Z", updatedAt: "2026-10-01T08:00:00Z" },
      { id: "old", title: "Yield signs", contextLabel: null, contextQuestionId: null, messages: [{ id: "m1", role: "user", content: "What does a yield sign mean?", createdAt: "2026-09-20T08:00:00Z" }], createdAt: "2026-09-20T08:00:00Z", updatedAt: "2026-09-20T08:00:00Z" },
    ];
    const root = await render(chat());
    const text = root.textContent ?? "";
    expect(root.querySelector('[role="log"]')?.textContent).toContain("What does a yield sign mean?");
    expect(text.indexOf("Unlock with Premium")).toBeLessThan(text.lastIndexOf("What does a yield sign mean?"));
  });

  it("on a paid plan still has the chat, and opens a conversation from a question", async () => {
    tier = "premium";
    tutorAllowed = true;
    const root = await render(chat(asked));
    expect(root.querySelector('[role="log"]')).not.toBeNull();
    expect(root.querySelector("form")).not.toBeNull();
    expect(root.textContent).not.toContain("Unlock with Premium");
    expect(createTutorThread).toHaveBeenCalledOnce();
  });

  it("tells a paid learner who is out of messages so, without listing what they already have", async () => {
    tier = "premium";
    const root = await render(chat());
    expect(root.textContent).toContain("You've used today's tutor messages");
    expect(root.textContent).toContain("See Premium Plus");
    expect(root.querySelector('[role="log"]')).not.toBeNull();
    expect(root.textContent).not.toContain("AI road-sign scanner");
  });
});

describe("first-run tour", () => {
  const panel = () => document.querySelector('[aria-labelledby="navi-guide-title"]');
  const nextButton = () => [...(panel()?.querySelectorAll("button") ?? [])].at(-1);

  it("is drawn above the whole app, not inside the page the bottom nav covers", async () => {
    window.history.replaceState(null, "", "/study?tour=1");
    const page = await render(React.createElement(StudyNavigator));
    expect(panel()).not.toBeNull();
    expect(page.contains(panel())).toBe(false);
    expect(panel()!.parentElement!.parentElement).toBe(document.body);
  });

  async function finishStudyTour() {
    window.history.replaceState(null, "", "/study?tour=1");
    await render(React.createElement(StudyNavigator));
    for (let i = 0; i < 10 && !push.mock.calls.length; i++) await click(nextButton());
    return push.mock.calls[0]?.[0];
  }

  it("on Free goes from Study to Progress, not onto the locked tutor", async () => {
    expect(await finishStudyTour()).toBe("/dashboard/progress?tour=1");
  });

  it("on a paid plan still goes from Study to the tutor", async () => {
    tier = "premium";
    expect(await finishStudyTour()).toBe("/tutor?tour=1");
  });

  it("never lays a panel over the upgrade card, even from an old ?tour=1 link", async () => {
    window.history.replaceState(null, "", "/tutor?tour=1");
    await render(React.createElement(TutorPageNavigator));
    expect(panel()).toBeNull();
    await unmount?.();
    tier = "premium";
    await render(React.createElement(TutorPageNavigator));
    expect(panel()?.textContent).toContain("study companion");
  });

  it("says the tutor is Premium on Free, and offers it on a paid plan", async () => {
    const readTour = async () => {
      await render(React.createElement(TutorNavigator, { onComplete: () => {} }));
      let text = "";
      for (let i = 0; i < 7; i++) {
        text += panel()?.textContent;
        await click(nextButton());
      }
      await unmount?.();
      return text;
    };
    const free = await readTour();
    expect(free).toContain("is a Premium feature");
    expect(free).not.toContain("Ask Navi anything");
    tier = "premium";
    const paid = await readTour();
    expect(paid).toContain("Ask Navi anything");
    expect(paid).not.toContain("is a Premium feature");
  });

  it("doesn't describe limits Free no longer has, or an allowance it doesn't get", () => {
    const free = PLANS.find((p) => p.id === "free")!;
    // The copy below is only wrong while these hold. If a plan changes, so
    // should the tour.
    expect(free.limits.tutorMessages).toBe(0);
    expect(free.limits.progressHistory).toBe("full");
    const dir = path.resolve(__dirname, "../src/components/onboarding");
    for (const file of fs.readdirSync(dir).filter((f) => f.endsWith("-navigator.tsx"))) {
      const src = fs.readFileSync(path.join(dir, file), "utf8");
      expect(src, file).not.toMatch(/small allowance|short recent window|[Ll]ocked history/);
    }
  });
});
