#!/usr/bin/env python3
"""
MASROOF — Official Brand Logo Fetcher & 128x128 Transparent PNG Processor (412 Brands)
======================================================================================
Fetches official company logos (never letter placeholders) from:
  1) Wikidata Official Logo property (P154 / P8972) & Wikipedia company infoboxes,
     rasterized directly to high-res transparent PNG via Wikimedia Commons API.
  2) Official company websites (JSON-LD Organization.logo, header <img class*="logo">,
     high-res apple-touch-icon & <link rel="icon">).
  3) Domain brand-logo endpoints (Unavatar / Clearbit, Google high-res 128-256px icon,
     DuckDuckGo icon) while rejecting tiny 16x16 fallback globes.

Every downloaded official logo is normalized to:
  - Exact 128x128 pixels, 32-bit RGBA PNG with transparent background
  - Edge-connected flat white backgrounds flood-filled to alpha=0 (preserving inner white text)
  - Saved into assets/logos/<id>.png (or ./logos/<id>.png in standalone mode)
  - Packed into egypt-merchant-logos-official-128x128.zip
  - Automatically registered in assets/masroof-config.v1.js (MASROOF_UPLOADED_LOGOS) if inside the PWA!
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
    from PIL import Image, ImageDraw
except ImportError:
    print("ERROR: Pillow is required. Install it with: pip install pillow", file=sys.stderr)
    sys.exit(1)

try:
    import cairosvg  # Optional: converts raw .svg files from company headers if installed
    HAS_CAIROSVG = True
except Exception:
    HAS_CAIROSVG = False

WIKI_UA = "MasroofOfficialLogoFetcher/1.2 (https://github.com; contact@example.com) Python-urllib/3"
BROWSER_UA = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
)

SSL_STRICT = ssl.create_default_context()
SSL_LENIENT = ssl._create_unverified_context()

REJECT_URL_WORDS = (
    "visa", "mastercard", "meeza-card", "pci-dss", "google-play", "app-store",
    "appstore", "playstore", "whatsapp", "facebook.com/tr", "pixel", "banner",
    "slider", "placeholder", "1x1", "spacer", "loader", "spinner"
)


def http_get(url: str, timeout: float = 9.0, wiki: bool = False, accept: str = "*/*") -> tuple:
    headers = {
        "User-Agent": WIKI_UA if wiki else BROWSER_UA,
        "Accept": accept,
        "Accept-Language": "en-US,en;q=0.9,ar;q=0.8",
    }
    req = urllib.request.Request(url, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=timeout, context=SSL_STRICT) as resp:
            return resp.read(), resp.headers.get("Content-Type", "")
    except ssl.SSLError:
        if wiki:
            raise
        with urllib.request.urlopen(req, timeout=timeout, context=SSL_LENIENT) as resp:
            return resp.read(), resp.headers.get("Content-Type", "")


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
        raise ValueError("SVG requires cairosvg (install cairosvg or use PNG fallback)")
    return cairosvg.svg2png(bytestring=raw, output_width=256, output_height=256)


def normalize_to_128_transparent_png(raw_bytes: bytes, content_type: str = "", url: str = "", min_dim: int = 32) -> bytes:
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
        white_corners = [
            c for c in corners
            if c[3] >= 240 and c[0] >= 236 and c[1] >= 236 and c[2] >= 236 and (max(c[:3]) - min(c[:3]) <= 18)
        ]
        if len(white_corners) >= 3:
            bg_r = sum(c[0] for c in white_corners) // len(white_corners)
            bg_g = sum(c[1] for c in white_corners) // len(white_corners)
            bg_b = sum(c[2] for c in white_corners) // len(white_corners)

            def dist_bg(r, g, b):
                return max(abs(r - bg_r), abs(g - bg_g), abs(b - bg_b))

            visited = bytearray(w * h)
            q = deque()
            for bx in range(w):
                for by in (0, h - 1):
                    idx = by * w + bx
                    if not visited[idx]:
                        r, g, b, _ = px[bx, by]
                        if dist_bg(r, g, b) <= 24:
                            visited[idx] = 1
                            q.append((bx, by))
            for by in range(h):
                for bx in (0, w - 1):
                    idx = by * w + bx
                    if not visited[idx]:
                        r, g, b, _ = px[bx, by]
                        if dist_bg(r, g, b) <= 24:
                            visited[idx] = 1
                            q.append((bx, by))

            while q:
                cx, cy = q.popleft()
                for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                    if 0 <= nx < w and 0 <= ny < h:
                        nidx = ny * w + nx
                        if not visited[nidx]:
                            r, g, b, _ = px[nx, ny]
                            d = dist_bg(r, g, b)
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
        else:
            was_full_bleed_colored = True

    alpha_band = im.getchannel("A")
    mask_trim = alpha_band.point(lambda a: 255 if a > 10 else 0)
    bbox = mask_trim.getbbox()
    if not bbox:
        raise ValueError("Empty transparent image")

    cropped = im.crop(bbox)
    cw, ch = cropped.size

    extrema = cropped.convert("L").getextrema()
    if extrema[1] - extrema[0] < 8 and not has_existing_transparency:
        raise ValueError("Blank single-color image")

    canvas = Image.new("RGBA", (128, 128), (0, 0, 0, 0))
    target_box = 114 if was_full_bleed_colored else 112
    scale = min(target_box / float(cw), target_box / float(ch))
    nw = max(1, int(round(cw * scale)))
    nh = max(1, int(round(ch * scale)))
    resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)

    if was_full_bleed_colored and abs(nw - nh) <= 12:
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
    # Prefer P8972 (small square logo/icon) or P154 (official logo image)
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

    # Domain-verified Wikidata search fallback (prevents false matches!)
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
                    # Verify P856 official website matches one of our mapped domains!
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

    # 1) JSON-LD Organization / Brand logo
    for m in re.finditer(r'<script[^>]+type=["\']application/ld\+json["\'][^>]*>(.*?)</script>', page_html, re.I | re.S):
        block = m.group(1)
        for lm in re.finditer(r'"logo"\s*:\s*(?:\{\s*"[^"]*url"\s*:\s*)?"(https?://[^"]+|/[^"]+)"', block, re.I):
            add_url(lm.group(1), 10)

    # 2) Header / Nav <img ... logo ...>
    header_Zone = page_html[:45000]
    for m in re.finditer(r'<img\b[^>]{1,600}>', header_Zone, re.I | re.S):
        tag = m.group(0)
        tl = tag.lower()
        if "logo" in tl or brand_id.replace("_", "") in tl:
            sm = re.search(r'\b(?:src|data-src|data-lazy-src)=["\']([^"\']+)["\']', tag, re.I)
            if sm:
                add_url(sm.group(1), 20)

    # 3) <link rel="apple-touch-icon"> and sized <link rel="icon">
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

    # 4) Square-ish og:image as last HTML fallback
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
            raw_html, ct = http_get(base, timeout=8.0, accept="text/html,application/xhtml+xml,*/*")
            text = raw_html.decode("utf-8", errors="ignore")
            cands = extract_candidate_urls_from_html(text, base, brand_id)
            for pr, img_url in cands[:6]:
                try:
                    ib, ict = http_get(img_url, timeout=8.0)
                    # Reject wide og:image promotional banners
                    if pr == 60:
                        im_chk = Image.open(io.BytesIO(ib))
                        rw = im_chk.size[0] / float(max(1, im_chk.size[1]))
                        if rw > 1.75 or rw < 0.55:
                            continue
                    png = normalize_to_128_transparent_png(ib, ict, img_url, min_dim=32)
                    return png, f"official-site:{img_url}"
                except Exception:
                    continue
        except Exception:
            continue
    raise ValueError(f"Could not scrape {domain}")


def try_domain_logo_services(domain: str) -> tuple:
    endpoints = [
        (f"https://unavatar.io/{domain}?fallback=false", 48, "unavatar"),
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


def fetch_one_brand(brand: dict, out_dir: str, force: bool = False) -> dict:
    bid = brand["id"]
    fname = brand["filename"]
    dest = os.path.join(out_dir, fname)
    if not force and os.path.isfile(dest) and os.path.getsize(dest) > 250:
        return {"id": bid, "filename": fname, "ok": True, "source": "cached-disk"}

    # Tier 1: Wikidata P154/P8972 & Wikipedia official vector/PNG logo
    try:
        png, src = try_wikipedia_and_wikidata(brand)
        with open(dest, "wb") as f:
            f.write(png)
        return {"id": bid, "filename": fname, "ok": True, "source": src}
    except Exception:
        pass

    # Tier 2: Direct Official Website HTML (JSON-LD logo / header logo / apple-touch-icon)
    for dom in brand.get("domains") or []:
        try:
            png, src = try_official_website(dom, bid)
            with open(dest, "wb") as f:
                f.write(png)
            return {"id": bid, "filename": fname, "ok": True, "source": src}
        except Exception:
            continue

    # Tier 3: High-res Domain Logo Aggregators (>=48px strict filter)
    for dom in brand.get("domains") or []:
        try:
            png, src = try_domain_logo_services(dom)
            with open(dest, "wb") as f:
                f.write(png)
            return {"id": bid, "filename": fname, "ok": True, "source": src}
        except Exception:
            continue

    return {"id": bid, "filename": fname, "ok": False, "source": "not-found"}


def update_masroof_config(config_path: str, uploaded_ids: list):
    if not os.path.isfile(config_path):
        return False
    txt = open(config_path, "r", encoding="utf-8").read()
    ids_json = json.dumps(sorted(uploaded_ids), ensure_ascii=False)
    if "window.MASROOF_UPLOADED_LOGOS" in txt:
        txt = re.sub(
            r"window\.MASROOF_UPLOADED_LOGOS\s*=\s*\[[^\]]*\]\s*;",
            f"window.MASROOF_UPLOADED_LOGOS = {ids_json};",
            txt,
            count=1,
        )
    else:
        txt = txt.rstrip() + f"\nwindow.MASROOF_UPLOADED_LOGOS = {ids_json};\n"
    open(config_path, "w", encoding="utf-8").write(txt)
    return True


def main():
    here = os.path.dirname(os.path.abspath(__file__))
    # Auto-detect whether running inside Masroof PWA (tools/) or standalone kit folder
    parent_assets = os.path.abspath(os.path.join(here, "..", "assets"))
    in_pwa = os.path.isfile(os.path.join(parent_assets, "masroof-config.v1.js"))

    default_out = os.path.join(parent_assets, "logos") if in_pwa else os.path.join(here, "logos")
    default_zip = (
        os.path.abspath(os.path.join(here, "..", "egypt-merchant-logos-official-128x128.zip"))
        if in_pwa
        else os.path.join(here, "egypt-merchant-logos-official-128x128.zip")
    )

    ap = argparse.ArgumentParser(description="Fetch 412 official 128x128 transparent PNG brand logos")
    ap.add_argument("--manifest", default=os.path.join(here, "brand_domains_412.json"))
    ap.add_argument("--out-dir", default=default_out)
    ap.add_argument("--zip-out", default=default_zip)
    ap.add_argument("--workers", type=int, default=14)
    ap.add_argument("--force", action="store_true", help="Re-download even if PNG already exists")
    args = ap.parse_args()

    os.makedirs(args.out_dir, exist_ok=True)
    manifest = json.load(open(args.manifest, "r", encoding="utf-8"))
    brands = manifest["brands"]
    total = len(brands)
    print(f"Fetching official logos for {total} brands -> {args.out_dir} (SVG support: {HAS_CAIROSVG}) ...")

    t0 = time.time()
    results = []
    done = 0
    with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as pool:
        futs = {pool.submit(fetch_one_brand, b, args.out_dir, args.force): b for b in brands}
        for fut in concurrent.futures.as_completed(futs):
            res = fut.result()
            results.append(res)
            done += 1
            if done % 25 == 0 or done == total:
                ok_so_far = sum(1 for r in results if r["ok"])
                print(f"  [{done:3d}/{total}] downloaded={ok_so_far} (latest: {res['id']} -> {res['source']})")

    results.sort(key=lambda r: r["id"])
    ok_ids = [r["id"] for r in results if r["ok"]]
    failed = [r["id"] for r in results if not r["ok"]]

    report = {
        "timestamp": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "total_brands": total,
        "downloaded_count": len(ok_ids),
        "failed_count": len(failed),
        "downloaded_ids": ok_ids,
        "failed_ids": failed,
        "details": results,
    }
    report_path = os.path.join(args.out_dir, "fetch_report.json")
    open(report_path, "w", encoding="utf-8").write(json.dumps(report, ensure_ascii=False, indent=2))

    # Build standalone ZIP of all downloaded 128x128 transparent PNGs
    with zipfile.ZipFile(args.zip_out, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
        for r in results:
            if r["ok"]:
                p = os.path.join(args.out_dir, r["filename"])
                if os.path.isfile(p):
                    zf.write(p, arcname=f"logos/{r['filename']}")
        zf.write(report_path, arcname="fetch_report.json")

    # If inside Masroof PWA, register exact downloaded IDs so zero 404s occur
    cfg_path = os.path.join(parent_assets, "masroof-config.v1.js")
    if update_masroof_config(cfg_path, ok_ids):
        print(f"Updated {cfg_path} with {len(ok_ids)} official brand logos!")

    dt = time.time() - t0
    print(f"\nDone in {dt:.1f}s! Official PNGs saved: {len(ok_ids)}/{total}")
    print(f"ZIP ready: {args.zip_out} ({os.path.getsize(args.zip_out):,} bytes)")


if __name__ == "__main__":
    main()
