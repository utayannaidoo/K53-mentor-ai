// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import * as React from "react";

/**
 * AdSense must never load inside the Android/iOS app (src/lib/native/shell.ts).
 *
 * The trap is hydration. The server cannot see the app's user agent, so it
 * renders the ad slot; `useNativeShell()` answers with the server's "not in the
 * app" while hydrating, and the slot's effect runs on that first commit. Had
 * the effect trusted the hook, the WebView would have requested AdSense before
 * React re-rendered the slot away. This hydrates real server markup under the
 * app's user agent to pin that the script is never requested.
 */

vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) =>
    React.createElement("a", { href }, children),
}));

const APP_UA =
  "Mozilla/5.0 (Linux; Android 14; wv) AppleWebKit/537.36 Chrome/131.0.0.0 Mobile Safari/537.36 K53MentorApp/1 (android)";
const BROWSER_UA =
  "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131.0.0.0 Mobile Safari/537.36";

let AdUnit: typeof import("@/components/ads/ad-unit").AdUnit;
let renderToString: typeof import("react-dom/server").renderToString;
let hydrateRoot: typeof import("react-dom/client").hydrateRoot;
let act: typeof React.act;

beforeAll(async () => {
  // lib/ads reads these at module load: configure AdSense before importing.
  process.env.NEXT_PUBLIC_ADSENSE_CLIENT = "ca-pub-1234567890123456";
  process.env.NEXT_PUBLIC_ADSENSE_SLOT_APP = "1234567890";
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  ({ AdUnit } = await import("@/components/ads/ad-unit"));
  ({ renderToString } = await import("react-dom/server"));
  ({ hydrateRoot } = await import("react-dom/client"));
  act = React.act;
});

function setUserAgent(ua: string) {
  Object.defineProperty(window.navigator, "userAgent", { value: ua, configurable: true });
}

const adScript = () => document.querySelector('script[src^="https://pagead2.googlesyndication.com"]');

async function hydrateAd() {
  const element = React.createElement(AdUnit, { removeAdsHref: "/account/billing" });
  const container = document.createElement("div");
  container.innerHTML = renderToString(element);
  document.body.appendChild(container);
  await act(async () => {
    hydrateRoot(container, element);
  });
  return container;
}

afterEach(() => {
  document.body.innerHTML = "";
  document.head.querySelectorAll("script").forEach((s) => s.remove());
});

describe("AdUnit and the store app", () => {
  it("the server renders the slot either way — it cannot see the app", () => {
    setUserAgent(APP_UA);
    const html = renderToString(React.createElement(AdUnit, { removeAdsHref: "/account/billing" }));
    expect(html).toContain("adsbygoogle");
  });

  it("in a browser, hydrating requests AdSense (the control)", async () => {
    setUserAgent(BROWSER_UA);
    const container = await hydrateAd();
    expect(adScript()).not.toBeNull();
    expect(container.querySelector("ins.adsbygoogle")).not.toBeNull();
  });

  it("in the app, hydrating never requests AdSense and removes the slot", async () => {
    setUserAgent(APP_UA);
    const container = await hydrateAd();
    expect(adScript()).toBeNull();
    expect(container.querySelector('[aria-label="Advertisement"]')).toBeNull();
  });
});

/**
 * An ad request can be blocked, or go unanswered while the AdSense account waits
 * for approval, and then Google never writes data-ad-status. The slot used to
 * show its label and a bordered box from the start, which would leave two empty
 * "Advertisement" boxes on every guide. jsdom loads no stylesheet, so this pins the
 * classes that keep an unfilled slot bare.
 */
describe("AdUnit before Google fills it", () => {
  it("shows no label, frame or held space until the ad is marked filled", async () => {
    setUserAgent(BROWSER_UA);
    const container = await hydrateAd();
    const slot = container.querySelector('[aria-label="Advertisement"]')!;
    const [label, frame] = Array.from(slot.children);

    expect(label.className.split(" ")).toContain("hidden");
    expect(label.className).toContain("group-has-[ins[data-ad-status=filled]]/ad:flex");
    expect(frame.className.split(" ")).not.toContain("border");
    expect(frame.className).not.toMatch(/(^|\s)(sm:)?min-h-/);
    // The variants above are named after this group.
    expect(slot.className.split(" ")).toContain("group/ad");
    // AdSense measures the slot's width, so waiting may not mean display:none.
    expect(slot.className.split(" ")).not.toContain("hidden");
  });
});
