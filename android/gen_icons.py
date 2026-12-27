#!/usr/bin/env python3
"""Generate crisp mipmap launcher icons for Strait of Fire — DDG Survival."""
import math
import os
from PIL import Image, ImageDraw

BASE = "/home/antigravity/strait-of-fire/android/res"
SIZES = {
    "mipmap-mdpi": 48,
    "mipmap-hdpi": 72,
    "mipmap-xhdpi": 96,
    "mipmap-xxhdpi": 144,
    "mipmap-xxxhdpi": 192,
}

def make_icon(size: int) -> Image.Image:
    s = size * 4  # 4x supersample for crisp anti-aliasing
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    # Rounded icon backdrop gradient (fiery Hormuz sunset -> stormy navy sea)
    bg = Image.new("RGBA", (s, s), (7, 18, 31, 255))
    bd = ImageDraw.Draw(bg)
    horizon = int(s * 0.58)
    for y in range(horizon):
        t = y / max(1, horizon)
        r = int(16 + (235 - 16) * (t ** 1.8))
        g = int(24 + (110 - 24) * (t ** 1.6))
        b = int(52 + (42 - 52) * t)
        bd.line([(0, y), (s, y)], fill=(r, g, b, 255))
    for y in range(horizon, s):
        t = (y - horizon) / max(1, s - horizon)
        r = int(22 - 14 * t)
        g = int(54 - 30 * t)
        b = int(84 - 46 * t)
        bd.line([(0, y), (s, y)], fill=(r, g, b, 255))

    # Glowing low sun disc
    sun_r = int(s * 0.16)
    cx, cy = int(s * 0.5), horizon
    bd.ellipse([cx - sun_r, cy - sun_r, cx + sun_r, cy + sun_r], fill=(255, 198, 92, 235))

    # Stylized DDG destroyer silhouette
    hull = [
        (int(s * 0.10), int(s * 0.62)),
        (int(s * 0.90), int(s * 0.60)),
        (int(s * 0.80), int(s * 0.72)),
        (int(s * 0.18), int(s * 0.72)),
    ]
    bd.polygon(hull, fill=(38, 49, 60, 255))
    super_s = [
        (int(s * 0.28), int(s * 0.61)),
        (int(s * 0.34), int(s * 0.45)),
        (int(s * 0.50), int(s * 0.45)),
        (int(s * 0.56), int(s * 0.52)),
        (int(s * 0.67), int(s * 0.52)),
        (int(s * 0.71), int(s * 0.61)),
    ]
    bd.polygon(super_s, fill=(52, 66, 78, 255))
    # Mast
    bd.polygon([
        (int(s * 0.41), int(s * 0.45)),
        (int(s * 0.43), int(s * 0.24)),
        (int(s * 0.46), int(s * 0.45)),
    ], fill=(32, 42, 52, 255))
    # Radar bar
    bd.rectangle([int(s * 0.37), int(s * 0.29), int(s * 0.50), int(s * 0.31)], fill=(235, 242, 248, 255))

    # Tracer streaks shooting skyward
    bd.line([(int(s * 0.63), int(s * 0.54)), (int(s * 0.86), int(s * 0.22))], fill=(255, 224, 96, 255), width=max(2, s // 55))
    bd.line([(int(s * 0.24), int(s * 0.57)), (int(s * 0.12), int(s * 0.28))], fill=(255, 160, 56, 240), width=max(2, s // 70))

    # White ocean wake
    bd.line([(int(s * 0.14), int(s * 0.74)), (int(s * 0.88), int(s * 0.74))], fill=(185, 224, 245, 210), width=max(2, s // 55))

    # Amber crosshair ring framing the icon
    pad = int(s * 0.10)
    w = max(3, s // 34)
    bd.ellipse([pad, pad, s - pad, s - pad], outline=(245, 158, 11, 225), width=w)
    # Four reticle ticks
    bd.line([(cx, pad - w), (cx, pad + int(s * 0.08))], fill=(255, 209, 102, 255), width=w)
    bd.line([(cx, s - pad - int(s * 0.08)), (cx, s - pad + w)], fill=(255, 209, 102, 255), width=w)
    bd.line([(pad - w, s // 2), (pad + int(s * 0.08), s // 2)], fill=(255, 209, 102, 255), width=w)
    bd.line([(s - pad - int(s * 0.08), s // 2), (s - pad + w, s // 2)], fill=(255, 209, 102, 255), width=w)

    # Rounded mask
    mask = Image.new("L", (s, s), 0)
    md = ImageDraw.Draw(mask)
    md.rounded_rectangle([0, 0, s - 1, s - 1], radius=int(s * 0.20), fill=255)
    img.paste(bg, (0, 0), mask)
    return img.resize((size, size), Image.Resampling.LANCZOS)

for folder, sz in SIZES.items():
    out = os.path.join(BASE, folder, "ic_launcher.png")
    make_icon(sz).save(out, "PNG")
    print(f"Generated {out} ({sz}x{sz})")
