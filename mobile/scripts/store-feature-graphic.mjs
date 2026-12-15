#!/usr/bin/env node
// Google Play feature graphic: 1024×500, 24-bit PNG, no alpha.
//
//   npm run build                                   # once, for the fonts (see below)
//   node mobile/scripts/store-screenshots.mjs       # for the screen it shows
//   node mobile/scripts/store-feature-graphic.mjs   # writes mobile/store/feature-graphic-1024x500.png
//
// Drawn from HTML with Playwright, like the screenshots. No new dependency.
// - The mark is public/favicon.svg itself, inlined, so it can never drift from
//   the icon (scripts/brand-mark.mjs copies the same geometry for the PNGs).
// - Colours are the light-mode tokens in src/app/globals.css (field, foreground,
//   primary). Type is the site's own: Overpass for the display line, Inter for
//   the rest, taken from the build's next/font output in .next/static, so no
//   font is fetched from the network. Without a build it falls back to system
//   sans and says so.
// - The right-hand panel is the top of 01-dashboard.png from the screenshot
//   script, in a plain rounded card: no device frame, nobody else's branding.
// - Copy is a description, not a claim: no "best", no pass promise, no numbers.
//   Keep it in step with the listing (docs/mobile/store-listing.md).
// - Keep the words inside the middle of the canvas: Play may crop the edges or
//   lay a play button over the centre when a promo video is set.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import { inflateSync } from "node:zlib";
import { encodePng } from "../../scripts/brand-mark.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");
const OUT = path.join(root, "mobile/store/feature-graphic-1024x500.png");
const SCREEN = path.join(root, "mobile/store/screenshots/01-dashboard.png");
const W = 1024;
const H = 500;

const rootRequire = createRequire(path.join(root, "package.json"));
let chromium;
for (const req of [rootRequire, createRequire(import.meta.url)]) {
  try {
    ({ chromium } = req("playwright"));
    break;
  } catch {
    /* try the next resolver */
  }
}
if (!chromium) {
  console.error("Playwright isn't installed. Install it once with: npm i -g playwright && npx playwright install chromium");
  process.exit(1);
}

/** The build's @font-face rules for Inter and Overpass, pointed at local files. */
function buildFontFaces() {
  const cssDir = path.join(root, ".next/static/css");
  if (!fs.existsSync(cssDir)) return null;
  const faces = [];
  for (const file of fs.readdirSync(cssDir).filter((f) => f.endsWith(".css"))) {
    const css = fs.readFileSync(path.join(cssDir, file), "utf8");
    for (const block of css.match(/@font-face\{[^}]*\}/g) ?? []) {
      if (!/font-family:(Inter|Overpass)[;}]/.test(block)) continue;
      faces.push(
        block.replace(/url\((\/_next\/static\/media\/[^)]+)\)/g, (_, p) =>
          `url(${pathToFileURL(path.join(root, ".next", p.replace(/^\/_next\//, ""))).href})`,
        ),
      );
    }
  }
  return faces.length ? faces.join("\n") : null;
}

const fontFaces = buildFontFaces();
if (!fontFaces) console.warn("No build found (.next/static/css): falling back to system sans. Run `npm run build` for the real fonts.");
if (!fs.existsSync(SCREEN)) {
  console.error(`Missing ${path.relative(root, SCREEN)}: run mobile/scripts/store-screenshots.mjs first.`);
  process.exit(1);
}

const mark = fs
  .readFileSync(path.join(root, "public/favicon.svg"), "utf8")
  .replace(/width="32" height="32"/, 'width="100%" height="100%"');

const html = `<!doctype html>
<html><head><meta charset="utf-8"><style>
${fontFaces ?? ""}
:root {
  /* src/app/globals.css, light mode */
  --background: hsl(45 40% 96%);
  --foreground: hsl(150 20% 12%);
  --primary: hsl(152 60% 25%);
  --muted: hsl(150 10% 38%);
  --hairline: hsl(150 14% 84%);
}
* { box-sizing: border-box; margin: 0; }
html, body { width: ${W}px; height: ${H}px; overflow: hidden; }
body {
  background: var(--background);
  color: var(--foreground);
  font-family: Inter, system-ui, sans-serif;
  position: relative;
}
/* The atmosphere tier: two soft washes, no hard shapes. */
.aurora {
  position: absolute; inset: 0;
  background:
    radial-gradient(520px 340px at 8% 0%, hsl(152 55% 70% / 0.32), transparent 70%),
    radial-gradient(460px 320px at 96% 100%, hsl(214 75% 60% / 0.14), transparent 70%);
}
.copy { position: absolute; left: 72px; top: 0; bottom: 0; width: 560px;
  display: flex; flex-direction: column; justify-content: center; }
.brand { display: flex; align-items: center; gap: 18px; }
.mark { width: 76px; height: 76px; filter: drop-shadow(0 10px 18px hsl(152 60% 25% / 0.25)); }
.name { font-family: Overpass, Inter, system-ui, sans-serif; font-weight: 700;
  font-size: 44px; letter-spacing: -0.02em; line-height: 1; }
h1 { margin-top: 30px; font-family: Overpass, Inter, system-ui, sans-serif; font-weight: 700;
  font-size: 40px; line-height: 1.12; letter-spacing: -0.02em; max-width: 520px; }
.sub { margin-top: 16px; font-size: 20px; line-height: 1.4; color: var(--muted); max-width: 500px; }
.chips { margin-top: 26px; display: flex; flex-wrap: wrap; gap: 10px; max-width: 520px; }
.chip { font-size: 16px; font-weight: 500; color: var(--primary); padding: 7px 14px;
  border-radius: 999px; border: 1px solid hsl(152 40% 70% / 0.7); background: hsl(152 50% 95% / 0.8); }
.screen { position: absolute; right: 64px; top: 44px; width: 268px; height: 456px;
  border-radius: 28px 28px 0 0; overflow: hidden;
  border: 1px solid var(--hairline); border-bottom: none;
  box-shadow: 0 24px 60px -18px hsl(150 30% 20% / 0.35), 0 2px 0 hsl(0 0% 100% / 0.8) inset;
  background: #fff; }
.screen img { width: 100%; display: block; }
</style></head>
<body>
  <div class="aurora"></div>
  <div class="copy">
    <div class="brand"><div class="mark">${mark}</div><div class="name">K53 Mentor AI</div></div>
    <h1>Study for your K53 learner&rsquo;s and driver&rsquo;s licence</h1>
    <p class="sub">Practice questions, flashcards, road signs and mock tests, for South African learners.</p>
    <div class="chips"><span class="chip">Road signs</span><span class="chip">Rules of the road</span><span class="chip">Vehicle controls</span><span class="chip">Mock tests</span><span class="chip">Yard test</span></div>
  </div>
  <div class="screen"><img src="${pathToFileURL(SCREEN).href}" alt=""></div>
</body></html>`;

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "k53-feature-"));
const htmlFile = path.join(tmp, "feature.html");
fs.writeFileSync(htmlFile, html);

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
await page.goto(pathToFileURL(htmlFile).href, { waitUntil: "load" });
await page.evaluate(() => document.fonts.ready);
const used = await page.evaluate(() => [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family));
const png = await page.screenshot({ type: "png", omitBackground: false });
await browser.close();
fs.rmSync(tmp, { recursive: true, force: true });

// Play wants 24-bit PNG with no alpha: drop the channel (the page is opaque).
const rgba = decodeRgba(png);
const rgb = Buffer.alloc(W * H * 3);
for (let i = 0, j = 0; i < rgba.length; i += 4, j += 3) rgba.copy(rgb, j, i, i + 3);
fs.writeFileSync(OUT, encodePng(W, H, rgb, 3));
console.log(`wrote ${path.relative(root, OUT)} (${W}×${H}, RGB) with fonts: ${[...new Set(used)].join(", ") || "system"}`);

/** Decode an 8-bit RGBA or RGB PNG (Chromium's screenshot) to RGBA bytes. */
function decodeRgba(buf) {
  let pos = 8;
  let width = 0;
  let height = 0;
  let channels = 4;
  const idat = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos);
    const type = buf.toString("ascii", pos + 4, pos + 8);
    const data = buf.subarray(pos + 8, pos + 8 + len);
    if (type === "IHDR") {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      channels = data[9] === 6 ? 4 : 3;
    } else if (type === "IDAT") idat.push(data);
    pos += 12 + len;
  }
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
      if (filter === 1) line[x] += a;
      else if (filter === 2) line[x] += b;
      else if (filter === 3) line[x] += (a + b) >> 1;
      else if (filter === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        line[x] += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
    }
    for (let x = 0; x < width; x++) {
      for (let k = 0; k < 3; k++) out[(y * width + x) * 4 + k] = line[x * channels + k];
      out[(y * width + x) * 4 + 3] = channels === 4 ? line[x * channels + 3] : 255;
    }
    prev = line;
  }
  return out;
}
