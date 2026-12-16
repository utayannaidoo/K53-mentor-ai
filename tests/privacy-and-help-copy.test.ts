// @vitest-environment jsdom
import { beforeAll, describe, expect, it, vi } from "vitest";
import * as React from "react";
import fs from "node:fs";
import path from "node:path";

/**
 * Google Play compares the privacy policy with the Data safety form and the
 * code (docs/mobile/store-listing.md §2.4), and wants the policy and the
 * not-affiliated line reachable inside the app (handoff 8.3, 8.4).
 */

vi.mock("next/link", () => ({
  default: ({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) =>
    React.createElement("a", { href, className }, children),
}));

const root = path.resolve(__dirname, "..");
const read = (p: string) => fs.readFileSync(path.join(root, p), "utf8");

let privacyText = "";
beforeAll(async () => {
  const { renderToString } = await import("react-dom/server");
  const { default: Privacy } = await import("@/app/privacy/page");
  const host = document.createElement("div");
  host.innerHTML = renderToString(React.createElement(Privacy));
  privacyText = (host.textContent ?? "").replace(/\s+/g, " ");
});

describe("/privacy matches the code (store-listing.md §2.4)", () => {
  const fixes: Array<[string, RegExp]> = [
    ["P1 Vercel Web Analytics and Speed Insights", /Vercel Web Analytics and Speed Insights/],
    ["P1 what they collect", /count page views and record the country .*device and browser, and how quickly pages load/],
    ["P2 Cloudflare Turnstile", /Cloudflare \(Turnstile\).*receives your IP address/i],
    ["P3 Upstash keys on the IP too", /keyed to your account ID or your IP address/],
    ["P4 PostHog linked to the account", /linked to your account ID/],
    ["P4 PostHog error reports", /reports of errors/],
    ["P4 PostHog campaign tags", /campaign tags/],
    ["P4 PostHog location from IP", /approximate location .* from your IP address/],
    ["P5 no adverts in the Android app", /The Android app shows no adverts/],
    ["P6 nothing bought in the Android app", /Nothing can be bought in the Android app/],
    ["P7 tutor history on the device", /conversation history is kept on your device, not on our servers/],
    ["P8 the driving-school link", /driving school.*readiness score.*each question category/],
    ["P10 names the Android app", /the K53 Mentor Android app/],
    ["8.2 reports of AI replies", /if you report a reply from the tutor, the sign scanner or the coach, we keep that reply/],
  ];
  for (const [name, pattern] of fixes) {
    it(name, () => expect(privacyText).toMatch(pattern));
  }

  it("was re-dated", async () => {
    const { PAGE_UPDATED } = await import("@/lib/page-dates");
    expect(PAGE_UPDATED["/privacy"] >= "2026-12-16").toBe(true);
  });

  it("says PostHog never records the screen, which analytics.ts enforces", () => {
    expect(privacyText).toMatch(/it never records your screen/);
    expect(read("src/lib/analytics.ts")).toMatch(/disable_session_recording: true/);
  });

  it("states PostHog's event retention", async () => {
    const { ANALYTICS_RETENTION_MONTHS } = await import("@/lib/account/deletion-retention");
    expect(privacyText).toContain(`PostHog keeps these events for ${ANALYTICS_RETENTION_MONTHS} months`);
  });

  it("no longer says Upstash keys only on the account", () => {
    expect(privacyText).not.toMatch(/Holds a counter keyed to your account ID so/);
  });
});

describe("Account → Help & support (8.4)", () => {
  const src = read("src/app/(app)/account/page.tsx");
  const card = src.slice(src.indexOf("Help &amp; support"), src.indexOf("Account actions"));

  it("links to Privacy, Terms and About, not hidden from the app", () => {
    for (const href of ["/privacy", "/terms", "/about"]) {
      expect(card).toContain(`href: "${href}"`);
    }
    expect(card).toContain('href="/contact"');
    expect(card).not.toMatch(/className="[^"]*web-only/);
  });

  it("carries the not-affiliated line", async () => {
    const { NOT_AFFILIATED } = await import("@/lib/constants");
    expect(NOT_AFFILIATED).toBe(
      "K53 Mentor AI is independent and not affiliated with the Department of Transport, the RTMC or any testing centre.",
    );
    expect(card).toContain("{NOT_AFFILIATED}");
  });
});
