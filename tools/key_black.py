"""Turn ComfyUI renders on black into transparent WebP sprites.

Usage: python tools/key_black.py assets/raw assets [contact.png]

Alpha comes from brightness (black -> transparent), colours are un-premultiplied
so edges don't go grey, and each sprite is trimmed to its content and resized.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

# name -> (max size in px, keyed?)
SPEC = {
    "sun": (1400, True), "mercury": (700, True), "venus": (800, True),
    "earth": (900, True), "moon": (360, True), "mars": (800, True),
    "jupiter": (1200, True), "saturn": (1400, True), "uranus": (900, True),
    "neptune": (900, True), "asteroid-1": (420, True), "asteroid-2": (420, True),
    "asteroid-3": (420, True), "satellite": (360, True), "station": (360, True),
    "probe": (800, True), "comet": (900, True), "nebula": (1600, False),
}

LO, HI = 10, 46  # brightness (0-255) mapped to alpha 0..1


def key(img: Image.Image) -> Image.Image:
    a = np.asarray(img.convert("RGB")).astype(np.float32)
    lum = a.max(axis=2)
    alpha = np.clip((lum - LO) / (HI - LO), 0, 1)
    # un-premultiply against black for the soft edge
    safe = np.maximum(alpha, 1e-3)[..., None]
    rgb = a + (np.clip(a / safe, 0, 255) - a) * 0.6  # partial, so noise doesn't bloom
    out = np.dstack([np.clip(rgb, 0, 255), alpha * 255]).astype(np.uint8)
    im = Image.fromarray(out, "RGBA")
    bbox = im.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()
    if bbox:
        pad = 8
        l, t, r, b = bbox
        im = im.crop((max(0, l - pad), max(0, t - pad), min(im.width, r + pad), min(im.height, b + pad)))
    return im


def main(src: str, dst: str, contact: str | None = None) -> None:
    src_p, dst_p = Path(src), Path(dst)
    thumbs = []
    for name, (size, keyed) in SPEC.items():
        f = src_p / f"{name}.png"
        if not f.exists():
            print("missing", f)
            continue
        im = Image.open(f)
        im = key(im) if keyed else im.convert("RGB")
        im.thumbnail((size, size), Image.LANCZOS)
        out = dst_p / f"{name}.webp"
        im.save(out, "WEBP", quality=84, method=6)
        print(f"{out.name}: {im.size} {out.stat().st_size // 1024} KB")
        thumbs.append((name, im))

    if contact:
        cell = 220
        cols = 6
        rows = (len(thumbs) + cols - 1) // cols
        sheet = Image.new("RGB", (cols * cell, rows * cell), (40, 0, 60))
        for i, (name, im) in enumerate(thumbs):
            t = im.copy()
            t.thumbnail((cell - 10, cell - 10))
            x, y = (i % cols) * cell + 5, (i // cols) * cell + 5
            sheet.paste(t, (x, y), t if t.mode == "RGBA" else None)
        sheet.save(contact)


if __name__ == "__main__":
    main(*sys.argv[1:])
