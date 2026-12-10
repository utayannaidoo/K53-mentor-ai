// Generates the PWA and Apple touch icons from the brand mark
// (public/favicon.svg, drawn by scripts/brand-mark.mjs), no image-library
// dependency. The native app assets come from the same renderer
// (mobile/scripts/gen-native-assets.mjs).
// Run: node scripts/gen-icons.mjs
import { writeFileSync, mkdirSync } from "node:fs";
import { render } from "./brand-mark.mjs";

mkdirSync("public", { recursive: true });
const out = {
  // purpose "any": the favicon tile as drawn, rounded corners transparent.
  // Also the logo in structured data and the source of public/splash/*.
  "public/icon-192.png": render({ width: 192, tile: { size: 192, shape: "rounded" }, markBox: 192 }),
  "public/icon-512.png": render({ width: 512, tile: { size: 512, shape: "rounded" }, markBox: 512 }),
  // purpose "maskable": full bleed, because the OS cuts its own shape and
  // anything outside it must still be brand, not transparent. The mark is laid
  // out against the inner 80% (the maskable safe zone), as favicon.svg is
  // against its tile, so a circle crop shows the same icon.
  "public/icon-maskable-192.png": render({ width: 192, tile: { size: 192, shape: "square" }, gradientSize: 154, markBox: 154 }),
  "public/icon-maskable-512.png": render({ width: 512, tile: { size: 512, shape: "square" }, gradientSize: 410, markBox: 410 }),
  // iOS applies its own corner mask and fills transparency with black, so the
  // touch icon is full bleed with no alpha channel.
  "public/apple-icon.png": render({ width: 180, tile: { size: 180, shape: "square" }, markBox: 180, alpha: false }),
};
for (const [file, png] of Object.entries(out)) {
  writeFileSync(file, png);
  console.log(`wrote ${file}`);
}
