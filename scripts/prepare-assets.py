"""Prepare DocuChat launcher/splash assets from the approved logo.

The approved logo is a raster PNG on white. This script removes only the
near-white background and crops the symbol, keeping the navy/coral artwork
pixel-faithful (no redraw). Run: python3 scripts/prepare-assets.py
"""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "assets/images/docuchat-logo.png"
OUT = ROOT / "assets/images"

NAVY = (11, 32, 71, 255)
CORAL = (255, 86, 66, 255)


def strip_white(img: Image.Image) -> Image.Image:
    img = img.convert("RGBA")
    data = []
    for r, g, b, a in img.getdata():
        # Keep the white linework inside the symbol: only remove white that is
        # connected to the outside border (flood fill below).
        data.append((r, g, b, a))
    out = Image.new("RGBA", img.size)
    out.putdata(data)
    return out


def remove_outer_white(img: Image.Image) -> Image.Image:
    """Flood fill from borders: pixels near white with alpha -> 0."""
    img = img.convert("RGBA")
    w, h = img.size
    px = img.load()
    from collections import deque
    q = deque()
    for x in range(w):
        q.append((x, 0)); q.append((x, h - 1))
    for y in range(h):
        q.append((0, y)); q.append((w - 1, y))
    visited = bytearray(w * h)
    while q:
        x, y = q.popleft()
        if x < 0 or y < 0 or x >= w or y >= h:
            continue
        i = y * w + x
        if visited[i]:
            continue
        visited[i] = 1
        r, g, b, a = px[x, y]
        if r > 245 and g > 245 and b > 245:
            px[x, y] = (r, g, b, 0)
            q.extend(((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)))
    return img


def fit(img: Image.Image, size: int, scale: float = 1.0) -> Image.Image:
    img = img.copy()
    target = int(size * scale)
    img.thumbnail((target, target), Image.LANCZOS)
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    canvas.alpha_composite(img, ((size - img.width) // 2, (size - img.height) // 2))
    return canvas


def main() -> None:
    logo = Image.open(SRC)
    print("source logo size:", logo.size)
    # Crop only the symbol (exclude the wordmark) using proportions of the
    # approved artwork; this keeps the exact navy/coral shapes.
    w, h = logo.size
    crop = logo.crop((int(w * 0.23), int(h * 0.12), int(w * 0.81), int(h * 0.72)))
    symbol = remove_outer_white(crop)
    bbox = symbol.getbbox()
    if bbox:
        symbol = symbol.crop(bbox)

    fit(symbol, 1024, 0.92).save(OUT / "splash-icon.png")
    fit(symbol, 1024, 0.62).save(OUT / "adaptive-icon.png")

    # Launcher icon: navy rounded square background with the coral/navy mark on
    # top. The background colour is also used for the adaptive icon.
    icon = Image.new("RGBA", (1024, 1024), (0, 0, 0, 0))
    from PIL import ImageDraw
    d = ImageDraw.Draw(icon)
    d.rounded_rectangle((0, 0, 1023, 1023), radius=230, fill=NAVY)
    mark = fit(symbol, 1024, 0.66)
    # Navy inside the document would vanish on navy; place a coral tonal disc
    # behind the mark for contrast without altering the artwork.
    d.ellipse((160, 160, 864, 864), fill=(234, 91, 71, 70))
    icon.alpha_composite(mark)
    icon.save(OUT / "icon.png")

    fit(symbol, 48, 0.95).save(OUT / "favicon.png")
    # Full logo with transparent background for splash/onboarding headers.
    full = remove_outer_white(logo)
    full.save(OUT / "docuchat-logo-transparent.png")
    print("generated icon, adaptive-icon, splash-icon, favicon, logo-transparent")


if __name__ == "__main__":
    main()
