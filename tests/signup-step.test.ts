// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import * as React from "react";
import { describeSetup, guestSetupFromStateBlob } from "@/lib/onboarding/saved-setup";
import { STORAGE_KEY } from "@/lib/store/storage-key";

/**
 * Half of the people who finished onboarding left at /signup, nearly all of
 * them without touching the form (Dec 2026). Onboarding promised "three quick
 * taps and you're studying", its last button said "Start studying", and what
 * opened was an account form that showed no sign of the answers just given.
 * These pin the repair: say an account is coming, show the answers on the page
 * that asks for it, open with two buttons, and keep the answers on "back".
 */

vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) =>
    React.createElement("a", { href }, children),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));

const signInWithOAuth = vi.fn();
vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({ auth: { signInWithOAuth } }),
}));

const turnstile = { render: vi.fn(() => "widget"), remove: vi.fn(), reset: vi.fn() };

const setup = { goal: "learners", vehicleCode: "8", worryCategories: ["signs", "rules"] };
const guest = JSON.stringify({ profile: null, onboarding: setup });

const APP_UA =
  "Mozilla/5.0 (Linux; Android 14; wv) AppleWebKit/537.36 Chrome/131.0.0.0 Mobile Safari/537.36 K53MentorApp/1 (android)";
const BROWSER_UA =
  "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131.0.0.0 Mobile Safari/537.36";

describe("guestSetupFromStateBlob", () => {
  it("reads back what a signed-out visitor chose", () => {
    expect(guestSetupFromStateBlob(guest)).toEqual(setup);
  });

  it("ignores someone who already has an account on this browser", () => {
    expect(
      guestSetupFromStateBlob(JSON.stringify({ profile: { name: "T" }, onboarding: setup })),
    ).toBeNull();
  });

  it("shows nothing rather than something wrong when the data is unusable", () => {
    for (const raw of [
      null,
      "",
      "{not json",
      "null",
      '"text"',
      JSON.stringify({ profile: null, onboarding: null }),
      JSON.stringify({ onboarding: { ...setup, goal: "pilot" } }),
      JSON.stringify({ onboarding: { ...setup, vehicleCode: "99" } }),
    ]) {
      expect(guestSetupFromStateBlob(raw), String(raw)).toBeNull();
    }
  });

  it("drops categories it does not know", () => {
    const raw = JSON.stringify({ onboarding: { ...setup, worryCategories: ["nope", "rules"] } });
    expect(guestSetupFromStateBlob(raw)?.worryCategories).toEqual(["rules"]);
  });
});

describe("describeSetup", () => {
  it("names the licence, the code and the first area picked", () => {
    expect(describeSetup(guestSetupFromStateBlob(guest)!)).toEqual({
      choice: "Learner's licence · Code 08",
      start: "Starting with road signs",
    });
  });

  it("has an answer for someone who skipped the last question", () => {
    expect(describeSetup({ goal: "both", vehicleCode: "14", worryCategories: [] }).start).toBe(
      "Covering every section",
    );
  });
});

describe("the signup page", () => {
  let AuthForm: typeof import("@/components/auth/auth-form").AuthForm;
  let createRoot: typeof import("react-dom/client").createRoot;
  let root: import("react-dom/client").Root | null = null;

  beforeAll(async () => {
    // lib/env reads these at module load: configure Supabase before importing.
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon";
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = "site-key";
    (window as unknown as { turnstile: unknown }).turnstile = turnstile;
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    Element.prototype.scrollIntoView = () => {};
    ({ AuthForm } = await import("@/components/auth/auth-form"));
    ({ createRoot } = await import("react-dom/client"));
  });

  beforeEach(() => {
    window.localStorage.clear();
    window.history.replaceState(null, "", "/signup");
    turnstile.render.mockClear();
    signInWithOAuth.mockReset().mockResolvedValue({ error: null });
  });

  afterEach(async () => {
    await React.act(async () => root?.unmount());
    root = null;
    document.body.innerHTML = "";
  });

  async function open(mode: "login" | "signup", ua = BROWSER_UA) {
    Object.defineProperty(window.navigator, "userAgent", { value: ua, configurable: true });
    const el = document.body.appendChild(document.createElement("div"));
    root = createRoot(el);
    await React.act(async () => root!.render(React.createElement(AuthForm, { mode })));
    return el;
  }

  const button = (el: HTMLElement, label: RegExp) =>
    [...el.querySelectorAll("button")].find((b) => label.test(b.textContent ?? ""));
  const click = (b: HTMLElement | undefined) =>
    React.act(async () => {
      b!.click();
    });

  it("shows a guest the plan they are saving", async () => {
    window.localStorage.setItem(STORAGE_KEY, guest);
    const el = await open("signup");
    expect(el.querySelector("h1")?.textContent).toBe("Last step: save your plan");
    expect(el.textContent).toContain("Learner's licence · Code 08");
    expect(el.textContent).toContain("Starting with road signs");
    expect(el.textContent).toContain("No card needed");
  });

  it("keeps the plain heading for someone who skipped onboarding", async () => {
    const el = await open("signup");
    expect(el.querySelector("h1")?.textContent).toBe("Create your free account");
    expect(el.textContent).not.toContain("No card needed");
  });

  it("never tells someone on their way to a checkout that no card is needed", async () => {
    window.localStorage.setItem(STORAGE_KEY, guest);
    window.history.replaceState(null, "", "/signup?plan=premium&cycle=monthly");
    const el = await open("signup");
    expect(el.textContent).not.toContain("No card needed");
  });

  it("opens with two buttons and the terms, then the form on request", async () => {
    const el = await open("signup");
    expect(button(el, /Continue with Google/)).toBeTruthy();
    expect(el.querySelector("form")).toBeNull();
    expect(el.textContent).toContain("Terms of Service");

    await click(button(el, /Continue with email/));
    expect(el.querySelector("form")).toBeTruthy();
    expect(document.activeElement?.id).toBe("name");
    expect(button(el, /Continue with Google/)).toBeTruthy();
    expect(button(el, /Continue with email/)).toBeUndefined();
  });

  it("loads the captcha with the form, not before there is anywhere to put it", async () => {
    // Submit stays disabled until the captcha is solved, so a widget that gave
    // up while the form was closed would lock every email signup out.
    const el = await open("signup");
    expect(turnstile.render).not.toHaveBeenCalled();
    await click(button(el, /Continue with email/));
    await vi.waitFor(() => expect(turnstile.render).toHaveBeenCalledTimes(1));
    const [container] = turnstile.render.mock.calls[0] as unknown as [HTMLElement];
    expect(el.querySelector("form")?.contains(container)).toBe(true);
  });

  it("reports a failed Google hand-off even while the form is closed", async () => {
    signInWithOAuth.mockResolvedValue({ error: { message: "Google is unavailable" } });
    const el = await open("signup");
    await click(button(el, /Continue with Google/));
    await vi.waitFor(() =>
      expect(el.querySelector('[role="alert"]')?.textContent).toBe("Google is unavailable"),
    );
  });

  it("shows the form at once in the store app, which cannot offer Google", async () => {
    const el = await open("signup", APP_UA);
    expect(button(el, /Google/)).toBeUndefined();
    expect(el.querySelector("form")).toBeTruthy();
  });

  it("leaves login as it was", async () => {
    window.localStorage.setItem(STORAGE_KEY, guest);
    const el = await open("login");
    expect(el.querySelector("h1")?.textContent).toBe("Welcome back");
    expect(el.querySelector("form")).toBeTruthy();
    expect(button(el, /Continue with email/)).toBeUndefined();
  });
});

describe("what leads to the signup page", () => {
  const read = (p: string) => readFileSync(path.resolve(__dirname, "../src", p), "utf8");

  it("onboarding tells a guest that an account comes next", () => {
    const src = read("components/onboarding/onboarding-wizard.tsx");
    expect(src).toContain("Three quick taps, then a free account to save your plan.");
    expect(src).toContain("Next: a free account to save this. No card needed.");
    expect(src).toContain('isAuthed ? "start studying" : "continue"');
  });

  it("onboarding reopens a finished guest's answers on the last step", () => {
    const src = read("components/onboarding/onboarding-wizard.tsx");
    expect(src).toContain("useState(saved ? TOTAL_STEPS : 1)");
  });

  it("the free quiz does not advertise the retired 15-question check", () => {
    expect(read("components/landing/free-quiz.tsx")).not.toMatch(/15 adaptive questions/);
  });
});
