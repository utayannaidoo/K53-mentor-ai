// The K53 Mentor brand mark as the web app ships it — public/favicon.svg, which
// public/icon-*.png, apple-icon.png and the web splash screens are rasterised
// from — and a dependency-free PNG renderer for it.
//
// The geometry below is favicon.svg's, in its 32-unit space (the svg's
// translate(4 3) already applied). If favicon.svg changes, change it here and
// rerun gen-native-assets.mjs. scripts/gen-icons.mjs at the repo root draws an
// older flat route-green design and does NOT match what ships; don't copy from it.
import { deflateSync } from "node:zlib";

// Tile: rounded 32×32, rx 9, diagonal gradient top-left → bottom-right.
export const TILE_RADIUS = 9 / 32;
const STOPS = [
  [0, [0x68, 0xcc, 0x9c]],
  [0.62, [0x4d, 0xbc, 0x88]],
  [1, [0x2f, 0x8f, 0x61]],
];
export const LEG = [0xff, 0xff, 0xff];
export const DASH = [0x51, 0x94, 0xec];

// [x1, y1, x2, y2, half stroke width], round caps.
const LEGS = [
  [10.5, 23.75, 14.4, 8.2, 1],
  [21.5, 23.75, 17.6, 8.2, 1],
];
const DASHES = [
  [16, 19.75, 16, 22.75, 1.2],
  [16, 14.25, 16, 16.25, 0.85],
  [16, 9.9, 16, 11.1, 0.55],
];
/** The mark's ink height as a share of the tile: 17.55 / 32. */
export const MARK_SHARE = (23.75 + 1 - (8.2 - 1)) / 32;

export function gradientAt(t) {
  t = Math.max(0, Math.min(1, t));
  for (let i = 1; i < STOPS.length; i++) {
    const [t1, c1] = STOPS[i];
    if (t <= t1) {
      const [t0, c0] = STOPS[i - 1];
      const k = (t - t0) / (t1 - t0);
      return [0, 1, 2].map((j) => c0[j] + (c1[j] - c0[j]) * k);
    }
  }
  return STOPS[STOPS.length - 1][1];
}

function onSeg(px, py, [x1, y1, x2, y2, half]) {
  const dx = x2 - x1,
    dy = y2 - y1;
  const len2 = dx * dx + dy * dy || 1;
  let t = ((px - x1) * dx + (py - y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy)) <= half;
}

function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, "latin1"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

/** RGBA (4 channels, colour type 6) or RGB with no alpha (3, type 2). */
export function encodePng(width, height, pixels, channels) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = channels === 4 ? 6 : 2;
  const stride = width * channels;
  const raw = Buffer.alloc(height * (stride + 1));
  for (let y = 0; y < height; y++) pixels.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function insideShape(dx, dy, half, shape, radius) {
  dx = Math.abs(dx);
  dy = Math.abs(dy);
  if (dx > half || dy > half) return false;
  if (shape === "circle") return Math.hypot(dx, dy) <= half;
  const r = shape === "rounded" ? radius * half * 2 : 0;
  const ix = dx - (half - r),
    iy = dy - (half - r);
  return ix <= 0 || iy <= 0 || Math.hypot(ix, iy) <= r;
}

/**
 * Render a centred icon or splash as PNG bytes.
 *
 * - `width`, `height` (defaults to width): canvas px.
 * - `canvas`: RGB behind everything, or null for transparent.
 * - `tile`: `{ size, shape: "rounded"|"circle"|"square", radius? }` px, filled
 *   with the brand gradient; null for no tile. `gradientSize` (default the
 *   tile size) is the centred square the gradient runs across, for layers
 *   the launcher crops (an adaptive background shows only its inner 72dp).
 * - `markBox`: px size of the 32-unit design the mark is drawn in, i.e. the
 *   tile the mark belongs to; null for no mark.
 * - `leg`/`dash`: stroke colours (white/blue by default).
 * - `alpha`: false writes RGB with no alpha channel (needs an opaque result).
 * - `ss`: supersamples per axis, for anti-aliased edges.
 */
export function render({
  width,
  height = width,
  canvas = null,
  tile = null,
  gradientSize = tile?.size,
  markBox = null,
  leg = LEG,
  dash = DASH,
  alpha = true,
  ss = 4,
}) {
  const channels = alpha ? 4 : 3;
  const out = Buffer.alloc(width * height * channels);
  const cx = width / 2,
    cy = height / 2;
  // Sample only where the tile or mark can be; elsewhere is plain canvas.
  const reach = Math.max(tile ? tile.size / 2 : 0, markBox ? markBox / 2 : 0) + 2;
  const full = tile && tile.size >= Math.max(width, height);
  const segs = markBox
    ? [...LEGS.map((s) => [s, leg]), ...DASHES.map((s) => [s, dash])]
    : [];
  const n = ss * ss;

  for (let py = 0; py < height; py++) {
    for (let px = 0; px < width; px++) {
      let r = 0,
        g = 0,
        b = 0,
        a = 0;
      const far = !full && (Math.abs(px + 0.5 - cx) > reach || Math.abs(py + 0.5 - cy) > reach);
      if (far) {
        if (canvas) [r, g, b, a] = [canvas[0] * n, canvas[1] * n, canvas[2] * n, n];
      } else {
        for (let sy = 0; sy < ss; sy++) {
          for (let sx = 0; sx < ss; sx++) {
            const dx = px + (sx + 0.5) / ss - cx,
              dy = py + (sy + 0.5) / ss - cy;
            let col = canvas;
            if (tile && insideShape(dx, dy, tile.size / 2, tile.shape, tile.radius ?? TILE_RADIUS)) {
              col = gradientAt((dx + dy) / (2 * gradientSize) + 0.5);
            }
            if (markBox) {
              const ux = (dx / markBox) * 32 + 16,
                uy = (dy / markBox) * 32 + 16;
              for (const [seg, c] of segs) if (onSeg(ux, uy, seg)) col = c;
            }
            if (col) {
              r += col[0];
              g += col[1];
              b += col[2];
              a += 1;
            }
          }
        }
      }
      const i = (py * width + px) * channels;
      if (a > 0) {
        out[i] = Math.round(r / a);
        out[i + 1] = Math.round(g / a);
        out[i + 2] = Math.round(b / a);
      }
      if (alpha) out[i + 3] = Math.round((a / n) * 255);
      else if (a < n) throw new Error("render: alpha=false but the image has transparent pixels");
    }
  }
  return encodePng(width, height, out, channels);
}
