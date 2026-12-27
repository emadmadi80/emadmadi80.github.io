#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
MASROOF — 7-Tier Brand Logo Fetcher, Quality Gate & 128x128 Transparent PNG Processor (v2.0)
============================================================================================
Additive-only guarantee:
  - Existing valid PNGs in `assets/logos/` are NEVER overwritten unless `--force` is passed.

7-Tier Discovery & Extraction Pipeline:
  Tier 1: Wikidata Official Logo (P8972 / P154 / explicit wikidata_qid) & Wikipedia infoboxes.
  Tier 2: Official company websites (JSON-LD Organization.logo, <header> logo <img>, apple-touch-icon).
  Tier 3: High-res Domain Logo Aggregators (Unavatar, Google gstatic 256px, Google s2 128px, DuckDuckGo).
  Tier 4: Facebook Graph Public Avatar (`graph.facebook.com/{handle}/picture?type=large&width=256&height=256`)
          with silhouette/placeholder rejection.
  Tier 5: Instagram & Snapchat Public Profiles (`unavatar.io/instagram/{handle}`, Snapchat `/add/{handle}` og:image).
  Tier 6: Delivery Platforms (elmenus / Talabat) & Bing Square Logo Search for local/popular Egyptian shops
          that have no website, guarded by a strict Visual Logo Quality Gate (rejects food photos & wide banners).
  Tier 7: AI / Multi-Corner Background Removal (`rembg` if installed, else anti-aliased flood-fill) -> 128x128 RGBA PNG,
          interactive `preview_logos.html` review dashboard, ZIP packaging, and `masroof-config.v1.js` registration.
"""

import argparse
import concurrent.futures
import html
import io
import json
import os
import re
import ssl
import sys
import time
import urllib.parse
import urllib.request
import zipfile
from collections import deque

try:
    from PIL import Image, ImageDraw, ImageStat
except ImportError:
    print("ERROR: Pillow is required. Install with: pip install pillow", file=sys.stderr)
    sys.exit(1)

try:
    import cairosvg
    HAS_CAIROSVG = True
except Exception:
    HAS_CAIROSVG = False

try:
    from rembg import remove as rembg_remove
    HAS_REMBG = True
except Exception:
    HAS_REMBG = False

WIKI_UA = "MasroofOfficialLogoFetcher/2.0 (https://github.com; contact@example.com) Python-urllib/3"
BROWSER_UA = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
)

SSL_STRICT = ssl.create_default_context()
SSL_LENIENT = ssl.create_default_context()
SSL_LENIENT.check_hostname = False
SSL_LENIENT.verify_mode = ssl.CERT_NONE

REJECT_URL_WORDS = (
    "visa", "mastercard", "meeza-card", "pci-dss", "google-play", "app-store",
    "appstore", "playstore", "whatsapp", "facebook.com/tr", "pixel", "banner",
    "slider", "placeholder", "1x1", "spacer", "loader", "spinner", "default_profile",
    "silhouette", "safe_image.php", "sharer.php", "cover_photo", "food-item", "dish"
)


def http_get_full(url: str, timeout: float = 9.0, wiki: bool = False, accept: str = "*/*", referer: str = "") -> tuple:
    headers = {
        "User-Agent": WIKI_UA if wiki else BROWSER_UA,
        "Accept": accept,
        "Accept-Language": "en-US,en;q=0.9,ar;q=0.8",
    }
    if referer:
        headers["Referer"] = referer
    req = urllib.request.Request(url, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=timeout, context=SSL_STRICT) as resp:
            return resp.read(), resp.headers.get("Content-Type", ""), resp.geturl()
    except ssl.SSLError:
        if wiki:
            raise
        with urllib.request.urlopen(req, timeout=timeout, context=SSL_LENIENT) as resp:
            return resp.read(), resp.headers.get("Content-Type", ""), resp.geturl()


def http_get(url: str, timeout: float = 9.0, wiki: bool = False, accept: str = "*/*") -> tuple:
    raw, ct, _ = http_get_full(url, timeout=timeout, wiki=wiki, accept=accept)
    return raw, ct


def maybe_rasterize_svg(raw: bytes, content_type: str, url: str) -> bytes:
    head = raw[:400].lstrip().lower()
    is_svg = (
        "image/svg" in (content_type or "").lower()
        or url.lower().split("?")[0].endswith(".svg")
        or head.startswith(b"<svg")
        or (head.startswith(b"<?xml") and b"<svg" in head)
    )
    if not is_svg:
        return raw
    if not HAS_CAIROSVG:
        raise ValueError("SVG requires cairosvg (pip install cairosvg)")
    return cairosvg.svg2png(bytestring=raw, output_width=256, output_height=256)


def check_visual_logo_quality(im: Image.Image, strict_photo_filter: bool = False) -> None:
    rgba = im.convert("RGBA")
    w, h = rgba.size
    ratio = w / float(max(1, h))
    if strict_photo_filter and (ratio > 1.85 or ratio < 0.54):
        raise ValueError(f"Rejected non-square banner/photo aspect ratio ({w}x{h})")

    small = rgba.resize((64, 64), Image.Resampling.BILINEAR)
    spx = list(small.getdata())
    opaque = [p for p in spx if p[3] > 30]
    if len(opaque) < 60:
        raise ValueError("Image is almost completely empty/transparent")

    rs = [p[0] for p in opaque]
    gs = [p[1] for p in opaque]
    bs = [p[2] for p in opaque]
    span = max(max(rs) - min(rs), max(gs) - min(gs), max(bs) - min(bs))
    if span < 12:
        raise ValueError("Blank or single-flat-color placeholder")

    if strict_photo_filter:
        has_alpha = sum(1 for p in spx if p[3] < 200) > (len(spx) * 0.08)
        if not has_alpha:
            rgb_small = small.convert("RGB")
            q_im = rgb_small.quantize(colors=32, method=Image.Quantize.MEDIANCUT)
            hist = sorted(q_im.histogram()[:32], reverse=True)
            top6_share = sum(hist[:6]) / float(max(1, sum(hist)))

            q_px = q_im.load()
            border_vals = []
            for i in range(64):
                border_vals.extend([q_px[i, 0], q_px[i, 63], q_px[0, i], q_px[63, i]])
            counts = {}
            for v in border_vals:
                counts[v] = counts.get(v, 0) + 1
            dominant_border_share = max(counts.values()) / float(len(border_vals))

            if top6_share < 0.56 and dominant_border_share < 0.34:
                raise ValueError(
                    f"Rejected likely photograph (top6_colors={top6_share:.2f}, border_uniformity={dominant_border_share:.2f})"
                )


def normalize_to_128_transparent_png(
    raw_bytes: bytes,
    content_type: str = "",
    url: str = "",
    min_dim: int = 32,
    strict_photo_filter: bool = False,
    use_ai_rembg: bool = False,
) -> bytes:
    raw_bytes = maybe_rasterize_svg(raw_bytes, content_type, url)
    im = Image.open(io.BytesIO(raw_bytes))
    if getattr(im, "format", "") == "ICO" and hasattr(im, "ico"):
        sizes = im.ico.sizes()
        if sizes:
            best_sz = max(sizes, key=lambda s: s[0] * s[1])
            im = im.ico.getimage(best_sz)
    im = im.convert("RGBA")
    w, h = im.size
    if w < min_dim or h < min_dim:
        raise ValueError(f"Image too small ({w}x{h} < {min_dim})")

    ratio = w / float(h)
    if ratio > 6.5 or ratio < 0.16:
        raise ValueError(f"Extreme aspect ratio ({w}x{h})")

    check_visual_logo_quality(im, strict_photo_filter=strict_photo_filter)

    if max(w, h) > 400:
        scale = 400.0 / max(w, h)
        im = im.resize((max(1, int(round(w * scale))), max(1, int(round(h * scale)))), Image.Resampling.LANCZOS)
        w, h = im.size

    px = im.load()
    corners = [px[0, 0], px[w - 1, 0], px[0, h - 1], px[w - 1, h - 1]]
    has_existing_transparency = any(c[3] < 200 for c in corners)
    if not has_existing_transparency:
        for sx in range(0, w, max(1, w // 16)):
            if px[sx, 0][3] < 200 or px[sx, h - 1][3] < 200:
                has_existing_transparency = True
                break

    was_full_bleed_colored = False
    if not has_existing_transparency:
        light_corners = [
            c for c in corners
            if c[3] >= 235 and c[0] >= 228 and c[1] >= 228 and c[2] >= 228 and (max(c[:3]) - min(c[:3]) <= 20)
        ]
        if len(light_corners) >= 3:
            bg_r = sum(c[0] for c in light_corners) // len(light_corners)
            bg_g = sum(c[1] for c in light_corners) // len(light_corners)
            bg_b = sum(c[2] for c in light_corners) // len(light_corners)

            def dist_bg(r, g, b):
                return max(abs(r - bg_r), abs(g - bg_g), abs(b - bg_b))

            visited = bytearray(w * h)
            q = deque()
            for bx in range(w):
                for by in (0, h - 1):
                    idx = by * w + bx
                    if not visited[idx] and dist_bg(*px[bx, by][:3]) <= 24:
                        visited[idx] = 1
                        q.append((bx, by))
            for by in range(h):
                for bx in (0, w - 1):
                    idx = by * w + bx
                    if not visited[idx] and dist_bg(*px[bx, by][:3]) <= 24:
                        visited[idx] = 1
                        q.append((bx, by))

            while q:
                cx, cy = q.popleft()
                for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                    if 0 <= nx < w and 0 <= ny < h:
                        nidx = ny * w + nx
                        if not visited[nidx]:
                            d = dist_bg(*px[nx, ny][:3])
                            if d <= 22:
                                visited[nidx] = 1
                                q.append((nx, ny))
                            elif d <= 42:
                                visited[nidx] = 2

            for y in range(h):
                row_off = y * w
                for x in range(w):
                    v = visited[row_off + x]
                    if v == 1:
                        px[x, y] = (0, 0, 0, 0)
                    elif v == 2:
                        r, g, b, a = px[x, y]
                        d = dist_bg(r, g, b)
                        new_a = int(round(a * max(0.0, min(1.0, (d - 18.0) / 26.0))))
                        px[x, y] = (r, g, b, new_a)
        elif use_ai_rembg and HAS_REMBG:
            try:
                ai_im = rembg_remove(im)
                if isinstance(ai_im, Image.Image):
                    im = ai_im.convert("RGBA")
                    w, h = im.size
                else:
                    was_full_bleed_colored = True
            except Exception:
                was_full_bleed_colored = True
        else:
            was_full_bleed_colored = True

    alpha_band = im.getchannel("A")
    mask_trim = alpha_band.point(lambda a: 255 if a > 10 else 0)
    bbox = mask_trim.getbbox()
    if not bbox:
        raise ValueError("Empty transparent image")

    cropped = im.crop(bbox)
    cw, ch = cropped.size

    canvas = Image.new("RGBA", (128, 128), (0, 0, 0, 0))
    target_box = 114 if was_full_bleed_colored else 112
    scale = min(target_box / float(cw), target_box / float(ch))
    nw = max(1, int(round(cw * scale)))
    nh = max(1, int(round(ch * scale)))
    resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)

    if was_full_bleed_colored and abs(nw - nh) <= 14:
        m4 = Image.new("L", (nw * 4, nh * 4), 0)
        d4 = ImageDraw.Draw(m4)
        rad = int(round(min(nw, nh) * 4 * 0.22))
        d4.rounded_rectangle([0, 0, nw * 4 - 1, nh * 4 - 1], radius=rad, fill=255)
        m1 = m4.resize((nw, nh), Image.Resampling.LANCZOS)
        ex_a = resized.getchannel("A")
        resized.putalpha(Image.composite(ex_a, Image.new("L", (nw, nh), 0), m1))

    ox = (128 - nw) // 2
    oy = (128 - nh) // 2
    canvas.paste(resized, (ox, oy), resized)

    out_buf = io.BytesIO()
    canvas.save(out_buf, format="PNG", optimize=True)
    return out_buf.getvalue()


def commons_thumb_png(filename: str, width: int = 256) -> bytes:
    clean_name = filename.replace("File:", "").replace("Image:", "").strip()
    api = (
        "https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo"
        f"&iiprop=url&iiurlwidth={width}&titles=File:" + urllib.parse.quote(clean_name)
    )
    raw, _ = http_get(api, timeout=9.0, wiki=True, accept="application/json")
    data = json.loads(raw.decode("utf-8"))
    pages = data.get("query", {}).get("pages", {})
    for pg in pages.values():
        ii = (pg.get("imageinfo") or [{}])[0]
        turl = ii.get("thumburl") or ii.get("url")
        if turl:
            img_bytes, ct = http_get(turl, timeout=10.0, wiki=True)
            return normalize_to_128_transparent_png(img_bytes, ct, turl, min_dim=32)
    raise ValueError("No Wikimedia Commons thumburl")


def fetch_from_wikidata_qid(qid: str) -> bytes:
    api = f"https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=claims&ids={qid}"
    raw, _ = http_get(api, timeout=9.0, wiki=True, accept="application/json")
    claims = json.loads(raw.decode("utf-8")).get("entities", {}).get(qid, {}).get("claims", {})
    for prop in ("P8972", "P154"):
        for cl in claims.get(prop, []):
            val = cl.get("mainsnak", {}).get("datavalue", {}).get("value")
            if isinstance(val, str) and val.strip():
                try:
                    return commons_thumb_png(val, width=256)
                except Exception:
                    continue
    raise ValueError(f"No P154/P8972 on {qid}")


def try_wikipedia_and_wikidata(brand: dict) -> tuple:
    explicit_qid = brand.get("wikidata_qid")
    if explicit_qid:
        try:
            return fetch_from_wikidata_qid(explicit_qid), f"wikidata-qid:{explicit_qid}"
        except Exception:
            pass

    wiki_title = brand.get("wiki_en")
    if wiki_title:
        api = (
            "https://en.wikipedia.org/w/api.php?action=query&format=json&redirects=1"
            "&prop=pageprops|pageimages&piprop=thumbnail&pithumbsize=256&titles="
            + urllib.parse.quote(wiki_title)
        )
        try:
            raw, _ = http_get(api, timeout=9.0, wiki=True, accept="application/json")
            pages = json.loads(raw.decode("utf-8")).get("query", {}).get("pages", {})
            for pg in pages.values():
                qid = (pg.get("pageprops") or {}).get("wikibase_item")
                if qid:
                    try:
                        return fetch_from_wikidata_qid(qid), f"wikidata:{qid}"
                    except Exception:
                        pass
                turl = (pg.get("thumbnail") or {}).get("source")
                if turl:
                    ib, ct = http_get(turl, timeout=9.0, wiki=True)
                    return normalize_to_128_transparent_png(ib, ct, turl, min_dim=32), f"wikipedia:{wiki_title}"
        except Exception:
            pass

    known_doms = {d.lower().lstrip("www.") for d in (brand.get("domains") or [])}
    if known_doms:
        for lang, query in (("en", brand.get("name_en", "")), ("ar", brand.get("name_ar", ""))):
            q_clean = query.split("(")[0].strip()
            if not q_clean:
                continue
            s_api = (
                f"https://www.wikidata.org/w/api.php?action=wbsearchentities&format=json"
                f"&language={lang}&limit=3&search=" + urllib.parse.quote(q_clean)
            )
            try:
                raw, _ = http_get(s_api, timeout=8.0, wiki=True, accept="application/json")
                hits = json.loads(raw.decode("utf-8")).get("search", [])
                for hit in hits:
                    qid = hit.get("id")
                    if not qid:
                        continue
                    e_api = f"https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=claims&ids={qid}"
                    eraw, _ = http_get(e_api, timeout=8.0, wiki=True, accept="application/json")
                    claims = json.loads(eraw.decode("utf-8")).get("entities", {}).get(qid, {}).get("claims", {})
                    websites = [
                        c.get("mainsnak", {}).get("datavalue", {}).get("value", "")
                        for c in claims.get("P856", [])
                    ]
                    dom_match = False
                    for wurl in websites:
                        if isinstance(wurl, str):
                            host = urllib.parse.urlparse(wurl).netloc.lower().lstrip("www.")
                            if any(host == kd or host.endswith("." + kd) or kd.endswith("." + host) for kd in known_doms):
                                dom_match = True
                                break
                    if dom_match:
                        for prop in ("P8972", "P154"):
                            for cl in claims.get(prop, []):
                                val = cl.get("mainsnak", {}).get("datavalue", {}).get("value")
                                if isinstance(val, str) and val.strip():
                                    return commons_thumb_png(val, width=256), f"wikidata-verified:{qid}"
            except Exception:
                continue
    raise ValueError("No wiki logo")


def extract_candidate_urls_from_html(page_html: str, base_url: str, brand_id: str) -> list:
    candidates = []

    def add_url(u, priority):
        if not u or u.startswith("data:"):
            return
        u = html.unescape(u.strip())
        full = urllib.parse.urljoin(base_url, u)
        low = full.lower()
        if any(bad in low for bad in REJECT_URL_WORDS):
            return
        if full.endswith(".svg") and not HAS_CAIROSVG:
            return
        candidates.append((priority, full))

    for m in re.finditer(r'<script[^>]+type=["\']application/ld\+json["\'][^>]*>(.*?)</script>', page_html, re.I | re.S):
        block = m.group(1)
        for lm in re.finditer(r'"logo"\s*:\s*(?:\{\s*"[^"]*url"\s*:\s*)?"(https?://[^"]+|/[^"]+)"', block, re.I):
            add_url(lm.group(1), 10)

    header_zone = page_html[:45000]
    for m in re.finditer(r'<img\b[^>]{1,600}>', header_zone, re.I | re.S):
        tag = m.group(0)
        tl = tag.lower()
        if "logo" in tl or brand_id.replace("_", "") in tl:
            sm = re.search(r'\b(?:src|data-src|data-lazy-src)=["\']([^"\']+)["\']', tag, re.I)
            if sm:
                add_url(sm.group(1), 20)

    for m in re.finditer(r'<link\b[^>]{1,500}>', page_html[:35000], re.I | re.S):
        tag = m.group(0)
        rm = re.search(r'\brel=["\']([^"\']+)["\']', tag, re.I)
        hm = re.search(r'\bhref=["\']([^"\']+)["\']', tag, re.I)
        if not rm or not hm:
            continue
        rel = rm.group(1).lower()
        href = hm.group(1)
        if "apple-touch-icon" in rel:
            add_url(href, 25)
        elif "icon" in rel:
            szm = re.search(r'\bsizes=["\'](\d+)x\d+["\']', tag, re.I)
            sz = int(szm.group(1)) if szm else 0
            if sz >= 64 or href.lower().endswith(".png"):
                add_url(href, 35 if sz >= 128 else 45)

    ogm = re.search(r'<meta[^>]+property=["\']og:image["\'][^>]+content=["\']([^"\']+)["\']', page_html[:35000], re.I)
    if not ogm:
        ogm = re.search(r'<meta[^>]+content=["\']([^"\']+)["\'][^>]+property=["\']og:image["\']', page_html[:35000], re.I)
    if ogm:
        add_url(ogm.group(1), 60)

    candidates.sort(key=lambda x: x[0])
    seen = set()
    ordered = []
    for pr, u in candidates:
        if u not in seen:
            seen.add(u)
            ordered.append((pr, u))
    return ordered


def try_official_website(domain: str, brand_id: str) -> tuple:
    for prefix in ("https://", "https://www."):
        base = prefix + domain
        try:
            raw_html, _ = http_get(base, timeout=8.0, accept="text/html,application/xhtml+xml,*/*")
            text = raw_html.decode("utf-8", errors="ignore")
            cands = extract_candidate_urls_from_html(text, base, brand_id)
            for pr, img_url in cands[:6]:
                try:
                    ib, ict = http_get(img_url, timeout=8.0)
                    png = normalize_to_128_transparent_png(
                        ib, ict, img_url, min_dim=32, strict_photo_filter=(pr >= 60)
                    )
                    return png, f"official-site:{img_url}"
                except Exception:
                    continue
        except Exception:
            continue
    raise ValueError(f"Could not scrape {domain}")


def try_domain_logo_services(domain: str) -> tuple:
    endpoints = [
        (f"https://unavatar.io/{domain}?fallback=false", 48, "unavatar-domain"),
        (f"https://t2.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&url=https://{domain}&size=256", 48, "gstatic-256"),
        (f"https://www.google.com/s2/favicons?domain={domain}&sz=128", 48, "google-128"),
        (f"https://icons.duckduckgo.com/ip3/{domain}.ico", 48, "ddg-ico"),
    ]
    for url, min_d, tag in endpoints:
        try:
            ib, ict = http_get(url, timeout=8.0)
            png = normalize_to_128_transparent_png(ib, ict, url, min_dim=min_d)
            return png, f"{tag}:{domain}"
        except Exception:
            continue
    raise ValueError(f"No domain icon >=48px for {domain}")


def is_facebook_default_silhouette(final_url: str, raw_bytes: bytes) -> bool:
    low_u = (final_url or "").lower()
    if "silhouette" in low_u or "default" in low_u or "84628273_176159830277856" in low_u:
        return True
    if len(raw_bytes) < 1650:
        try:
            im = Image.open(io.BytesIO(raw_bytes)).convert("RGB")
            st = ImageStat.Stat(im)
            if abs(st.mean[0] - st.mean[1]) < 2.0 and abs(st.mean[1] - st.mean[2]) < 2.0:
                return True
        except Exception:
            return True
    return False


def try_social_profiles(brand: dict, use_ai_rembg: bool = False) -> tuple:
    fb_handles = []
    if brand.get("fb_handle"):
        fb_handles.append(brand["fb_handle"].strip("@/ "))
    ig_handles = []
    if brand.get("ig_handle"):
        ig_handles.append(brand["ig_handle"].strip("@/ "))
    snap_handles = []
    if brand.get("snap_handle"):
        snap_handles.append(brand["snap_handle"].strip("@/ "))

    for cand in brand.get("candidate_handles") or []:
        c = cand.strip("@/ ")
        if c and c not in fb_handles:
            fb_handles.append(c)
        if c and c not in ig_handles:
            ig_handles.append(c)

    for fbh in fb_handles[:3]:
        fb_url = f"https://graph.facebook.com/{urllib.parse.quote(fbh)}/picture?type=large&width=256&height=256"
        try:
            ib, ict, final_u = http_get_full(fb_url, timeout=8.0, accept="image/*,*/*")
            if "image" not in (ict or "").lower() or is_facebook_default_silhouette(final_u, ib):
                continue
            png = normalize_to_128_transparent_png(
                ib, ict, final_u, min_dim=48, strict_photo_filter=True, use_ai_rembg=use_ai_rembg
            )
            return png, f"social-facebook:{fbh}"
        except Exception:
            continue

    for igh in ig_handles[:3]:
        ep = f"https://unavatar.io/instagram/{urllib.parse.quote(igh)}?fallback=false"
        try:
            ib, ict, final_u = http_get_full(ep, timeout=8.0, accept="image/*,*/*")
            if "image" not in (ict or "").lower():
                continue
            png = normalize_to_128_transparent_png(
                ib, ict, final_u, min_dim=48, strict_photo_filter=True, use_ai_rembg=use_ai_rembg
            )
            return png, f"social-instagram:{igh}"
        except Exception:
            continue

    for snh in snap_handles[:2]:
        snap_page = f"https://www.snapchat.com/add/{urllib.parse.quote(snh)}"
        try:
            raw_html, _ = http_get(snap_page, timeout=8.0, accept="text/html,*/*")
            txt = raw_html.decode("utf-8", errors="ignore")
            ogm = re.search(r'<meta[^>]+property=["\']og:image["\'][^>]+content=["\']([^"\']+)["\']', txt, re.I)
            if ogm:
                img_u = html.unescape(ogm.group(1))
                if "snapchat.com/ew" not in img_u.lower() and "default" not in img_u.lower():
                    ib, ict = http_get(img_u, timeout=8.0)
                    png = normalize_to_128_transparent_png(
                        ib, ict, img_u, min_dim=48, strict_photo_filter=True, use_ai_rembg=use_ai_rembg
                    )
                    return png, f"social-snapchat:{snh}"
        except Exception:
            continue

    raise ValueError("No public social avatar resolved")


def try_delivery_and_web_image_search(brand: dict, use_ai_rembg: bool = False) -> tuple:
    name_ar = (brand.get("name_ar") or "").split("(")[0].strip()
    name_en = (brand.get("name_en") or "").split("(")[0].strip()
    cat = (brand.get("category") or "").lower()

    is_food_or_grocery = cat in ("restaurant", "cafe", "bakery_sweets", "supermarket", "delivery", "pharmacy", "fresh_produce_butcher")
    queries = []
    if is_food_or_grocery and name_en:
        queries.append(f'"{name_en}" logo (site:elmenus.com OR site:talabat.com)')
    if name_ar:
        queries.append(f'"{name_ar}" شعار OR لوجو مصر')
    if name_en:
        queries.append(f'"{name_en}" Egypt official logo')

    for q in queries[:3]:
        search_url = (
            "https://www.bing.com/images/search?q="
            + urllib.parse.quote(q)
            + "&qft=+filterui:aspect-square&form=IRFLTR&first=1"
        )
        try:
            raw_html, _ = http_get(search_url, timeout=9.0, accept="text/html,application/xhtml+xml,*/*")
            txt = raw_html.decode("utf-8", errors="ignore")
            murls = re.findall(r'murl&quot;:&quot;(https?://[^&"]+)&quot;', txt)
            turls = re.findall(r'turl&quot;:&quot;(https?://[^&"]+)&quot;', txt)
            cand_urls = []
            for idx in range(max(len(murls), len(turls))):
                if idx < len(murls):
                    cand_urls.append(html.unescape(murls[idx]))
                if idx < len(turls):
                    cand_urls.append(html.unescape(turls[idx]))

            tried = 0
            for img_u in cand_urls:
                low = img_u.lower()
                if any(bad in low for bad in REJECT_URL_WORDS):
                    continue
                if tried >= 5:
                    break
                tried += 1
                try:
                    ib, ict = http_get(img_u, timeout=7.5)
                    png = normalize_to_128_transparent_png(
                        ib, ict, img_u, min_dim=56, strict_photo_filter=True, use_ai_rembg=use_ai_rembg
                    )
                    return png, f"web-search-logo:{img_u[:90]}"
                except Exception:
                    continue
        except Exception:
            continue

    raise ValueError("No quality-verified logo found in web/delivery search")


def fetch_one_brand(
    brand: dict,
    out_dir: str,
    staging_dir: str = "",
    force: bool = False,
    enable_social: bool = True,
    enable_web_search: bool = True,
    use_ai_rembg: bool = True,
) -> dict:
    bid = brand["id"]
    fname = brand["filename"]
    dest = os.path.join(out_dir, fname)

    if not force and os.path.isfile(dest) and os.path.getsize(dest) > 250:
        return {"id": bid, "filename": fname, "ok": True, "tier": "cached", "source": "cached-disk", "staged": False}

    try:
        png, src = try_wikipedia_and_wikidata(brand)
        with open(dest, "wb") as f:
            f.write(png)
        return {"id": bid, "filename": fname, "ok": True, "tier": "official", "source": src, "staged": False}
    except Exception:
        pass

    for dom in brand.get("domains") or []:
        try:
            png, src = try_official_website(dom, bid)
            with open(dest, "wb") as f:
                f.write(png)
            return {"id": bid, "filename": fname, "ok": True, "tier": "official", "source": src, "staged": False}
        except Exception:
            continue

    for dom in brand.get("domains") or []:
        try:
            png, src = try_domain_logo_services(dom)
            with open(dest, "wb") as f:
                f.write(png)
            return {"id": bid, "filename": fname, "ok": True, "tier": "domain", "source": src, "staged": False}
        except Exception:
            continue

    if enable_social:
        try:
            png, src = try_social_profiles(brand, use_ai_rembg=use_ai_rembg)
            target_path = os.path.join(staging_dir, fname) if staging_dir else dest
            with open(target_path, "wb") as f:
                f.write(png)
            return {"id": bid, "filename": fname, "ok": True, "tier": "social", "source": src, "staged": bool(staging_dir)}
        except Exception:
            pass

    if enable_web_search:
        try:
            png, src = try_delivery_and_web_image_search(brand, use_ai_rembg=use_ai_rembg)
            target_path = os.path.join(staging_dir, fname) if staging_dir else dest
            with open(target_path, "wb") as f:
                f.write(png)
            return {"id": bid, "filename": fname, "ok": True, "tier": "search", "source": src, "staged": bool(staging_dir)}
        except Exception:
            pass

    return {"id": bid, "filename": fname, "ok": False, "tier": "missing", "source": "not-found", "staged": False}


def update_masroof_config(config_path: str, uploaded_ids: list) -> bool:
    if not os.path.isfile(config_path):
        return False
    txt = open(config_path, "r", encoding="utf-8").read()
    existing_ids = set()
    m = re.search(r"window\.MASROOF_UPLOADED_LOGOS\s*=\s*(\[[\s\S]*?\])\s*;", txt)
    if m:
        try:
            existing_ids = set(json.loads(m.group(1)))
        except Exception:
            existing_ids = set()
    merged_ids = sorted(existing_ids.union(uploaded_ids))
    ids_json = json.dumps(merged_ids, ensure_ascii=False)
    if "window.MASROOF_UPLOADED_LOGOS" in txt:
        txt = re.sub(
            r"window\.MASROOF_UPLOADED_LOGOS\s*=\s*\[[\s\S]*?\]\s*;",
            f"window.MASROOF_UPLOADED_LOGOS = {ids_json};",
            txt,
            count=1,
        )
    else:
        txt = txt.rstrip() + f"\nwindow.MASROOF_UPLOADED_LOGOS = {ids_json};\n"
    open(config_path, "w", encoding="utf-8").write(txt)
    return True


def generate_preview_html(preview_path: str, brands_by_id: dict, results: list, out_dir: str, staging_dir: str = "") -> None:
    cards_data = []
    for r in results:
        if not r.get("ok"):
            continue
        b = brands_by_id.get(r["id"], {})
        folder = staging_dir if r.get("staged") and staging_dir else out_dir
        rel_img = os.path.relpath(os.path.join(folder, r["filename"]), os.path.dirname(preview_path) or ".").replace("\\", "/")
        cards_data.append({
            "id": r["id"],
            "name_ar": b.get("name_ar", r["id"]),
            "name_en": b.get("name_en", r["id"]),
            "tier": r.get("tier", "official"),
            "source": r.get("source", ""),
            "img": rel_img,
            "filename": r["filename"],
        })

    data_json = json.dumps(cards_data, ensure_ascii=False)
    html_doc = f"""<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1"/>
  <title>مصروفي — لوحة مراجعة الشعارات ({len(cards_data)} شعار)</title>
  <style>
    :root {{ --bg:#0d2036; --card:#132a46; --gold:#d4af37; --txt:#f8fafc; --muted:#94a3b8; --bad:#ef4444; }}
    * {{ box-sizing:border-box; font-family: system-ui, -apple-system, "Segoe UI", sans-serif; }}
    body {{ margin:0; padding:24px; background:var(--bg); color:var(--txt); }}
    .top {{ display:flex; flex-wrap:wrap; gap:12px; align-items:center; justify-content:space-between; margin-bottom:20px; background:var(--card); padding:16px 20px; border-radius:14px; border:1px solid rgba(212,175,55,0.25); }}
    .filters {{ display:flex; flex-wrap:wrap; gap:8px; }}
    button, input {{ padding:8px 14px; border-radius:8px; border:1px solid rgba(255,255,255,0.18); background:#091728; color:var(--txt); cursor:pointer; font-size:13px; }}
    button.active {{ background:var(--gold); color:#091728; font-weight:700; border-color:var(--gold); }}
    .grid {{ display:grid; grid-template-columns:repeat(auto-fill, minmax(155px, 1fr)); gap:14px; }}
    .item {{ background:var(--card); border:2px solid transparent; border-radius:12px; padding:12px; text-align:center; cursor:pointer; transition:0.15s; position:relative; }}
    .item:hover {{ border-color:rgba(212,175,55,0.5); transform:translateY(-2px); }}
    .item.rejected {{ border-color:var(--bad); opacity:0.42; }}
    .thumb {{ width:72px; height:72px; margin:0 auto 8px; background:repeating-conic-gradient(#1e3a5f 0% 25%, #152c4a 0% 50%) 50% / 14px 14px; border-radius:12px; display:grid; place-items:center; padding:6px; }}
    .thumb img {{ max-width:100%; max-height:100%; object-fit:contain; }}
    .ar {{ font-weight:700; font-size:13px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }}
    .en {{ color:var(--muted); font-size:11px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }}
    .badge {{ display:inline-block; margin-top:6px; padding:2px 7px; border-radius:99px; font-size:10px; background:#091728; color:var(--gold); }}
    .out-box {{ margin-top:20px; background:#091728; padding:14px; border-radius:10px; display:none; direction:ltr; text-align:left; font-family:monospace; font-size:12px; white-space:pre-wrap; word-break:break-all; }}
  </style>
</head>
<body>
  <div class="top">
    <div>
      <h2 style="margin:0 0 4px;color:var(--gold)">لوحة مراجعة واعتماد الشعارات — مصروفي</h2>
      <div style="font-size:13px;color:var(--muted)">انقر على أي شعار غير مناسب لاستبعاده، ثم انسخ أمر التنظيف أو مصفوفة MASROOF_UPLOADED_LOGOS المعتمدة.</div>
    </div>
    <div class="filters">
      <input id="q" type="search" placeholder="بحث بالاسم أو الكود..." oninput="render()"/>
      <button class="active" onclick="setTier('all', this)">الكل ({len(cards_data)})</button>
      <button onclick="setTier('official', this)">رسمي / ويكي</button>
      <button onclick="setTier('domain', this)">نطاق الموقع</button>
      <button onclick="setTier('social', this)">سوشيال ميديا</button>
      <button onclick="setTier('search', this)">بحث / توصيل</button>
      <button onclick="setTier('cached', this)">محفوظ مسبقًا</button>
      <button style="background:#15803d;border-color:#15803d" onclick="exportApproved()">تصدير القائمة المعتمدة</button>
    </div>
  </div>
  <div id="out" class="out-box"></div>
  <div id="grid" class="grid"></div>
  <script>
    const ITEMS = {data_json};
    let curTier = 'all';
    const rejected = new Set();
    function setTier(t, btn) {{
      curTier = t;
      document.querySelectorAll('.filters button').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      render();
    }}
    function toggle(id) {{
      if (rejected.has(id)) rejected.delete(id); else rejected.add(id);
      render();
    }}
    function render() {{
      const q = document.getElementById('q').value.trim().toLowerCase();
      const g = document.getElementById('grid');
      g.innerHTML = '';
      ITEMS.forEach(it => {{
        if (curTier !== 'all' && it.tier !== curTier) return;
        if (q && !(it.id.includes(q) || it.name_ar.toLowerCase().includes(q) || it.name_en.toLowerCase().includes(q))) return;
        const d = document.createElement('div');
        d.className = 'item' + (rejected.has(it.id) ? ' rejected' : '');
        d.onclick = () => toggle(it.id);
        d.title = it.source;
        d.innerHTML = `<div class="thumb"><img src="${{it.img}}" loading="lazy"/></div>`
          + `<div class="ar">${{it.name_ar}}</div><div class="en">${{it.name_en}}</div>`
          + `<span class="badge">${{it.tier}}</span>`;
        g.appendChild(d);
      }});
    }}
    function exportApproved() {{
      const approved = ITEMS.filter(x => !rejected.has(x.id)).map(x => x.id).sort();
      const removedFiles = ITEMS.filter(x => rejected.has(x.id)).map(x => x.filename);
      const box = document.getElementById('out');
      box.style.display = 'block';
      box.textContent = "// Approved count: " + approved.length + " | Rejected: " + removedFiles.length + "\\n"
        + (removedFiles.length ? "# Delete rejected files:\\nrm " + removedFiles.map(f => "assets/logos/" + f).join(" ") + "\\n\\n" : "")
        + "window.MASROOF_UPLOADED_LOGOS = " + JSON.stringify(approved) + ";";
    }}
    render();
  </script>
</body>
</html>"""
    with open(preview_path, "w", encoding="utf-8") as f:
        f.write(html_doc)


def main():
    here = os.path.dirname(os.path.abspath(__file__))
    parent_assets = os.path.abspath(os.path.join(here, "..", "assets"))
    in_pwa = os.path.isfile(os.path.join(parent_assets, "masroof-config.v1.js"))

    default_out = os.path.join(parent_assets, "logos") if in_pwa else os.path.join(here, "logos")
    default_zip = (
        os.path.abspath(os.path.join(here, "..", "egypt-merchant-logos-official-128x128.zip"))
        if in_pwa
        else os.path.join(here, "egypt-merchant-logos-official-128x128.zip")
    )
    default_preview = (
        os.path.abspath(os.path.join(here, "..", "preview_logos.html"))
        if in_pwa
        else os.path.join(here, "preview_logos.html")
    )

    ap = argparse.ArgumentParser(description="Fetch 128x128 transparent PNG brand logos across 7 tiers (additive-only)")
    ap.add_argument("--manifest", default=os.path.join(here, "brand_domains_412.json"))
    ap.add_argument("--out-dir", default=default_out)
    ap.add_argument("--staging-dir", default="", help="Optional separate folder for Tier 4-6 social/search logos before approval")
    ap.add_argument("--zip-out", default=default_zip)
    ap.add_argument("--preview-html", default=default_preview)
    ap.add_argument("--workers", type=int, default=8)
    ap.add_argument("--force", action="store_true", help="Re-download even if PNG already exists on disk")
    ap.add_argument("--no-social", action="store_true", help="Disable Tier 4-5 social avatar lookup")
    ap.add_argument("--no-web-search", action="store_true", help="Disable Tier 6 delivery/web image search fallback")
    args = ap.parse_args()

    os.makedirs(args.out_dir, exist_ok=True)
    if args.staging_dir:
        os.makedirs(args.staging_dir, exist_ok=True)

    manifest = json.load(open(args.manifest, "r", encoding="utf-8"))
    brands = manifest["brands"]
    brands_by_id = {b["id"]: b for b in brands}
    total = len(brands)
    print(
        f"Fetching logos for {total} brands -> {args.out_dir}\n"
        f"  [SVG={HAS_CAIROSVG} | AI-rembg={HAS_REMBG} | Social={not args.no_social} | WebSearch={not args.no_web_search}]"
    )

    t0 = time.time()
    results = []
    done = 0
    with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as pool:
        futs = {
            pool.submit(
                fetch_one_brand,
                b,
                args.out_dir,
                args.staging_dir,
                args.force,
                not args.no_social,
                not args.no_web_search,
                True,
            ): b
            for b in brands
        }
        for fut in concurrent.futures.as_completed(futs):
            res = fut.result()
            results.append(res)
            done += 1
            if done % 25 == 0 or done == total:
                ok_so_far = sum(1 for r in results if r["ok"])
                print(f"  [{done:3d}/{total}] ready={ok_so_far} (latest: {res['id']} -> {res['source'][:55]})")

    results.sort(key=lambda r: r["id"])
    disk_ids = {
        os.path.splitext(fn)[0]
        for fn in os.listdir(args.out_dir)
        if fn.lower().endswith(".png") and os.path.getsize(os.path.join(args.out_dir, fn)) > 250
    }
    ok_ids = sorted(disk_ids.union(r["id"] for r in results if r["ok"] and not r.get("staged")))
    failed = [r["id"] for r in results if not r["ok"]]

    tier_counts = {}
    for r in results:
        t = r.get("tier", "unknown")
        tier_counts[t] = tier_counts.get(t, 0) + 1

    report = {
        "timestamp": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "total_brands": total,
        "downloaded_or_cached_count": len(ok_ids),
        "failed_count": len(failed),
        "tier_breakdown": tier_counts,
        "downloaded_ids": ok_ids,
        "failed_ids": failed,
        "details": results,
    }
    report_path = os.path.join(args.out_dir, "fetch_report.json")
    open(report_path, "w", encoding="utf-8").write(json.dumps(report, ensure_ascii=False, indent=2))

    generate_preview_html(args.preview_html, brands_by_id, results, args.out_dir, args.staging_dir)

    with zipfile.ZipFile(args.zip_out, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
        for fn in sorted(os.listdir(args.out_dir)):
            if fn.lower().endswith(".png"):
                p = os.path.join(args.out_dir, fn)
                if os.path.isfile(p) and os.path.getsize(p) > 250:
                    zf.write(p, arcname=f"logos/{fn}")
        zf.write(report_path, arcname="fetch_report.json")
        if os.path.isfile(args.preview_html):
            zf.write(args.preview_html, arcname="preview_logos.html")

    cfg_path = os.path.join(parent_assets, "masroof-config.v1.js")
    if update_masroof_config(cfg_path, ok_ids):
        print(f"Updated {cfg_path} with {len(ok_ids)} verified brand logos!")

    dt = time.time() - t0
    print(f"\nDone in {dt:.1f}s! Active 128x128 PNGs: {len(ok_ids)}/{total} | Breakdown: {tier_counts}")
    print(f"Visual QA Preview: {args.preview_html}")
    print(f"ZIP ready: {args.zip_out} ({os.path.getsize(args.zip_out):,} bytes)")


if __name__ == "__main__":
    main()
