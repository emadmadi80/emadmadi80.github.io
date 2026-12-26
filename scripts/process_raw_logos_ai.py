#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
MASROOF — AI Screenshot-to-Logo Processor (128x128 Transparent PNG)
Reads uncropped screenshots from `raw_logos/` (e.g., Instagram profile screenshots),
removes background using AI (`rembg` if installed, with smart flood-fill/contour fallback),
detects & crops the central logo/avatar bounding box, pads to square, resizes to 128x128,
and saves into `assets/logos/<slug>.png`.
"""

import argparse
import os
import re
import sys
from pathlib import Path
from collections import deque

import numpy as np
from PIL import Image, ImageOps

try:
    from rembg import remove as rembg_remove  # type: ignore
    HAS_REMBG = True
except Exception:
    HAS_REMBG = False

SUPPORTED_EXTS = {".png", ".jpg", ".jpeg", ".webp", ".bmp"}


def slugify_name(filename: str) -> str:
    stem = Path(filename).stem.lower().strip()
    stem = re.sub(r"^(screenshot|img|photo|scr|ig|insta)[_-]*", "", stem)
    stem = re.sub(r"[^a-z0-9؀-ۿ]+", "_", stem).strip("_")
    return stem or "logo"


def remove_bg_ai(img: Image.Image) -> Image.Image:
    rgba = img.convert("RGBA")
    if HAS_REMBG:
        try:
            out = rembg_remove(rgba)
            if isinstance(out, Image.Image):
                return out.convert("RGBA")
        except Exception:
            pass

    # Fallback: flood-fill background removal from corners using color tolerance
    arr = np.array(rgba, dtype=np.uint8)
    h, w, _ = arr.shape
    rgb = arr[:, :, :3].astype(np.int16)

    corners = [
        rgb[0, 0], rgb[0, w - 1], rgb[h - 1, 0], rgb[h - 1, w - 1],
        rgb[h // 2, 0], rgb[h // 2, w - 1]
    ]
    bg_color = np.median(np.array(corners), axis=0)

    tol = 28.0
    dist = np.linalg.norm(rgb - bg_color, axis=2)
    bg_mask = np.zeros((h, w), dtype=bool)
    visited = np.zeros((h, w), dtype=bool)
    q = deque()

    for x in range(w):
        if dist[0, x] <= tol:
            q.append((0, x)); visited[0, x] = True
        if dist[h - 1, x] <= tol:
            q.append((h - 1, x)); visited[h - 1, x] = True
    for y in range(h):
        if dist[y, 0] <= tol:
            q.append((y, 0)); visited[y, 0] = True
        if dist[y, w - 1] <= tol:
            q.append((y, w - 1)); visited[y, w - 1] = True

    while q:
        y, x = q.popleft()
        bg_mask[y, x] = True
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx]:
                visited[ny, nx] = True
                if dist[ny, nx] <= tol:
                    q.append((ny, nx))

    alpha = arr[:, :, 3].copy()
    alpha[bg_mask] = 0
    arr[:, :, 3] = alpha
    return Image.fromarray(arr, mode="RGBA")


def crop_logo_region(rgba: Image.Image) -> Image.Image:
    arr = np.array(rgba, dtype=np.uint8)
    alpha = arr[:, :, 3]
    h, w = alpha.shape

    ys, xs = np.where(alpha > 20)
    if len(xs) == 0 or len(ys) == 0:
        # Screenshot fallback: take central square region where profile avatar usually sits
        side = min(h, w)
        top = max(0, int(h * 0.18))
        if top + side > h:
            top = (h - side) // 2
        left = (w - side) // 2
        return rgba.crop((left, top, left + side, top + side))

    x0, x1 = int(xs.min()), int(xs.max()) + 1
    y0, y1 = int(ys.min()), int(ys.max()) + 1

    # Guard against full-frame UI borders: prefer central dense component if near edges
    box_w, box_h = x1 - x0, y1 - y0
    if box_w > w * 0.92 and box_h > h * 0.92:
        side = int(min(h, w) * 0.65)
        cx, cy = w // 2, int(h * 0.35)
        x0 = max(0, cx - side // 2)
        y0 = max(0, cy - side // 2)
        x1 = min(w, x0 + side)
        y1 = min(h, y0 + side)

    pad_x = max(2, int((x1 - x0) * 0.08))
    pad_y = max(2, int((y1 - y0) * 0.08))
    x0 = max(0, x0 - pad_x)
    y0 = max(0, y0 - pad_y)
    x1 = min(w, x1 + pad_x)
    y1 = min(h, y1 + pad_y)
    return rgba.crop((x0, y0, x1, y1))


def to_128_transparent(img: Image.Image, size: int = 128, pad_ratio: float = 0.10) -> Image.Image:
    cleaned = remove_bg_ai(img)
    cropped = crop_logo_region(cleaned)

    target_box = max(1, int(size * (1.0 - 2.0 * pad_ratio)))
    cw, ch = cropped.size
    scale = min(target_box / max(1, cw), target_box / max(1, ch))
    nw = max(1, int(round(cw * scale)))
    nh = max(1, int(round(ch * scale)))

    resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    ox = (size - nw) // 2
    oy = (size - nh) // 2
    canvas.paste(resized, (ox, oy), resized)
    return canvas


def main() -> int:
    parser = argparse.ArgumentParser(description="Process raw screenshots into 128x128 transparent logos.")
    parser.add_argument("--input-dir", default="raw_logos", help="Folder containing raw screenshots")
    parser.add_argument("--output-dir", default="assets/logos", help="Output folder for 128x128 PNG logos")
    parser.add_argument("--size", type=int, default=128, help="Output square dimension (default: 128)")
    args = parser.parse_args()

    in_dir = Path(args.input_dir)
    out_dir = Path(args.output_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    if not in_dir.exists():
        print(f"[INFO] Input directory '{in_dir}' does not exist. Nothing to process.")
        return 0

    files = [p for p in sorted(in_dir.rglob("*")) if p.is_file() and p.suffix.lower() in SUPPORTED_EXTS]
    if not files:
        print(f"[INFO] No supported images found in '{in_dir}'.")
        return 0

    ok = 0
    for src in files:
        try:
            with Image.open(src) as im:
                im = ImageOps.exif_transpose(im)
                logo_128 = to_128_transparent(im, size=args.size)
                slug = slugify_name(src.name)
                dst = out_dir / f"{slug}.png"
                logo_128.save(dst, format="PNG", optimize=True)
                ok += 1
                print(f"[OK] {src.name} -> {dst}")
        except Exception as exc:
            print(f"[WARN] Failed on {src.name}: {exc}", file=sys.stderr)

    print(f"[DONE] Processed {ok}/{len(files)} logos into {out_dir}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
