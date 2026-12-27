#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
MASROOF — Headless Browser Social & Delivery Avatar Fetcher (Playwright v2.0)
=============================================================================
Second-pass headless Chromium fetcher for brands blocked by Instagram, Facebook,
Snapchat, or Cloudflare anti-bot walls, or local Egyptian shops without websites.

Install prerequisites once:
  pip install playwright pillow
  playwright install chromium
"""

import argparse
import asyncio
import html
import importlib.util
import json
import os
import random
import sys
import time
import urllib.parse

HERE = os.path.dirname(os.path.abspath(__file__))


def _load_core_module():
    for candidate in ("fetch_official_logos-v2.py", "fetch_official_logos.py"):
        p = os.path.join(HERE, candidate)
        if os.path.isfile(p):
            spec = importlib.util.spec_from_file_location("masroof_logo_core", p)
            mod = importlib.util.module_from_spec(spec)
            spec.loader.exec_module(mod)
            if hasattr(mod, "generate_preview_html"):
                return mod
    raise RuntimeError("Could not find fetch_official_logos.py in the same folder.")


CORE = _load_core_module()
BROWSER_UA = CORE.BROWSER_UA
REJECT_URL_WORDS = CORE.REJECT_URL_WORDS
generate_preview_html = CORE.generate_preview_html
is_facebook_default_silhouette = CORE.is_facebook_default_silhouette
normalize_to_128_transparent_png = CORE.normalize_to_128_transparent_png
update_masroof_config = CORE.update_masroof_config


def parse_cookies_file(cookie_path: str) -> list:
    if not cookie_path or not os.path.isfile(cookie_path):
        return []
    raw = open(cookie_path, "r", encoding="utf-8", errors="ignore").read().strip()
    if not raw:
        return []
    if raw.startswith("{") or raw.startswith("["):
        data = json.loads(raw)
        if isinstance(data, dict) and "cookies" in data:
            return data["cookies"]
        if isinstance(data, list):
            return data
        return []

    cookies = []
    for line in raw.splitlines():
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        parts = line.split("\t")
        if len(parts) >= 7:
            domain, _, path, secure, expires, name, value = parts[:7]
            c = {
                "name": name,
                "value": value,
                "domain": domain,
                "path": path or "/",
                "secure": secure.upper() == "TRUE",
            }
            try:
                exp = int(expires)
                if exp > 0:
                    c["expires"] = exp
            except ValueError:
                pass
            cookies.append(c)
    return cookies


async def download_image_via_context(context, img_url: str, referer: str = "") -> tuple:
    if not img_url or img_url.startswith("data:"):
        raise ValueError("Empty or data URL")
    headers = {"Accept": "image/avif,image/webp,image/apng,image/*,*/*;q=0.8"}
    if referer:
        headers["Referer"] = referer
    resp = await context.request.get(img_url, headers=headers, timeout=12000)
    if not resp.ok:
        raise ValueError(f"HTTP {resp.status} for {img_url}")
    body = await resp.body()
    ct = resp.headers.get("content-type", "")
    return body, ct


async def extract_avatar_from_social_url(page, context, url: str, platform: str) -> tuple:
    await page.goto(url, wait_until="domcontentloaded", timeout=18000)
    await page.wait_for_timeout(random.randint(900, 1700))

    candidates = []
    if platform == "instagram":
        imgs = await page.evaluate(
            """() => Array.from(document.querySelectorAll('header img, main img'))
                .map(el => ({src: el.currentSrc || el.src || '', alt: el.alt || '', w: el.naturalWidth || el.width || 0}))
                .filter(x => x.src && !x.src.startsWith('data:'))"""
        )
        for im in imgs:
            if "profile" in im["alt"].lower() or "بر" in im["alt"] or im["w"] >= 64:
                candidates.append(im["src"])

    elif platform == "facebook":
        fb_imgs = await page.evaluate(
            """() => {
                const out = [];
                document.querySelectorAll('svg image').forEach(el => {
                    const href = el.getAttribute('xlink:href') || el.getAttribute('href') || '';
                    if (href.startsWith('http')) out.push(href);
                });
                document.querySelectorAll('img').forEach(el => {
                    const s = el.currentSrc || el.src || '';
                    if (s.includes('scontent') && (el.width >= 80 || el.naturalWidth >= 80)) out.push(s);
                });
                return out;
            }"""
        )
        candidates.extend(fb_imgs)

    elif platform in ("elmenus", "talabat", "web"):
        logo_imgs = await page.evaluate(
            """() => Array.from(document.querySelectorAll('img'))
                .filter(el => {
                    const s = ((el.src || '') + ' ' + (el.className || '') + ' ' + (el.alt || '')).toLowerCase();
                    return s.includes('logo') || s.includes('brand') || s.includes('vendor') || s.includes('restaurant');
                })
                .map(el => el.currentSrc || el.src || '')
                .filter(Boolean)"""
        )
        candidates.extend(logo_imgs)

    meta_img = await page.evaluate(
        """() => {
            const m = document.querySelector('meta[property="og:image"], meta[name="twitter:image"]');
            return m ? (m.getAttribute('content') || '') : '';
        }"""
    )
    if meta_img:
        candidates.append(html.unescape(meta_img))

    seen = set()
    for img_u in candidates:
        if not img_u or img_u in seen:
            continue
        seen.add(img_u)
        low = img_u.lower()
        if any(bad in low for bad in REJECT_URL_WORDS):
            continue
        if "static.cdninstagram.com" in low or "rsrc.php" in low:
            continue
        try:
            ib, ict = await download_image_via_context(context, img_u, referer=url)
            if platform == "facebook" and is_facebook_default_silhouette(img_u, ib):
                continue
            png = normalize_to_128_transparent_png(
                ib, ict, img_u, min_dim=48, strict_photo_filter=True, use_ai_rembg=True
            )
            return png, f"playwright-{platform}:{url}"
        except Exception:
            continue

    raise ValueError(f"No valid avatar extracted from {url}")


async def discover_social_or_delivery_urls(page, brand: dict) -> list:
    ar = (brand.get("name_ar") or "").split("(")[0].strip()
    en = (brand.get("name_en") or "").split("(")[0].strip()
    q_parts = [f'"{ar}"' if ar else "", f'"{en}"' if en else ""]
    q_name = " OR ".join([p for p in q_parts if p])
    query = f"({q_name}) مصر (site:elmenus.com OR site:talabat.com OR site:instagram.com OR site:facebook.com)"
    serp_url = "https://www.bing.com/search?q=" + urllib.parse.quote(query)

    await page.goto(serp_url, wait_until="domcontentloaded", timeout=16000)
    await page.wait_for_timeout(800)
    hrefs = await page.evaluate(
        """() => Array.from(document.querySelectorAll('#b_results li.b_algo h2 a, a[href]'))
            .map(a => a.href || '')
            .filter(h => h.startsWith('http'))"""
    )

    found = []
    seen = set()
    for h in hrefs:
        hl = h.lower()
        if "bing.com" in hl or "microsoft.com" in hl or "/p/" in hl or "/reel/" in hl or "/posts/" in hl or "/videos/" in hl:
            continue
        plat = None
        if "elmenus.com/" in hl:
            plat = "elmenus"
        elif "talabat.com/" in hl:
            plat = "talabat"
        elif "instagram.com/" in hl:
            plat = "instagram"
        elif "facebook.com/" in hl and "/photos" not in hl and "sharer" not in hl:
            plat = "facebook"
        if plat and h not in seen:
            seen.add(h)
            found.append((plat, h))
        if len(found) >= 5:
            break
    return found


async def process_brand_playwright(sem, context, brand: dict, out_dir: str, force: bool, min_delay: float, max_delay: float) -> dict:
    bid = brand["id"]
    fname = brand["filename"]
    dest = os.path.join(out_dir, fname)

    if not force and os.path.isfile(dest) and os.path.getsize(dest) > 250:
        return {"id": bid, "filename": fname, "ok": True, "tier": "cached", "source": "cached-disk"}

    async with sem:
        await asyncio.sleep(random.uniform(min_delay, max_delay))
        page = await context.new_page()
        try:
            targets = []
            if brand.get("ig_handle"):
                igh = brand["ig_handle"].strip("@/ ")
                targets.append(("instagram", f"https://www.instagram.com/{igh}/"))
            if brand.get("fb_handle"):
                fbh = brand["fb_handle"].strip("@/ ")
                targets.append(("facebook", f"https://www.facebook.com/{fbh}"))
            if brand.get("snap_handle"):
                snh = brand["snap_handle"].strip("@/ ")
                targets.append(("web", f"https://www.snapchat.com/add/{snh}"))

            for cand in (brand.get("candidate_handles") or [])[:2]:
                ch = cand.strip("@/ ")
                targets.append(("instagram", f"https://www.instagram.com/{ch}/"))
                targets.append(("facebook", f"https://www.facebook.com/{ch}"))

            for plat, u in targets:
                try:
                    png, src = await extract_avatar_from_social_url(page, context, u, plat)
                    with open(dest, "wb") as f:
                        f.write(png)
                    return {"id": bid, "filename": fname, "ok": True, "tier": "social", "source": src}
                except Exception:
                    continue

            try:
                discovered = await discover_social_or_delivery_urls(page, brand)
                for plat, u in discovered:
                    try:
                        png, src = await extract_avatar_from_social_url(page, context, u, plat)
                        with open(dest, "wb") as f:
                            f.write(png)
                        return {"id": bid, "filename": fname, "ok": True, "tier": "search", "source": src}
                    except Exception:
                        continue
            except Exception:
                pass

            return {"id": bid, "filename": fname, "ok": False, "tier": "missing", "source": "not-found"}
        finally:
            await page.close()


async def async_main(args):
    try:
        from playwright.async_api import async_playwright
    except ImportError:
        print(
            "ERROR: Playwright is not installed.\n"
            "Install it with:\n"
            "  pip install playwright\n"
            "  playwright install chromium",
            file=sys.stderr,
        )
        sys.exit(1)

    os.makedirs(args.out_dir, exist_ok=True)
    manifest = json.load(open(args.manifest, "r", encoding="utf-8"))
    brands = manifest["brands"]
    brands_by_id = {b["id"]: b for b in brands}

    missing_brands = [
        b for b in brands
        if args.force or not (os.path.isfile(os.path.join(args.out_dir, b["filename"])) and os.path.getsize(os.path.join(args.out_dir, b["filename"])) > 250)
    ]
    if args.limit > 0:
        missing_brands = missing_brands[: args.limit]

    print(
        f"Playwright Social/Delivery Pass: {len(missing_brands)} missing brands to inspect "
        f"(out of {len(brands)} total; existing logos untouched)."
    )
    if not missing_brands:
        print("All brands already have valid 128x128 PNG logos!")
        return

    cookies = parse_cookies_file(args.cookies)
    if cookies:
        print(f"Loaded {len(cookies)} session cookies from {args.cookies}")

    sem = asyncio.Semaphore(max(1, args.concurrency))
    t0 = time.time()

    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=not args.headed)
        context = await browser.new_context(
            user_agent=BROWSER_UA,
            viewport={"width": 1280, "height": 840},
            locale="ar-EG",
        )
        if cookies:
            await context.add_cookies(cookies)

        tasks = [
            process_brand_playwright(sem, context, b, args.out_dir, args.force, args.min_delay, args.max_delay)
            for b in missing_brands
        ]
        new_results = []
        done = 0
        for coro in asyncio.as_completed(tasks):
            res = await coro
            new_results.append(res)
            done += 1
            if done % 10 == 0 or done == len(missing_brands):
                newly_ok = sum(1 for r in new_results if r["ok"] and r["tier"] != "cached")
                print(f"  [{done:3d}/{len(missing_brands)}] newly_fetched={newly_ok} (latest: {res['id']} -> {res['source'][:60]})")

        await context.close()
        await browser.close()

    res_by_id = {r["id"]: r for r in new_results}
    all_results = []
    for b in brands:
        bid = b["id"]
        fn = b["filename"]
        fp = os.path.join(args.out_dir, fn)
        if bid in res_by_id:
            all_results.append(res_by_id[bid])
        elif os.path.isfile(fp) and os.path.getsize(fp) > 250:
            all_results.append({"id": bid, "filename": fn, "ok": True, "tier": "cached", "source": "cached-disk"})
        else:
            all_results.append({"id": bid, "filename": fn, "ok": False, "tier": "missing", "source": "not-found"})

    generate_preview_html(args.preview_html, brands_by_id, all_results, args.out_dir)

    ok_ids = sorted(r["id"] for r in all_results if r["ok"])
    parent_assets = os.path.abspath(os.path.join(HERE, "..", "assets"))
    cfg_path = os.path.join(parent_assets, "masroof-config.v1.js")
    if update_masroof_config(cfg_path, ok_ids):
        print(f"Updated {cfg_path} with {len(ok_ids)} total active brand logos!")

    dt = time.time() - t0
    newly_saved = sum(1 for r in new_results if r["ok"] and r["tier"] != "cached")
    print(f"\nPlaywright pass finished in {dt:.1f}s! Newly saved: {newly_saved} | Total active PNGs: {len(ok_ids)}/{len(brands)}")
    print(f"Visual QA Preview updated: {args.preview_html}")


def main():
    parent_assets = os.path.abspath(os.path.join(HERE, "..", "assets"))
    in_pwa = os.path.isfile(os.path.join(parent_assets, "masroof-config.v1.js"))
    default_out = os.path.join(parent_assets, "logos") if in_pwa else os.path.join(HERE, "logos")
    default_preview = (
        os.path.abspath(os.path.join(HERE, "..", "preview_logos.html"))
        if in_pwa
        else os.path.join(HERE, "preview_logos.html")
    )

    ap = argparse.ArgumentParser(description="Playwright Headless Social & Delivery Logo Fetcher for Masroof")
    ap.add_argument("--manifest", default=os.path.join(HERE, "brand_domains_412.json"))
    ap.add_argument("--out-dir", default=default_out)
    ap.add_argument("--preview-html", default=default_preview)
    ap.add_argument("--cookies", default="", help="Optional cookies.json or Netscape cookies.txt for Instagram/Facebook login walls")
    ap.add_argument("--concurrency", type=int, default=2)
    ap.add_argument("--min-delay", type=float, default=1.5)
    ap.add_argument("--max-delay", type=float, default=3.8)
    ap.add_argument("--limit", type=int, default=0)
    ap.add_argument("--headed", action="store_true")
    ap.add_argument("--force", action="store_true")
    args = ap.parse_args()

    asyncio.run(async_main(args))


if __name__ == "__main__":
    main()
