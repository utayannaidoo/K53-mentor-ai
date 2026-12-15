#!/usr/bin/env node
// Google Play phone screenshots, rendered from the real app.
//
//   npm run build && PORT=3210 npm start      # in another terminal, at the repo root
//   node mobile/scripts/store-screenshots.mjs  # from the repo root, Node 22+
//
// Options: --base=http://localhost:3210 (default), --out=mobile/store/screenshots,
// --dark (adds the one dark-mode shot, 07).
//
// What it does, and why each choice:
// - Runs against a local production build with no .env, so the site is in
//   zero-config demo mode: no Supabase, no AI keys, no PostHog, no AdSense.
// - Sends the store-app user agent (`K53MentorApp/2 (android)`), so the page is
//   exactly what the Android app gets: `web-only` prices hidden before paint,
//   no ads, no Google sign-in (src/lib/native/shell.ts).
// - Seeds progress the way a learner makes it: signs up and onboards through
//   the UI, then answers real questions by tapping options. To answer at a
//   believable rate (about 80% right) it looks each prompt up in the content
//   bank (src/lib/content, loaded through Vite like scripts/content-stats.mjs)
//   to know which option is correct. Then it spreads those answers over the
//   last nine days in localStorage, so the streak and readiness trend look
//   like a learner part-way through, not a first session.
// - Uses no new dependency: Vite comes from the root package (via vitest),
//   Playwright from wherever it is installed (`npx playwright install chromium`
//   if it isn't).
// - There is no tutor shot. A production build with no Supabase refuses every
//   AI route (src/lib/billing/entitlements.server.ts, 503), so the only honest
//   tutor screen here would be an error, and a free account in the app sees
//   the upgrade card, which shows a web price (docs/mobile/store-listing.md,
//   policy gap 1). Don't fake an answer; take a tutor shot on a real paid
//   account on a phone if one is wanted.
//
// Output: 1080×2160 PNGs (360×720 CSS px at device scale 3), 24-bit RGB, no alpha.
// Play's limits are checked at the end; see docs/mobile/store-listing.md.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import { inflateSync } from "node:zlib";
import { encodePng } from "../../scripts/brand-mark.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");
const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, "").split("=");
    return [k, v ?? true];
  }),
);
const BASE = String(args.base ?? "http://localhost:3210").replace(/\/+$/, "");
const OUT = path.resolve(root, String(args.out ?? "mobile/store/screenshots"));
// 360×720 CSS px is 2:1 exactly: Play rejects a longest side more than twice
// the shortest, so a modern 360×780 phone frame (2.17:1) fails.
const VIEWPORT = { width: 360, height: 720 };
const SCALE = 3;
const UA =
  "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) " +
  "Chrome/131.0.0.0 Mobile Safari/537.36 K53MentorApp/2 (android)";
const STORAGE_KEY = "k53mentor.state.v1"; // src/lib/store/storage-key.ts

const rootRequire = createRequire(path.join(root, "package.json"));
const localRequire = createRequire(import.meta.url);
function loadPlaywright() {
  for (const req of [rootRequire, localRequire]) {
    try {
      return req("playwright");
    } catch {
      /* try the next resolver */
    }
  }
  console.error("Playwright isn't installed. Install it once with: npm i -g playwright && npx playwright install chromium");
  process.exit(1);
}
const { chromium } = loadPlaywright();

// ── The content bank, for picking the right option ─────────────────────────
async function loadQuestions() {
  const { createServer } = await import(pathToFileURL(rootRequire.resolve("vite")).href);
  const server = await createServer({
    root,
    configFile: false,
    appType: "custom",
    server: { middlewareMode: true },
    resolve: {
      alias: {
        "server-only": path.resolve(root, "tests/stubs/server-only.ts"),
        "@": path.resolve(root, "src"),
      },
    },
    logLevel: "error",
  });
  try {
    const { QUESTIONS } = await server.ssrLoadModule("/src/lib/content/questions.ts");
    return QUESTIONS;
  } finally {
    await server.close();
  }
}

const norm = (s) => s.replace(/\s+/g, " ").trim();

/** Deterministic PRNG, so a rerun gives the same shots. */
function prng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ── Helpers ─────────────────────────────────────────────────────────────────
async function settle(page, ms = 700) {
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(ms);
}

async function go(page, route) {
  await page.goto(BASE + route, { waitUntil: "networkidle" });
  await settle(page);
}

/** Dismiss whatever first-run overlay is up (tour, rank-up, achievement). */
async function dismissOverlays(page) {
  for (let i = 0; i < 6; i++) {
    const btn = page
      .getByRole("button", { name: /^(skip tour|got it|close|continue|nice|not now|done|maybe later|keep going)$/i })
      .first();
    if (!(await btn.isVisible().catch(() => false))) return;
    await btn.click().catch(() => {});
    await page.waitForTimeout(400);
  }
}

/**
 * Find the bank question on screen and tap an option: the right one with
 * probability `accuracy`. Returns the question, or null if none is showing.
 */
async function answerShown(page, bank, rand, accuracy) {
  const options = page.locator("main button").filter({ hasText: /^[A-D]\s*\S/ });
  const count = await options.count();
  if (count < 2) return null;
  const texts = (await options.allInnerTexts()).map((t) => norm(t.replace(/^[A-D]\s*/, "")));
  const main = norm(await page.locator("main").innerText());
  const images = await page.locator("main img").evaluateAll((els) => els.map((e) => e.getAttribute("src") ?? ""));
  // Sign questions share a prompt ("What does this sign mean?") and often an
  // option set, so the image is what tells them apart.
  const q = bank.find(
    (item) =>
      item.options.length === count &&
      item.options.every((o) => texts.includes(norm(o))) &&
      main.includes(norm(item.prompt).slice(0, 40)) &&
      (!item.image || images.some((src) => decodeURIComponent(src).includes(item.image))),
  );
  if (!q) return null;
  const right = norm(q.options[q.correctIndex]);
  const wrong = texts.filter((t) => t !== right);
  const pick = rand() < accuracy || wrong.length === 0 ? right : wrong[Math.floor(rand() * wrong.length)];
  await tap(options.nth(texts.indexOf(pick)));
  if (process.env.DEBUG && pick === right) {
    await page.waitForTimeout(300);
    const after = norm(await page.locator("main").innerText());
    if (/The correct answer\./.test(after)) {
      const matches = bank.filter((item) => main.includes(norm(item.prompt).slice(0, 40)) && item.options.every((o) => texts.includes(norm(o))));
      console.log(`  [debug] meant right, marked wrong: ${q.id} "${q.prompt.slice(0, 60)}" (${matches.length} candidates: ${matches.map((m) => m.id).join(",")})`);
    }
  }
  return q;
}

async function clickIfVisible(page, name) {
  const btn = page.getByRole("button", { name }).filter({ visible: true }).first();
  if (!(await btn.count()) || !(await btn.isEnabled().catch(() => false))) return false;
  await tap(btn);
  return true;
}

/**
 * Tap, or if a toast or the bottom tab bar is in the way, fire the click on
 * the element itself (React handles it the same).
 */
async function tap(locator) {
  try {
    await locator.click({ timeout: 2500 });
  } catch {
    await locator.dispatchEvent("click");
  }
}

// ── PNG checks (no dependency: read IHDR, and scan alpha if the PNG has it) ──
function pngInfo(file) {
  const buf = fs.readFileSync(file);
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  const bitDepth = buf[24];
  const colorType = buf[25];
  return { width, height, bitDepth, colorType };
}

/** Rewrite an RGBA PNG as 24-bit RGB (Play wants no alpha). Screenshots are opaque. */
function flattenToRgb(file) {
  if (pngInfo(file).colorType === 2) return;
  const rgba = decodePng(fs.readFileSync(file));
  const rgb = Buffer.alloc(rgba.width * rgba.height * 3);
  for (let i = 0, j = 0; i < rgba.data.length; i += 4, j += 3) {
    const a = rgba.data[i + 3] / 255; // composite over white, in case
    for (let c = 0; c < 3; c++) rgb[j + c] = Math.round(rgba.data[i + c] * a + 255 * (1 - a));
  }
  fs.writeFileSync(file, encodePng(rgba.width, rgba.height, rgb, 3));
}

function decodePng(buf) {
  let pos = 8;
  let width = 0,
    height = 0,
    colorType = 0;
  const idat = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos);
    const type = buf.toString("ascii", pos + 4, pos + 8);
    const data = buf.subarray(pos + 8, pos + 8 + len);
    if (type === "IHDR") {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      colorType = data[9];
      if (data[8] !== 8) throw new Error("only 8-bit PNGs are handled");
    } else if (type === "IDAT") idat.push(data);
    else if (type === "IEND") break;
    pos += 12 + len;
  }
  const channels = colorType === 6 ? 4 : colorType === 2 ? 3 : 0;
  if (!channels) throw new Error(`unsupported PNG colour type ${colorType}`);
  const raw = inflateSync(Buffer.concat(idat));
  const stride = width * channels;
  const out = Buffer.alloc(width * height * 4);
  let prev = Buffer.alloc(stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const line = Buffer.from(raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)));
    for (let x = 0; x < stride; x++) {
      const a = x >= channels ? line[x - channels] : 0;
      const b = prev[x];
      const c = x >= channels ? prev[x - channels] : 0;
      let v = line[x];
      if (filter === 1) v += a;
      else if (filter === 2) v += b;
      else if (filter === 3) v += (a + b) >> 1;
      else if (filter === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a),
          pb = Math.abs(p - b),
          pc = Math.abs(p - c);
        v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      line[x] = v & 0xff;
    }
    for (let x = 0; x < width; x++) {
      out[(y * width + x) * 4] = line[x * channels];
      out[(y * width + x) * 4 + 1] = line[x * channels + 1];
      out[(y * width + x) * 4 + 2] = line[x * channels + 2];
      out[(y * width + x) * 4 + 3] = channels === 4 ? line[x * channels + 3] : 255;
    }
    prev = line;
  }
  return { width, height, data: out };
}

/** Play's phone-screenshot rules (confirm in Play Console; they change). */
function checkPlayRules(file) {
  const { width, height, colorType } = pngInfo(file);
  const short = Math.min(width, height);
  const long = Math.max(width, height);
  const problems = [];
  if (short < 320) problems.push(`shortest side ${short}px < 320px`);
  if (long > 3840) problems.push(`longest side ${long}px > 3840px`);
  if (long > short * 2) problems.push(`aspect ${(long / short).toFixed(2)}:1 is longer than 2:1`);
  if (colorType !== 2) problems.push(`PNG colour type ${colorType}, not 24-bit RGB`);
  if (short < 1080) problems.push(`shortest side ${short}px < 1080px (promotion eligibility)`);
  return { width, height, problems };
}

// ── The shots ───────────────────────────────────────────────────────────────
async function run() {
  console.log("Loading the question bank…");
  const bank = await loadQuestions();
  const rand = prng(21);
  fs.mkdirSync(OUT, { recursive: true });

  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: SCALE,
    isMobile: true,
    hasTouch: true,
    userAgent: UA,
    colorScheme: "light",
    reducedMotion: "reduce",
    locale: "en-ZA",
    timezoneId: "Africa/Johannesburg",
  });
  // Service workers would cache across runs and hide a fresh build.
  await context.route("**/sw.js", (route) => route.abort());
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));

  const shots = [];
  async function shot(name, { fullPage = false } = {}) {
    await page.evaluate(() => window.scrollTo(0, 0)).catch(() => {});
    // Achievement and rank-up cards arrive a beat after the screen they
    // celebrate; let them land, then close them.
    await settle(page, 1200);
    await dismissOverlays(page);
    await settle(page, 500);
    const file = path.join(OUT, `${name}.png`);
    await page.screenshot({ path: file, fullPage, animations: "disabled", caret: "hide" });
    flattenToRgb(file);
    shots.push(file);
    console.log(`  wrote ${path.relative(root, file)}`);
  }

  // 1. Sign up and onboard, through the UI (demo mode keeps it in this browser).
  console.log("Signing up and onboarding…");
  await go(page, "/signup");
  const html = await page.content();
  if (!/K53MentorApp|data-native-shell/.test(html) && !(await page.evaluate(() => document.documentElement.hasAttribute("data-native-shell")))) {
    throw new Error("The page doesn't see the store-app user agent; is this a current build?");
  }
  await page.fill("#name", "Thando");
  await page.fill("#email", "thando@example.com");
  await page.fill("#password", "store-screens-1");
  await page.getByRole("button", { name: /create account/i }).first().click();
  await page.waitForURL(/onboarding/, { timeout: 15_000 });
  await settle(page);
  // Each answer moves the wizard on by itself; it ends on /welcome.
  for (const choice of [/^Both/, /Car · Code 08/]) {
    await page.getByRole("button", { name: choice }).first().click();
    await settle(page, 900);
  }
  for (let i = 0; i < 4 && /onboarding/.test(page.url()); i++) {
    console.log(`  onboarding still open: ${norm(await page.locator("main").innerText()).slice(0, 120)}`);
    if (!(await clickIfVisible(page, /^(not sure|skip|continue|next|start studying|finish)/i))) break;
    await settle(page, 900);
  }
  await page.waitForURL(/welcome|dashboard/, { timeout: 15_000 });
  await settle(page);

  // 2. Practise: three sessions of 12, answered through the UI.
  console.log("Answering practice questions…");
  let answered = 0;
  for (let session = 0; session < 3; session++) {
    await go(page, "/study/questions");
    await dismissOverlays(page);
    for (let i = 0; i < 14; i++) {
      const q = await answerShown(page, bank, rand, 0.8);
      if (!q) {
        if (process.env.DEBUG) console.log(`  [debug] no question: ${norm(await page.locator("main").innerText()).slice(0, 300)} | buttons: ${(await page.getByRole("button").allInnerTexts()).join(" / ").slice(0, 300)}`);
        break;
      }
      answered++;
      await page.waitForTimeout(250);
      if (!(await clickIfVisible(page, /^(next question|see results|finish|finish session)$/i))) break;
      await page.waitForTimeout(250);
    }
  }
  console.log(`  ${answered} practice answers`);
  if (answered < 20) throw new Error("Couldn't answer practice questions; has the practice UI changed?");

  // 3. Flashcards: review one deck.
  console.log("Reviewing flashcards…");
  await go(page, "/study/flashcards");
  await dismissOverlays(page);
  for (let i = 0; i < 12; i++) {
    if (!(await clickIfVisible(page, /reveal answer/i))) break;
    await page.waitForTimeout(200);
    const grades = page.getByRole("button", { name: /^(good|easy|hard)\b/i });
    if (!(await grades.count())) break;
    await tap(grades.nth(Math.floor(rand() * (await grades.count()))));
    await page.waitForTimeout(250);
  }

  // 4. Spread the history over nine days, so it reads like a week of study.
  console.log("Spreading history over the last nine days…");
  await page.evaluate((key) => {
    const raw = localStorage.getItem(key);
    if (!raw) throw new Error("no study state in localStorage");
    const s = JSON.parse(raw);
    const day = 86_400_000;
    const now = Date.now();
    const n = s.attempts.length;
    s.attempts = s.attempts.map((a, i) => {
      const daysAgo = Math.floor(((n - 1 - i) / n) * 9);
      return { ...a, at: new Date(new Date(a.at).getTime() - daysAgo * day).toISOString() };
    });
    const ymd = (t) => {
      const d = new Date(t);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    };
    s.streak = { ...s.streak, current: 9, longest: 9, lastStudyDate: ymd(now) };
    // A learner nine days in has long since finished the dashboard tour.
    s.firstRunTourDone = true;
    s.sessions = Array.from({ length: 9 }, (_, i) => {
      const end = now - (8 - i) * day - 3_600_000;
      return {
        id: `seed-session-${i}`,
        type: "practice",
        startedAt: new Date(end - 14 * 60_000).toISOString(),
        endedAt: new Date(end).toISOString(),
        durationSeconds: 14 * 60,
      };
    }).concat(s.sessions ?? []);
    localStorage.setItem(key, JSON.stringify(s));
  }, STORAGE_KEY);

  // 5. A full mock exam, answered through the UI. Its result screen is a shot.
  console.log("Sitting a full mock…");
  await go(page, "/study/mock-exam");
  await dismissOverlays(page);
  await page.getByRole("button", { name: /start mock exam/i }).click();
  await settle(page);
  let mockAnswered = 0;
  for (let i = 0; i < 70; i++) {
    const q = await answerShown(page, bank, rand, 0.94);
    if (!q) break;
    mockAnswered++;
    await page.waitForTimeout(120);
    if (!(await clickIfVisible(page, /^(next|next question)$/i))) break;
    await page.waitForTimeout(120);
  }
  console.log(`  ${mockAnswered} mock answers`);
  await clickIfVisible(page, /submit|finish|mark|see results/i);
  await settle(page, 900);
  await clickIfVisible(page, /^(submit|yes, submit|submit anyway|finish)/i);
  await settle(page, 1200);
  await dismissOverlays(page);
  await shot("05-mock-result");

  // Readiness trend: the store records one point a day as you study. The
  // backdated answers above didn't record their days, so draw the climb to
  // today's real value (read back from the store, not invented).
  await page.evaluate((key) => {
    const s = JSON.parse(localStorage.getItem(key));
    const today = s.readinessHistory.at(-1);
    if (!today) return;
    const day = 86_400_000;
    const ymd = (t) => {
      const d = new Date(t);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    };
    const points = [];
    for (let i = 8; i >= 1; i--) {
      points.push({ date: ymd(Date.now() - i * day), readiness: Math.round(today.readiness * (0.45 + 0.55 * ((8 - i) / 8))) });
    }
    s.readinessHistory = [...points, today];
    localStorage.setItem(key, JSON.stringify(s));
  }, STORAGE_KEY);

  // ── Screens ───────────────────────────────────────────────────────────────
  console.log("Taking screenshots…");
  await go(page, "/dashboard");
  await dismissOverlays(page);
  await shot("01-dashboard");

  // Practice question with its feedback showing.
  await go(page, "/study/questions");
  await dismissOverlays(page);
  await answerShown(page, bank, () => 0, 1);
  await page.waitForTimeout(500);
  await shot("02-practice-feedback");

  // Flashcard, answer revealed.
  await go(page, "/study/flashcards");
  await dismissOverlays(page);
  await clickIfVisible(page, /reveal answer/i);
  await page.waitForTimeout(500);
  await shot("03-flashcard");

  await go(page, "/study/signs");
  await shot("04-road-signs");

  await go(page, "/licence-prep");
  await shot("06-yard-test");

  if (args.dark) {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.evaluate(() => localStorage.setItem("theme", "dark"));
    await go(page, "/dashboard");
    await dismissOverlays(page);
    await shot("07-dashboard-dark");
  }

  await browser.close();

  // ── Play's rules ─────────────────────────────────────────────────────────
  let failed = false;
  for (const file of shots) {
    const { width, height, problems } = checkPlayRules(file);
    console.log(`${path.basename(file)}: ${width}×${height}${problems.length ? "  ✗ " + problems.join("; ") : "  ok"}`);
    if (problems.length) failed = true;
  }
  if (errors.length) {
    console.warn(`Page errors during the run:\n  ${errors.join("\n  ")}`);
  }
  if (failed) process.exitCode = 1;
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
