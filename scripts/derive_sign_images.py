#!/usr/bin/env python3
"""
Fix two pictures the manual does not give us, using its own artwork.

1. Speed limit. The manual never draws one by itself. Its one red-ring limit is
   the upper half of regulatory-020-04 ("60 km/h, motorcycles only"), so this
   cuts out the disc, drops the motorcycle plate and adds the result to the sign
   catalogue. No pixel inside the ring is changed.
2. Steady robots. The manual draws the red, amber and green signals identically,
   with all three lamps lit, and tells them apart only in the caption. Beside
   "steady red" that is a wrong picture, so this darkens the two lamps that are
   off.

Run it after extract_signs.py, which rewrites the pictures and the catalogue,
and then run gen-sign-dimensions.mjs, sign-redirects.mjs and
gen-content-meta.mjs. Running it twice is safe.

Usage:
    python3 scripts/derive_sign_images.py
"""
import json
import os

from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CATALOG = os.path.join(ROOT, "src", "lib", "content", "signs.catalog.json")
SIGNS = os.path.join(ROOT, "public", "signs", "regulatory")


def expect_size(image: Image.Image, size: tuple, name: str) -> None:
    """The coordinates below were measured on these crops, at this size."""
    if image.size != size:
        raise SystemExit(f"{name} is {image.size}, not {size}: measure it again")


# ── 1. Speed limit ───────────────────────────────────────────────────────────

SPEED_LIMIT_ID = "regulatory-020-04-disc"
# The ring in the 290x481 source crop: centre and outer radius, in pixels.
RING_X, RING_Y, RING_RADIUS = 144.5, 145.5, 126.0
MARGIN = 6
MASK_SCALE = 8  # supersampling, for a smooth edge


def cut_speed_limit() -> None:
    src = Image.open(os.path.join(SIGNS, "regulatory-020-04.png")).convert("RGB")
    expect_size(src, (290, 481), "regulatory-020-04.png")
    side = int(2 * (RING_RADIUS + MARGIN))
    left, top = round(RING_X - side / 2), round(RING_Y - side / 2)
    disc = src.crop((left, top, left + side, top + side))
    big = Image.new("L", (side * MASK_SCALE, side * MASK_SCALE), 0)
    cx, cy = (RING_X + 0.5 - left) * MASK_SCALE, (RING_Y + 0.5 - top) * MASK_SCALE
    r = RING_RADIUS * MASK_SCALE
    ImageDraw.Draw(big).ellipse((cx - r, cy - r, cx + r, cy + r), fill=255)
    mask = big.resize((side, side), Image.LANCZOS)
    image = Image.composite(disc, Image.new("RGB", disc.size, "white"), mask)
    image.save(os.path.join(SIGNS, f"{SPEED_LIMIT_ID}.png"), optimize=True)

    with open(CATALOG, encoding="utf-8") as f:
        catalog = [s for s in json.load(f) if s["id"] != SPEED_LIMIT_ID]
    entry = {
        "id": SPEED_LIMIT_ID,
        "category": "regulatory",
        "subcategory": "Prohibition Signs",
        "autoName": "Speed limit",
        "meaning": "Speed limit in km/h.",
        "image": f"/signs/regulatory/{SPEED_LIMIT_ID}.png",
        "page": 20,
        "w": image.width,
        "h": image.height,
    }
    # First of the prohibition signs: it is the one a driver meets most.
    first = next(i for i, s in enumerate(catalog) if s["subcategory"] == "Prohibition Signs")
    catalog.insert(first, entry)
    with open(CATALOG, "w", encoding="utf-8") as f:
        json.dump(catalog, f, ensure_ascii=False, indent=2)
    print(f"{SPEED_LIMIT_ID}.png: {image.width}x{image.height}; catalogue: {len(catalog)} signs")


# ── 2. Steady robots ─────────────────────────────────────────────────────────

ROBOT_SIZE = (240, 481)
# Lamp name -> (first row, last row, printed colour).
LAMPS = {
    "red": (60, 175, (224, 30, 37)),
    "amber": (180, 300, (246, 235, 18)),
    "green": (300, 420, (105, 189, 69)),
}
ROBOTS = {"regulatory-022-01": "red", "regulatory-022-03": "amber", "regulatory-022-04": "green"}
UNLIT = (58, 58, 62)


def darken(pixel: tuple, colour: tuple) -> tuple:
    """Swap the lamp colour for UNLIT, keeping the smoothed edge to the white ring."""
    channel = min(range(3), key=lambda c: colour[c])  # where colour and white differ most
    if max(pixel) - min(pixel) < 12:
        return pixel  # grey, black or white: not lamp
    share = min(1.0, max(0.0, (255 - pixel[channel]) / (255 - colour[channel])))
    return tuple(round(UNLIT[c] * share + 255 * (1 - share)) for c in range(3))


def light_one_lamp(sign_id: str, lit: str) -> None:
    path = os.path.join(SIGNS, f"{sign_id}.png")
    image = Image.open(path).convert("RGB")
    expect_size(image, ROBOT_SIZE, f"{sign_id}.png")
    px = image.load()
    for lamp, (y0, y1, colour) in LAMPS.items():
        if lamp == lit:
            continue
        for y in range(y0, y1):
            for x in range(60, 180):
                px[x, y] = darken(px[x, y], colour)
    image.save(path, optimize=True)
    print(f"{sign_id}.png: only the {lit} lamp is lit")


if __name__ == "__main__":
    cut_speed_limit()
    for robot, lamp in ROBOTS.items():
        light_one_lamp(robot, lamp)
