import { describe, expect, it, vi } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SignFigures } from "@/components/guides/guide-figures";
import { SIGN_PAGES } from "@/lib/content/sign-pages";
import rawCatalog from "@/lib/content/signs.catalog.json";

vi.mock("next/image", () => ({
  default: ({ src, alt }: { src: string; alt: string }) => React.createElement("img", { src, alt }),
}));
vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) =>
    React.createElement("a", { href }, children),
}));

const ROOT = path.resolve(__dirname, "..");
const guide = (slug: string) =>
  readFileSync(path.join(ROOT, "src/app/guides", slug, "page.tsx"), "utf8");
const bySlug = new Map(SIGN_PAGES.map((p) => [p.slug, p.sign]));

/**
 * The guides about signs shipped without one picture of a sign, and that was one
 * of the things found when AdSense kept refusing the site as low-value content.
 */
describe("guides show what they describe", () => {
  it.each([
    "k53-road-signs-explained",
    "k53-road-markings",
    "k53-rules-of-the-road",
    "four-way-stop-right-of-way",
    "learner-driver-freeway-rules",
  ])("%s shows signs that exist, each with its picture", (slug) => {
    const used = [...guide(slug).matchAll(/\{ slug: "([^"]+)", caption: "([^"]+)" \}/g)];
    expect(used.length).toBeGreaterThanOrEqual(3);
    for (const [, sign] of used) {
      expect(bySlug.has(sign), sign).toBe(true);
      expect(existsSync(path.join(ROOT, "public", bySlug.get(sign)!.image)), sign).toBe(true);
    }
  });

  it("the vehicle-controls guide shows the cockpit", () => {
    expect(guide("k53-vehicle-controls")).toContain("<ControlsFigure />");
  });

  it("links each picture to the sign's full entry and names it for a screen reader", () => {
    const html = renderToStaticMarkup(
      React.createElement(SignFigures, { signs: [{ slug: "yield", caption: "Give way." }] }),
    );
    expect(html).toContain('href="/road-signs/regulatory-signs#yield"');
    expect(html).toContain('alt="Yield, a South African regulatory sign"');
    expect(html).toContain("Give way.");
  });

  it("refuses a sign that does not exist", () => {
    expect(() =>
      renderToStaticMarkup(
        React.createElement(SignFigures, { signs: [{ slug: "no-such-sign", caption: "" }] }),
      ),
    ).toThrow(/no-such-sign/);
  });
});

describe("public sign meanings", () => {
  it("a blue disc is a minimum speed and a red ring is a maximum", () => {
    // The blue "50" was published as "Speed limit: the maximum speed".
    expect(bySlug.get("minimum-speed")?.id).toBe("regulatory-009-03");
    expect(bySlug.get("minimum-speed")?.meaning).toMatch(/not drive slower/);
    expect(bySlug.get("speed-limit")?.id).toBe("regulatory-020-04-disc");
    expect(bySlug.get("speed-limit")?.meaning).toMatch(/maximum speed/);
  });

  it("are our own words, never the manual's caption copied across", () => {
    const raw = new Map(
      (rawCatalog as { id: string; meaning: string }[]).map((s) => [s.id, s.meaning.trim()]),
    );
    const copied = SIGN_PAGES.filter((p) => p.sign.meaning.trim() === raw.get(p.sign.id));
    expect(copied.map((p) => p.sign.id), "write a meaning in CURATED (signs.ts)").toEqual([]);
  });
});
