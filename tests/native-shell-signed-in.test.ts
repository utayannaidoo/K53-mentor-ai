// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import * as React from "react";
import fs from "node:fs";
import path from "node:path";

/**
 * No price and no way to buy inside the Android/iOS app, in the signed-in UI
 * this time (docs/mobile/handoff.md, item 8.1). Google Play rejects an app
 * that shows web prices or steers its users to buy elsewhere.
 *
 * `tests/native-shell-marketing.test.ts` covers the public pages, which are
 * static and rely on the pre-paint `web-only` class. These components are
 * client-rendered, so they also choose with `useNativeShell()`. Each one is
 * checked twice in the app:
 *
 * 1. the server markup, which the app paints before hydration: everything
 *    priced or buyable must sit inside `.web-only`;
 * 2. after hydrating under the app's user agent: nothing priced or buyable is
 *    left in the DOM at all.
 *
 * And once in a browser, which must be unchanged.
 */

vi.mock("next/link", () => ({
  default: ({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) =>
    React.createElement("a", { href, className }, children),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: () => {}, replace: () => {} }),
  useSearchParams: () => new URLSearchParams(),
}));

const APP_UA =
  "Mozilla/5.0 (Linux; Android 14; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36 K53MentorApp/2 (android)";
const BROWSER_UA =
  "Mozilla/5.0 (Linux; Android 14; SM-A146P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";

let renderToString: typeof import("react-dom/server").renderToString;
let hydrateRoot: typeof import("react-dom/client").hydrateRoot;
let Paywall: typeof import("@/components/app/paywall").Paywall;
let SchoolPlanPicker: typeof import("@/components/schools/plan-picker").SchoolPlanPicker;
let SchoolBillingActions: typeof import("@/components/schools/plan-picker").SchoolBillingActions;
let SCHOOL_PLANS: typeof import("@/lib/billing/school-plans").SCHOOL_PLANS;
let shell: typeof import("@/lib/native/shell");

beforeAll(async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  ({ renderToString } = await import("react-dom/server"));
  ({ hydrateRoot } = await import("react-dom/client"));
  ({ Paywall } = await import("@/components/app/paywall"));
  ({ SchoolPlanPicker, SchoolBillingActions } = await import("@/components/schools/plan-picker"));
  ({ SCHOOL_PLANS } = await import("@/lib/billing/school-plans"));
  shell = await import("@/lib/native/shell");
});

afterEach(() => {
  document.body.innerHTML = "";
});

function setUserAgent(ua: string) {
  Object.defineProperty(window.navigator, "userAgent", { value: ua, configurable: true });
}

/** What a viewer can buy or price from a DOM tree. */
function sellingIn(root: Element, { skipWebOnly }: { skipWebOnly: boolean }) {
  const host = root.cloneNode(true) as Element;
  if (skipWebOnly) host.querySelectorAll(".web-only").forEach((el) => el.remove());
  const text = host.textContent ?? "";
  return {
    // No \b: adjacent elements run together in textContent ("SoloR199").
    prices: text.match(/R\s?\d[\d\s,.]*/g) ?? [],
    comparePlans: /Compare plans/i.test(text),
    buyLinks: [...host.querySelectorAll("a[href]")]
      .map((a) => a.getAttribute("href")!)
      .filter((href) => /^\/pricing(?:[/?#]|$)/.test(href) || /[?&](plan|buy)=/.test(href)),
    links: host.querySelectorAll("a[href]").length,
    buttons: [...host.querySelectorAll("button")].map((b) => b.textContent?.trim()),
  };
}

/** Server markup as the app paints it before hydration (`.web-only` hidden). */
function beforeHydration(element: React.ReactElement) {
  const host = document.createElement("div");
  host.innerHTML = renderToString(element);
  return sellingIn(host, { skipWebOnly: true });
}

/** Hydrate the server markup under `ua`, as the WebView does. */
async function hydrated(element: React.ReactElement, ua: string) {
  setUserAgent(ua);
  const container = document.createElement("div");
  container.innerHTML = renderToString(element);
  document.body.appendChild(container);
  await React.act(async () => {
    hydrateRoot(container, element);
  });
  return container;
}

const nothingForSale = { prices: [], comparePlans: false, buyLinks: [] };

describe("Paywall in the store app", () => {
  const paywall = () =>
    React.createElement(Paywall, {
      feature: "tutor",
      plan: "premium",
      title: "The AI tutor is a Premium feature",
      description: "Ask Navi anything about the K53.",
    });

  it("paints no price, no 'Compare plans' and no buy link before hydration", () => {
    expect(beforeHydration(paywall())).toMatchObject(nothingForSale);
  });

  it("after hydration keeps the pitch and says plans can't be bought here, with nothing to tap", async () => {
    const root = await hydrated(paywall(), APP_UA);
    const sold = sellingIn(root, { skipWebOnly: false });
    expect(sold).toMatchObject({ ...nothingForSale, links: 0, buttons: [] });
    const text = root.textContent ?? "";
    expect(text).toContain("The AI tutor is a Premium feature");
    expect(text).toContain("Ask Navi anything about the K53.");
    expect(text).toContain("AI tutor whenever you're stuck");
    expect(text).toContain(shell.STORE_APP_NOT_FOR_SALE);
    expect(shell.STORE_APP_NOT_FOR_SALE).toBe(
      "Not included in your account. Plans can't be bought in the app yet.",
    );
  });

  it("can drop the line where there is nothing left to buy", async () => {
    const root = await hydrated(
      React.createElement(Paywall, {
        feature: "tutor",
        plan: "premium_plus",
        title: "You've used today's tutor messages",
        description: "They reset tomorrow.",
        storeAppNote: null,
      }),
      APP_UA,
    );
    expect(root.textContent).not.toContain(shell.STORE_APP_NOT_FOR_SALE);
    expect(sellingIn(root, { skipWebOnly: false })).toMatchObject({ ...nothingForSale, links: 0 });
  });

  it("in a browser is unchanged: the price, the buy button and 'Compare plans'", async () => {
    const root = await hydrated(paywall(), BROWSER_UA);
    const sold = sellingIn(root, { skipWebOnly: false });
    expect(sold.prices.length).toBeGreaterThan(0);
    expect(sold.comparePlans).toBe(true);
    expect(sold.buyLinks).toEqual(["/account/billing?buy=premium"]);
    expect(root.textContent).toContain("Unlock with Premium");
    expect(root.textContent).not.toContain(shell.STORE_APP_NOT_FOR_SALE);
  });
});

describe("SchoolPlanPicker in the store app", () => {
  const picker = (currentPlan = "team") =>
    React.createElement(SchoolPlanPicker, {
      plans: SCHOOL_PLANS,
      currentPlan,
      seatsUsed: 2,
      annualMonths: 10,
    });

  it("paints no price and no Choose before hydration", () => {
    const sold = beforeHydration(picker());
    expect(sold).toMatchObject(nothingForSale);
    expect(sold.buttons).toEqual([]);
  });

  it("after hydration shows the current plan only: no prices, no cycle, no Choose", async () => {
    const root = await hydrated(picker(), APP_UA);
    const sold = sellingIn(root, { skipWebOnly: false });
    expect(sold).toMatchObject({ ...nothingForSale, links: 0, buttons: [] });
    expect(root.querySelector('[role="radiogroup"]')).toBeNull();
    const current = SCHOOL_PLANS.find((p) => p.id === "team")!;
    expect(root.textContent).toContain(current.name);
    for (const other of SCHOOL_PLANS.filter((p) => p.id !== "team")) {
      expect(root.textContent).not.toContain(other.name);
    }
    expect(root.textContent).toContain("Plans can't be bought in the app yet.");
  });

  it("in a browser is unchanged: every plan, priced, with Choose", async () => {
    const root = await hydrated(picker(), BROWSER_UA);
    const sold = sellingIn(root, { skipWebOnly: false });
    expect(sold.prices.length).toBe(SCHOOL_PLANS.length);
    expect(sold.buttons.filter((b) => b === "Choose")).toHaveLength(SCHOOL_PLANS.length);
    expect(root.querySelector('[role="radiogroup"]')).not.toBeNull();
  });
});

describe("SchoolBillingActions in the store app", () => {
  const actions = () => React.createElement(SchoolBillingActions, { cancelAtPeriodEnd: false, periodEnd: null });

  it("offers no card update, which opens Paystack, but still lets the owner stop renewing", async () => {
    const app = await hydrated(actions(), APP_UA);
    expect(sellingIn(app, { skipWebOnly: false }).buttons).toEqual(["Stop renewing"]);
    document.body.innerHTML = "";
    const browser = await hydrated(actions(), BROWSER_UA);
    expect(sellingIn(browser, { skipWebOnly: false }).buttons).toEqual(["Update card", "Stop renewing"]);
  });

  it("is backed by the route: a card update from the app is refused before any Paystack work", async () => {
    vi.resetModules();
    const { POST } = await import("@/app/api/schools/billing/route");
    const send = (ua: string, action: string) =>
      POST(
        new Request("https://k53.test/api/schools/billing", {
          method: "POST",
          headers: { "content-type": "application/json", "user-agent": ua },
          body: JSON.stringify({ action }),
        }),
      );
    const refused = await send(APP_UA, "update_card");
    expect(refused.status).toBe(403);
    expect(await refused.json()).toMatchObject({ error: shell.STORE_APP_CHECKOUT_ERROR });
    // Stopping the renewal buys nothing: it reaches the demo branch instead.
    expect((await send(APP_UA, "cancel")).status).not.toBe(403);
    // A browser's card update reaches the demo branch too.
    expect((await send(BROWSER_UA, "update_card")).status).not.toBe(403);
  });
});

describe("upgrade links in the signed-in app", () => {
  it("go to checkout in a browser and to billing, with no purchase intent, in the app", () => {
    const app = shell.parseNativeShell(APP_UA);
    expect(shell.upgradeHref("premium", null)).toBe("/account/billing?buy=premium");
    expect(shell.upgradeHref("premium_plus", null)).toBe("/account/billing?buy=premium_plus");
    expect(shell.upgradeHref("premium", app)).toBe("/account/billing");
    expect(shell.upgradeHref("premium_plus", app)).toBe("/account/billing");
  });

  /**
   * Every hard-coded `/account/billing?buy=` link in the product, each
   * reviewed for the store app. Anything else must build its link with `upgradeHref()`. A new one
   * fails here so its author decides.
   */
  const REVIEWED: Record<string, string> = {
    "src/components/app/paywall.tsx": "the browser branch only, inside web-only",
    "src/components/app/app-shell.tsx": "the sidebar upgrade card: web-only and not rendered in the app",
    "src/components/ads/ad-slot.tsx": "AdUnit's root is web-only, and it unmounts in the app",
    "src/components/landing/pricing-section.tsx": "renders only on / and /pricing, which the app is redirected off",
    "src/app/(app)/continue/page.tsx": "passes a ?buy= intent through login; billing ignores it in the app",
    "src/lib/native/shell.ts": "upgradeHref itself",
    "src/lib/billing/autobuy-guard.ts": "a comment naming the billing page's ?buy= intent",
  };

  it("are all reviewed", () => {
    const root = path.resolve(__dirname, "..");
    const found: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (/\.tsx?$/.test(entry.name) && /billing\?buy=/.test(fs.readFileSync(full, "utf8"))) {
          found.push(path.relative(root, full).split(path.sep).join("/"));
        }
      }
    };
    walk(path.join(root, "src"));
    expect(found.sort()).toEqual(Object.keys(REVIEWED).sort());
  });
});

describe("tour copy", () => {
  it("no longer says Free's yard-test lessons are locked", () => {
    const root = path.resolve(__dirname, "..");
    for (const file of ["src/components/onboarding/tutor-navigator.tsx", "src/components/onboarding/route-navigator.tsx"]) {
      const src = fs.readFileSync(path.join(root, file), "utf8");
      expect(src, file).not.toMatch(/stay locked|take you to the plan that unlocks|part of Premium Plus|lock sends you to plans/);
    }
  });
});
