import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { QUESTIONS } from "@/lib/content/questions";
import { FLASHCARDS } from "@/lib/content/flashcards";
import { SCENARIOS } from "@/lib/content/scenarios";
import { SIGNS } from "@/lib/content/signs";
import { forCode } from "@/lib/content/vehicle";
import { EXAM_FORMAT } from "@/lib/constants";
import { PLAN_MAP } from "@/lib/billing/plans";
import type { VehicleCode } from "@/types";

/**
 * docs/mobile/store-listing.md is what the owner pastes into Play Console.
 * Play rejects text over its limits, and its metadata and payments policies
 * reject prices, "#1"-style claims and steering to another way to pay. A claim
 * the app can't back ("more than 1,200 questions" after a content cut) is a
 * misrepresentation. So the copy is checked here, not by eye.
 *
 * Each field sits in the doc as:
 *
 *   <!-- play-field: <id>, max <limit> -->
 *   ```text
 *   …the exact text…
 *   ```
 *   Characters: <n> / <limit>
 */
const DOC = readFileSync(path.join(__dirname, "../docs/mobile/store-listing.md"), "utf8");

const FIELD =
  /<!-- play-field: ([a-z-]+), max (\d+) -->\n```text\n([\s\S]*?)\n```\nCharacters: (\d+) \/ (\d+)/g;

const fields = new Map(
  [...DOC.matchAll(FIELD)].map(([, id, max, text, stated, statedMax]) => [
    id,
    { max: Number(max), text, stated: Number(stated), statedMax: Number(statedMax) },
  ]),
);

/** Play counts characters, not UTF-16 units or bytes. A line break counts as one. */
const length = (s: string) => [...s].length;

describe("store listing copy", () => {
  it("has the three text fields", () => {
    expect([...fields.keys()].sort()).toEqual(["app-name", "full-description", "short-description"]);
  });

  it.each([
    ["app-name", 30],
    ["short-description", 80],
    ["full-description", 4000],
  ])("%s fits Play's %i-character limit, and the doc states its count correctly", (id, limit) => {
    const field = fields.get(id)!;
    expect(field.max).toBe(limit);
    expect(field.statedMax).toBe(limit);
    expect(length(field.text)).toBeLessThanOrEqual(limit);
    expect(field.stated).toBe(length(field.text));
  });

  const copy = () => [...fields.values()].map((f) => f.text).join("\n");

  it("names no price, payment provider or other way to buy (Play Payments policy)", () => {
    const text = copy();
    expect(text).not.toMatch(/\bR\s?\d/); // rand amounts
    expect(text).not.toMatch(/paystack|subscribe|subscription|pricing|\/pricing|per month|a month|\bbuy\b|upgrade|premium/i);
    // Plan names are a sales pitch; the copy talks about what an account includes.
    for (const plan of Object.values(PLAN_MAP)) {
      if (plan.name.toLowerCase() !== "free") expect(text).not.toContain(plan.name);
    }
  });

  it("makes no ranking or pass-rate claim, and has no emoji (Play metadata policy)", () => {
    const text = copy();
    expect(text).not.toMatch(/\bbest\b|#1|number one|top[- ]rated|guarantee(d|s)? (a|you|to) pass|pass rate|\d+\s?% (of|pass)/i);
    expect(text).not.toMatch(/\p{Extended_Pictographic}/u);
  });

  it("says it is not affiliated with the government (misrepresentation policy)", () => {
    const full = fields.get("full-description")!.text;
    expect(full).toMatch(/not affiliated with or endorsed by the Department of Transport/);
    expect(full).toMatch(/Road Traffic Management Corporation/);
    expect(full).toMatch(/driving licence testing centre/);
    expect(full).toMatch(/does not guarantee that you will pass/);
  });

  it("links the privacy policy", () => {
    expect(fields.get("full-description")!.text).toContain("https://k53mentorai.co.za/privacy");
  });
});

describe("every number in the copy is true of the app", () => {
  const full = () => fields.get("full-description")!.text;
  // Each licence group the app serves (vehicle.ts: 8 = car, A ≡ A1, 14 ≡ 10).
  const CODES: VehicleCode[] = ["8", "A", "14"];

  it.each([
    ["More than 1,200 practice questions for each licence code", () => CODES.map((c) => forCode(QUESTIONS, c).length), 1200],
    ["More than 800 flashcards", () => CODES.map((c) => forCode(FLASHCARDS, c).length), 800],
    ["More than 50 road scenarios", () => CODES.map((c) => forCode(SCENARIOS, c).length), 50],
    // The in-app library shows SIGNS (src/components/study/sign-library.tsx).
    ["more than 400 road signs and road markings", () => [SIGNS.length], 400],
  ] as const)("%s", (claim, counts, floor) => {
    expect(full()).toContain(claim);
    for (const n of counts()) expect(n).toBeGreaterThan(floor);
  });

  it("states the real exam format", () => {
    expect(full()).toContain(`${EXAM_FORMAT.totalQuestions}-question format`);
  });

  it("only promises unmetered study that the Free plan really has", () => {
    expect(full()).toMatch(/free in the app, with no daily limit/);
    const free = PLAN_MAP.free;
    for (const key of ["questions", "flashcards", "scenarios", "mockExams", "miniMocks"] as const) {
      expect(free.limits[key]).toBe("unlimited");
    }
    expect(free.features.licencePrep).toBe(true);
    // And the tutor really isn't part of Free, as the copy implies.
    expect(free.features.tutor).toBe(false);
  });

  it("names exactly the licence codes onboarding offers", () => {
    expect(full()).toContain("Cars (Code 08 / B), motorcycles (Code A and A1) and heavy vehicles (Code 10 and 14)");
  });
});
