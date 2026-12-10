// Generates the Android and iOS app icons and splash screens from the brand
// mark the web app ships (public/favicon.svg, reproduced in
// scripts/brand-mark.mjs, which the PWA icons use too), so the store apps match
// the site and the installed PWA. No dependencies.
//
// Run from mobile/: node scripts/gen-native-assets.mjs — then commit the PNGs.
// Colours that live in XML are printed at the end; keep them in step by hand.
import path from "node:path";
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { render } from "../../scripts/brand-mark.mjs";

const mobile = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const res = path.join(mobile, "android", "app", "src", "main", "res");
const xcassets = path.join(mobile, "ios", "App", "App", "Assets.xcassets");

// Page backgrounds, --background in src/app/globals.css: light hsl(45 40% 96%)
// (also backgroundColor in capacitor.config.js and the manifest) and dark
// hsl(160 12% 7%). Splash → WebView → first paint share them: no flash.
const CREAM = [0xf8, 0xf5, 0xec]; // #F8F5EC
const NIGHT = [0x10, 0x14, 0x13]; // #101413
const WHITE = [255, 255, 255];

const DENSITIES = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };

const written = [];
function write(file, png) {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, png);
  written.push(path.relative(mobile, file));
}

// ── Android launcher icons ───────────────────────────────────────────────
for (const [d, k] of Object.entries(DENSITIES)) {
  const dir = path.join(res, `mipmap-${d}`);

  // Legacy 48dp icons with Material's 2dp margin. minSdk is 26, so devices
  // show the adaptive icon; these are for tools that read the bitmap.
  const legacy = Math.round(48 * k);
  const plate = 44 * k;
  write(path.join(dir, "ic_launcher.png"), render({ width: legacy, tile: { size: plate, shape: "rounded" }, markBox: plate }));
  write(path.join(dir, "ic_launcher_round.png"), render({ width: legacy, tile: { size: plate, shape: "circle" }, markBox: plate }));

  // Adaptive layers are 108dp; launchers mask the inner 72dp, so the mark and
  // the gradient are laid out against that 72dp, exactly as favicon.svg is
  // against its tile. The mark stays inside the 66dp safe circle (~48dp).
  const layer = Math.round(108 * k);
  const visible = 72 * k;
  write(
    path.join(dir, "ic_launcher_background.png"),
    render({ width: layer, tile: { size: layer, shape: "square" }, gradientSize: visible }),
  );
  write(path.join(dir, "ic_launcher_foreground.png"), render({ width: layer, markBox: visible }));
  // Android 13 themed icons: the system tints this layer by its alpha.
  write(path.join(dir, "ic_launcher_monochrome.png"), render({ width: layer, markBox: visible, leg: WHITE, dash: WHITE }));
}

// ── Android 12+ splash ───────────────────────────────────────────────────
// The system draws windowSplashScreenAnimatedIcon at 288dp, inside a 192dp
// circle when there is no icon background colour. The brand tile is a
// gradient, which a background colour can't express, so the icon carries its
// own 192dp gradient disc — the launcher icon's circle form, grown.
for (const [d, k] of Object.entries(DENSITIES)) {
  write(
    path.join(res, `drawable-${d}`, "splash_icon.png"),
    render({ width: Math.round(288 * k), tile: { size: 192 * k, shape: "circle" }, markBox: 192 * k }),
  );
}

// ── Android before 12 ────────────────────────────────────────────────────
// The launch theme's window background is drawable/splash: the tile at 96dp
// centred on the page background, with -night variants for dark mode.
// Sizes are Capacitor's template sizes.
const LEGACY_SPLASH = [
  ["drawable", 480, 320, 1],
  ["drawable-land-mdpi", 480, 320, 1],
  ["drawable-land-hdpi", 800, 480, 1.5],
  ["drawable-land-xhdpi", 1280, 720, 2],
  ["drawable-land-xxhdpi", 1600, 960, 3],
  ["drawable-land-xxxhdpi", 1920, 1280, 4],
  ["drawable-port-mdpi", 320, 480, 1],
  ["drawable-port-hdpi", 480, 800, 1.5],
  ["drawable-port-xhdpi", 720, 1280, 2],
  ["drawable-port-xxhdpi", 960, 1600, 3],
  ["drawable-port-xxxhdpi", 1280, 1920, 4],
];
for (const [dir, w, h, k] of LEGACY_SPLASH) {
  for (const [night, bg] of [
    [false, CREAM],
    [true, NIGHT],
  ]) {
    // Qualifier order is orientation, night mode, density.
    const qualified = night ? dir.replace(/^drawable(-land|-port)?/, (m) => `${m}-night`) : dir;
    const plate = 96 * k;
    write(
      path.join(res, qualified, "splash.png"),
      render({ width: w, height: h, canvas: bg, tile: { size: plate, shape: "rounded" }, markBox: plate, alpha: false }),
    );
  }
}

// ── iOS ──────────────────────────────────────────────────────────────────
// App Store icon: 1024², full bleed (iOS applies its own corner mask) and no
// alpha channel, which App Store Connect rejects.
write(
  path.join(xcassets, "AppIcon.appiconset", "AppIcon-512@2x.png"),
  render({ width: 1024, tile: { size: 1024, shape: "square" }, markBox: 1024, alpha: false }),
);

// Launch screen: LaunchScreen.storyboard aspect-fills the 2732² "Splash"
// image, so a phone shows its centre. A 300px tile is ~93pt on a 3x iPhone
// and ~150pt on a 2x iPad, close to the web splash (scripts/gen-splash.mjs).
// Capacitor's imageset lists the same image at 1x, 2x and 3x.
const splash = path.join(xcassets, "Splash.imageset");
for (const [suffix, bg] of [
  ["", CREAM],
  ["-dark", NIGHT],
]) {
  const png = render({ width: 2732, canvas: bg, tile: { size: 300, shape: "rounded" }, markBox: 300, alpha: false });
  for (const scale of ["-2", "-1", ""]) write(path.join(splash, `splash-2732x2732${scale}${suffix}.png`), png);
}

// ── Play Store listing icon ──────────────────────────────────────────────
// 512² full-bleed square; Play applies its own mask.
write(path.join(mobile, "store", "play-icon-512.png"), render({ width: 512, tile: { size: 512, shape: "square" }, markBox: 512 }));

for (const f of written) console.log(f);
console.log(`\n${written.length} files. XML colours to keep in step with the page backgrounds:
  values/splash.xml        splash_background  #F8F5EC
  values-night/splash.xml  splash_background  #101413`);
