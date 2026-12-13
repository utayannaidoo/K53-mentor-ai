// @vitest-environment jsdom
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import * as React from "react";
import fs from "node:fs";
import path from "node:path";
import { NextRequest } from "next/server";

/**
 * Inside the Android/iOS app no page may show plan prices or a way to buy the
 * plan on the website: Google Play and the App Store forbid steering an app's
 * users to another payment method (docs/mobile/handoff.md, item 6).
 *
 * Two mechanisms, both keyed on the shell's user-agent tag
 * (src/lib/native/shell.ts):
 *
 * 1. The middleware redirects the app off the pages that exist to sell the
 *    plan — `/` and `/pricing` — before any auth work. Browsers pass through.
 * 2. A pre-paint script in the root layout marks `<html data-native-shell>`,
 *    and globals.css hides `.web-only`. Incidental price and buy text on pages
 *    the app does show carries that class.
 */

const APP_UA =
  "Mozilla/5.0 (Linux; Android 14; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36 K53MentorApp/1 (android)";
const APP_IOS_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 K53MentorApp/1 (ios)";
const BROWSER_UA =
  "Mozilla/5.0 (Linux; Android 14; SM-A146P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";

// lib/ads reads these at module load: configure AdSense before anything imports it.
vi.hoisted(() => {
  process.env.NEXT_PUBLIC_ADSENSE_CLIENT = "ca-pub-1234567890123456";
  process.env.NEXT_PUBLIC_ADSENSE_SLOT_APP = "1234567890";
});

// ── 1. The middleware redirect ───────────────────────────────────────────────

const getUser = vi.fn();
vi.mock("@supabase/ssr", () => ({
  createServerClient: () => ({ auth: { getUser: () => getUser() } }),
}));
vi.mock("@/lib/env", () => ({
  isSupabaseConfigured: true,
  supabaseConfig: { url: "https://stub.supabase.co", anonKey: "stub-anon-key" },
  assertSupabaseConfiguredInProduction: () => {},
  assertSiteUrlConfiguredInProduction: () => {},
  isProductionDeployment: () => false,
}));
vi.mock("next/link", () => ({
  default: ({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) =>
    React.createElement("a", { href, className }, children),
}));

type Headers = Record<string, string>;
const rscHeaders: Headers = { rsc: "1", "next-router-state-tree": "%5B%22%22%5D" };
const prefetchHeaders: Headers = { ...rscHeaders, "next-router-prefetch": "1" };

async function hit(pathAndQuery: string, ua: string, extra: Headers = {}) {
  const { middleware } = await import("@/middleware");
  const res = await middleware(
    new NextRequest(`https://k53.test${pathAndQuery}`, { headers: { "user-agent": ua, ...extra } }),
  );
  return { status: res.status, location: res.headers.get("location") };
}

beforeEach(() => {
  getUser.mockReset();
  getUser.mockResolvedValue({ data: { user: { id: "user-1" } } });
});

describe("store app on the pages that sell the plan", () => {
  it("is sent from /pricing to billing, and from / to the dashboard", async () => {
    await expect(hit("/pricing", APP_UA)).resolves.toEqual({
      status: 307,
      location: "https://k53.test/account/billing",
    });
    await expect(hit("/", APP_UA)).resolves.toEqual({
      status: 307,
      location: "https://k53.test/dashboard",
    });
    await expect(hit("/pricing", APP_IOS_UA)).resolves.toMatchObject({
      location: "https://k53.test/account/billing",
    });
  });

  it("is redirected on a client-side navigation too: RSC fetches and prefetches", async () => {
    for (const headers of [rscHeaders, prefetchHeaders]) {
      await expect(hit("/pricing?_rsc=abc12", APP_UA, headers)).resolves.toEqual({
        status: 307,
        location: "https://k53.test/account/billing",
      });
      await expect(hit("/?_rsc=abc12", APP_UA, headers)).resolves.toEqual({
        status: 307,
        location: "https://k53.test/dashboard",
      });
    }
  });

  it("catches a trailing slash and a query string", async () => {
    await expect(hit("/pricing/", APP_UA)).resolves.toMatchObject({ status: 307 });
    await expect(hit("/pricing?utm_source=wa", APP_UA)).resolves.toEqual({
      status: 307,
      location: "https://k53.test/account/billing",
    });
  });

  it("redirects before the auth round-trip", async () => {
    await hit("/pricing", APP_UA);
    await hit("/", APP_UA);
    expect(getUser).not.toHaveBeenCalled();
  });

  it("leaves the pages the app does use alone", async () => {
    for (const p of ["/guides", "/road-signs", "/about", "/for-driving-schools", "/pricing-guide"]) {
      const { location } = await hit(p, APP_UA);
      expect(location, p).toBeNull();
    }
  });
});

describe("a browser on the same pages", () => {
  it("passes straight through, hard load or client-side navigation", async () => {
    for (const p of ["/", "/pricing", "/pricing?_rsc=abc12", "/?_rsc=abc12"]) {
      for (const headers of [{}, rscHeaders, prefetchHeaders]) {
        await expect(hit(p, BROWSER_UA, headers), `${p} ${JSON.stringify(headers)}`).resolves.toEqual({
          status: 200,
          location: null,
        });
      }
    }
    // Marketing pages skip the auth call entirely, as before.
    expect(getUser).not.toHaveBeenCalled();
  });

  it("passes through with no user agent at all", async () => {
    const { middleware } = await import("@/middleware");
    const res = await middleware(new NextRequest("https://k53.test/pricing"));
    expect(res.headers.get("location")).toBeNull();
  });
});

// ── 2. The pre-paint attribute and `.web-only` ───────────────────────────────

let shell: typeof import("@/lib/native/shell");
let renderToString: typeof import("react-dom/server").renderToString;

beforeAll(async () => {
  shell = await import("@/lib/native/shell");
  ({ renderToString } = await import("react-dom/server"));
});

function setUserAgent(ua: string) {
  Object.defineProperty(window.navigator, "userAgent", { value: ua, configurable: true });
}

function runPrepaint(ua: string) {
  document.documentElement.removeAttribute(shell.NATIVE_SHELL_ATTRIBUTE);
  setUserAgent(ua);
  // What the browser does with the inline <script> in the root layout.
  new Function(shell.NATIVE_SHELL_PREPAINT_SCRIPT)();
  return document.documentElement.getAttribute(shell.NATIVE_SHELL_ATTRIBUTE);
}

describe("the pre-paint script", () => {
  it("marks <html> with the platform inside the app", () => {
    expect(runPrepaint(APP_UA)).toBe("android");
    expect(runPrepaint(APP_IOS_UA)).toBe("ios");
  });

  it("leaves a browser's <html> untouched", () => {
    expect(runPrepaint(BROWSER_UA)).toBeNull();
    expect(runPrepaint("K53MentorApp/1 (windows)")).toBeNull();
  });

  it("is in the root layout's <head>, and the stylesheet hides .web-only under it", () => {
    const root = path.resolve(__dirname, "..");
    const layout = fs.readFileSync(path.join(root, "src/app/layout.tsx"), "utf8");
    expect(layout).toMatch(/<head>\s*(\{\/\*[\s\S]*?\*\/\}\s*)?<script dangerouslySetInnerHTML=\{\{ __html: NATIVE_SHELL_PREPAINT_SCRIPT \}\} \/>/);
    const css = fs.readFileSync(path.join(root, "src/app/globals.css"), "utf8");
    expect(css).toMatch(/html\[data-native-shell\] \.web-only\s*\{\s*display:\s*none !important;\s*\}/);
  });
});

/**
 * The invariant, over the server markup the app actually receives: every price
 * ("R" and digits) and every link to the price list or a plan purchase sits
 * inside a `.web-only` element, so the app never paints it.
 */
function visibleInApp(html: string) {
  const host = document.createElement("div");
  host.innerHTML = html;
  // What the app paints: everything outside `.web-only`. Text is read off
  // the whole tree, not node by node, because React splits "R" and "199"
  // into separate text nodes.
  host.querySelectorAll(".web-only").forEach((el) => el.remove());

  const prices = (host.textContent ?? "").match(/\bR\s?\d[\d\s,.]*/g) ?? [];
  const buyLinks = [...host.querySelectorAll("a[href]")]
    .map((a) => a.getAttribute("href")!)
    .filter(
      (href) =>
        /^\/pricing(?:[/?#]|$)/.test(href) ||
        href === "#pricing" ||
        /[?&](plan|buy)=/.test(href),
    );
  return { prices, buyLinks };
}

/** The control: the same markup as a browser sees it does show prices. */
const priceText = (html: string) => {
  const host = document.createElement("div");
  host.innerHTML = html;
  return host.textContent ?? "";
};

describe("pages the app shows carry no visible price or buy link", () => {
  it("the marketing nav and footer", async () => {
    const { MarketingNav } = await import("@/components/landing/marketing-nav");
    const { Footer } = await import("@/components/landing/footer");
    for (const C of [MarketingNav, Footer]) {
      const html = renderToString(React.createElement(C));
      // The control: the links are really there for browsers.
      expect(html).toContain('href="/pricing"');
      expect(visibleInApp(html)).toEqual({ prices: [], buyLinks: [] });
    }
  });

  it("the about page", async () => {
    const { default: About } = await import("@/app/about/page");
    const html = renderToString(React.createElement(About));
    expect(html).toContain('href="/pricing"');
    expect(visibleInApp(html)).toEqual({ prices: [], buyLinks: [] });
  });

  it("the driving-schools page, whose school plan prices browsers still see", async () => {
    const { default: Schools } = await import("@/app/for-driving-schools/page");
    const html = renderToString(React.createElement(Schools));
    expect(priceText(html)).toMatch(/R\d+/);
    expect(visibleInApp(html)).toEqual({ prices: [], buyLinks: [] });
  });

  it("the pricing cards themselves, behind the redirect as a second line", async () => {
    const { PricingSection } = await import("@/components/landing/pricing-section");
    const html = renderToString(React.createElement(PricingSection));
    expect(priceText(html)).toMatch(/R\d+/);
    expect(visibleInApp(html)).toEqual({ prices: [], buyLinks: [] });
  });

  it("the ad slot's 'Remove ads' link, server-rendered before hydration can drop it", async () => {
    const { AdUnit } = await import("@/components/ads/ad-unit");
    const html = renderToString(React.createElement(AdUnit, { removeAdsHref: "/pricing" }));
    expect(html).toContain("Remove ads");
    expect(visibleInApp(html)).toEqual({ prices: [], buyLinks: [] });
  });
});

describe("new links to the price list", () => {
  /**
   * Every file that links to /pricing, each reviewed for the store app. A new
   * one fails here so its author decides: mark it `web-only`, or explain why
   * the app never renders it. (The redirect would still catch the tap, but a
   * "Pricing" link in the app is itself a pointer to buying elsewhere.)
   */
  const REVIEWED: Record<string, string> = {
    "src/app/about/page.tsx": "web-only span",
    "src/app/llms.txt/route.ts": "a text file for crawlers, never rendered in the app",
    "src/app/sitemap.ts": "for crawlers",
    "src/components/ads/public-ad-slot.tsx": "AdUnit's root is web-only, and it unmounts in the app",
    "src/components/landing/faq.tsx": "renders only on / and /pricing, which the app is redirected off",
    "src/components/landing/footer.tsx": "webOnly links",
    "src/components/landing/marketing-nav.tsx": "webOnly link",
    "src/lib/native/shell.ts": "the redirect table itself",
    "src/lib/page-dates.ts": "sitemap last-modified dates",
  };

  it("are all reviewed", () => {
    const root = path.resolve(__dirname, "..");
    const found: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (/\.(tsx?|mjs)$/.test(entry.name) && /["'`]\/pricing\b/.test(fs.readFileSync(full, "utf8"))) {
          found.push(path.relative(root, full).split(path.sep).join("/"));
        }
      }
    };
    walk(path.join(root, "src"));
    expect(found.sort()).toEqual(Object.keys(REVIEWED).sort());
  });
});
