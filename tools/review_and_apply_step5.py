#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
MASROOF — Step 5 Interactive Visual Review & One-Click Apply Server
===================================================================
 fulfills Step 5 without manual file deletion or manual config editing:
  1) Launches a local review page in your browser (`http://127.0.0.1:8765`) displaying all
     downloaded logos in `assets/logos/` grouped by source tier (`official`, `domain`, `social`, `search`, `cached`).
  2) Click any unwanted logo to mark it red (Rejected), then click "Save & Apply Directly":
     - Moves rejected PNGs safely to `assets/logos/_rejected/` (or deletes them if `--hard-delete` is set)
     - Updates `window.MASROOF_UPLOADED_LOGOS` in `assets/masroof-config.v1.js` immediately!
  3) Also supports headless CLI pruning (used by GitHub Actions):
     `python3 tools/review_and_apply_step5.py --prune-ids "id1,id2,id3"`
"""

import argparse
import http.server
import json
import os
import re
import shutil
import socketserver
import threading
import urllib.parse
import webbrowser

HERE = os.path.dirname(os.path.abspath(__file__))


def resolve_paths():
    parent = os.path.abspath(os.path.join(HERE, ".."))
    assets_dir = os.path.join(parent, "assets")
    if not os.path.isdir(assets_dir):
        assets_dir = os.path.join(HERE, "assets")
    logos_dir = os.path.join(assets_dir, "logos")
    config_js = os.path.join(assets_dir, "masroof-config.v1.js")
    manifest_json = os.path.join(HERE, "brand_domains_412.json")
    if not os.path.isfile(manifest_json):
        manifest_json = os.path.join(parent, "brand_domains_412.json")
    return parent, assets_dir, logos_dir, config_js, manifest_json


def sync_config_js(config_path: str, approved_ids: list) -> bool:
    if not os.path.isfile(config_path):
        return False
    txt = open(config_path, "r", encoding="utf-8").read()
    ids_json = json.dumps(sorted(set(approved_ids)), ensure_ascii=False)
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


def collect_logo_items(logos_dir: str, manifest_json: str) -> list:
    os.makedirs(logos_dir, exist_ok=True)
    brands_by_id = {}
    if os.path.isfile(manifest_json):
        try:
            doc = json.load(open(manifest_json, "r", encoding="utf-8"))
            brands_by_id = {b["id"]: b for b in doc.get("brands", [])}
        except Exception:
            brands_by_id = {}

    report_by_id = {}
    rep_path = os.path.join(logos_dir, "fetch_report.json")
    if os.path.isfile(rep_path):
        try:
            rep = json.load(open(rep_path, "r", encoding="utf-8"))
            for d in rep.get("details", []):
                if isinstance(d, dict) and d.get("id"):
                    report_by_id[d["id"]] = d
        except Exception:
            report_by_id = {}

    items = []
    for fn in sorted(os.listdir(logos_dir)):
        if not fn.lower().endswith(".png"):
            continue
        fp = os.path.join(logos_dir, fn)
        if not os.path.isfile(fp) or os.path.getsize(fp) <= 200:
            continue
        bid = os.path.splitext(fn)[0]
        b = brands_by_id.get(bid, {})
        r = report_by_id.get(bid, {})
        items.append({
            "id": bid,
            "filename": fn,
            "name_ar": b.get("name_ar", bid),
            "name_en": b.get("name_en", bid),
            "tier": r.get("tier", "cached"),
            "source": r.get("source", "disk"),
        })
    return items


def apply_rejection(logos_dir: str, config_js: str, rejected_ids: list, hard_delete: bool = False) -> dict:
    rej_set = {x.strip() for x in rejected_ids if x and x.strip()}
    trash_dir = os.path.join(logos_dir, "_rejected")
    if rej_set and not hard_delete:
        os.makedirs(trash_dir, exist_ok=True)

    removed = []
    for bid in sorted(rej_set):
        fp = os.path.join(logos_dir, f"{bid}.png")
        if os.path.isfile(fp):
            if hard_delete:
                os.remove(fp)
            else:
                shutil.move(fp, os.path.join(trash_dir, f"{bid}.png"))
            removed.append(bid)

    remaining_ids = sorted(
        os.path.splitext(fn)[0]
        for fn in os.listdir(logos_dir)
        if fn.lower().endswith(".png") and os.path.isfile(os.path.join(logos_dir, fn)) and os.path.getsize(os.path.join(logos_dir, fn)) > 200
    )
    cfg_updated = sync_config_js(config_js, remaining_ids)
    return {
        "ok": True,
        "removed_count": len(removed),
        "removed_ids": removed,
        "approved_count": len(remaining_ids),
        "config_updated": cfg_updated,
    }


def build_interactive_ui_html(items: list) -> str:
    data_json = json.dumps(items, ensure_ascii=False)
    return f"""<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1"/>
  <title>مصروفي — الخطوة 5: المراجعة والاعتماد الفوري للشعارات</title>
  <style>
    :root {{ --bg:#0d2036; --card:#132a46; --gold:#d4af37; --txt:#f8fafc; --muted:#94a3b8; --bad:#ef4444; --ok:#16a34a; }}
    * {{ box-sizing:border-box; font-family: system-ui, -apple-system, "Segoe UI", sans-serif; }}
    body {{ margin:0; padding:24px; background:var(--bg); color:var(--txt); }}
    .top {{ display:flex; flex-wrap:wrap; gap:12px; align-items:center; justify-content:space-between; margin-bottom:18px; background:var(--card); padding:16px 20px; border-radius:14px; border:1px solid rgba(212,175,55,0.3); position:sticky; top:12px; z-index:20; box-shadow:0 10px 25px rgba(0,0,0,0.35); }}
    .filters {{ display:flex; flex-wrap:wrap; gap:8px; align-items:center; }}
    button, input {{ padding:8px 14px; border-radius:8px; border:1px solid rgba(255,255,255,0.18); background:#091728; color:var(--txt); cursor:pointer; font-size:13px; }}
    button.active {{ background:var(--gold); color:#091728; font-weight:700; border-color:var(--gold); }}
    button.apply-btn {{ background:var(--ok); border-color:var(--ok); font-weight:700; }}
    .status {{ margin-bottom:16px; padding:12px 16px; border-radius:10px; background:#091728; border:1px solid var(--gold); display:none; font-size:14px; }}
    .grid {{ display:grid; grid-template-columns:repeat(auto-fill, minmax(155px, 1fr)); gap:14px; }}
    .item {{ background:var(--card); border:2px solid transparent; border-radius:12px; padding:12px; text-align:center; cursor:pointer; transition:0.15s; }}
    .item:hover {{ border-color:rgba(212,175,55,0.5); transform:translateY(-2px); }}
    .item.rejected {{ border-color:var(--bad); opacity:0.38; }}
    .thumb {{ width:74px; height:74px; margin:0 auto 8px; background:repeating-conic-gradient(#1e3a5f 0% 25%, #152c4a 0% 50%) 50% / 14px 14px; border-radius:12px; display:grid; place-items:center; padding:6px; }}
    .thumb img {{ max-width:100%; max-height:100%; object-fit:contain; }}
    .ar {{ font-weight:700; font-size:13px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }}
    .en {{ color:var(--muted); font-size:11px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }}
    .badge {{ display:inline-block; margin-top:6px; padding:2px 8px; border-radius:99px; font-size:10px; background:#091728; color:var(--gold); }}
  </style>
</head>
<body>
  <div class="top">
    <div>
      <h2 style="margin:0 0 4px;color:var(--gold)">الخطوة 5: مراجعة واعتماد الشعارات بضغطة زر</h2>
      <div style="font-size:13px;color:var(--muted)">انقر على أي شعار غير مناسب لتحديده بالأحمر، ثم اضغط <b>اعتماد وحفظ مباشر</b> لنقله خارج المجلد وتحديث <code>masroof-config.v1.js</code> تلقائيًا.</div>
    </div>
    <div class="filters">
      <input id="q" type="search" placeholder="بحث بالاسم أو الكود..." oninput="render()"/>
      <button class="active" onclick="setTier('all', this)">الكل (<span id="cnt-all">{len(items)}</span>)</button>
      <button onclick="setTier('social', this)">سوشيال ميديا</button>
      <button onclick="setTier('search', this)">بحث / توصيل</button>
      <button onclick="setTier('official', this)">رسمي / ويكي</button>
      <button onclick="setTier('domain', this)">نطاق الموقع</button>
      <button onclick="setTier('cached', this)">محفوظ مسبقًا</button>
      <button class="apply-btn" onclick="applyChanges()">اعتماد وحفظ مباشر (<span id="rej-cnt">0</span> مستبعد)</button>
    </div>
  </div>
  <div id="status" class="status"></div>
  <div id="grid" class="grid"></div>
  <script>
    let ITEMS = {data_json};
    let curTier = 'all';
    const rejected = new Set();
    function setTier(t, btn) {{
      curTier = t;
      document.querySelectorAll('.filters button:not(.apply-btn)').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      render();
    }}
    function toggle(id) {{
      if (rejected.has(id)) rejected.delete(id); else rejected.add(id);
      document.getElementById('rej-cnt').textContent = rejected.size;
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
        d.innerHTML = `<div class="thumb"><img src="/logos/${{it.filename}}" loading="lazy"/></div>`
          + `<div class="ar">${{it.name_ar}}</div><div class="en">${{it.name_en}}</div>`
          + `<span class="badge">${{it.tier}}</span>`;
        g.appendChild(d);
      }});
    }}
    async function applyChanges() {{
      const st = document.getElementById('status');
      st.style.display = 'block';
      st.textContent = 'جارٍ تطبيق التعديلات وتحديث masroof-config.v1.js ...';
      const resp = await fetch('/api/apply', {{
        method: 'POST',
        headers: {{'Content-Type': 'application/json'}},
        body: JSON.stringify({{rejected_ids: Array.from(rejected)}})
      }});
      const res = await resp.json();
      if (res.ok) {{
        ITEMS = ITEMS.filter(x => !rejected.has(x.id));
        rejected.clear();
        document.getElementById('rej-cnt').textContent = '0';
        document.getElementById('cnt-all').textContent = ITEMS.length;
        st.innerHTML = `✅ تم الحفظ بنجاح! استُبعد <b>${{res.removed_count}}</b> شعار، وتم تسجيل <b>${{res.approved_count}}</b> شعار معتمد في <code>assets/masroof-config.v1.js</code>.`;
        render();
      }}
    }}
    render();
  </script>
</body>
</html>"""


def main():
    _, _, logos_dir, config_js, manifest_json = resolve_paths()

    ap = argparse.ArgumentParser(description="Step 5 Visual Review Server & CLI Pruner")
    ap.add_argument("--logos-dir", default=logos_dir)
    ap.add_argument("--config-js", default=config_js)
    ap.add_argument("--manifest", default=manifest_json)
    ap.add_argument("--port", type=int, default=8765)
    ap.add_argument("--prune-ids", default="", help="Comma-separated brand IDs to remove headlessly (e.g. for GitHub Actions)")
    ap.add_argument("--hard-delete", action="store_true", help="Delete rejected PNGs instead of moving to _rejected/")
    args = ap.parse_args()

    if args.prune_ids.strip():
        ids = [x.strip() for x in re.split(r"[,\s]+", args.prune_ids) if x.strip()]
        res = apply_rejection(args.logos_dir, args.config_js, ids, hard_delete=args.hard_delete)
        print(json.dumps(res, ensure_ascii=False, indent=2))
        return

    # Even before any click, sync masroof-config.v1.js with current disk PNGs
    apply_rejection(args.logos_dir, args.config_js, [], hard_delete=args.hard_delete)

    class Handler(http.server.BaseHTTPRequestHandler):
        def log_message(self, fmt, *a):
            return

        def do_GET(self):
            parsed = urllib.parse.urlparse(self.path)
            if parsed.path in ("/", "/index.html"):
                items = collect_logo_items(args.logos_dir, args.manifest)
                body = build_interactive_ui_html(items).encode("utf-8")
                self.send_response(200)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)
                return
            if parsed.path.startswith("/logos/"):
                fn = os.path.basename(parsed.path)
                fp = os.path.join(args.logos_dir, fn)
                if os.path.isfile(fp):
                    data = open(fp, "rb").read()
                    self.send_response(200)
                    self.send_header("Content-Type", "image/png")
                    self.send_header("Cache-Control", "no-cache")
                    self.send_header("Content-Length", str(len(data)))
                    self.end_headers()
                    self.wfile.write(data)
                    return
            self.send_error(404)

        def do_POST(self):
            if self.path == "/api/apply":
                length = int(self.headers.get("Content-Length", "0"))
                payload = json.loads(self.rfile.read(length).decode("utf-8") or "{}")
                rej = payload.get("rejected_ids", [])
                res = apply_rejection(args.logos_dir, args.config_js, rej, hard_delete=args.hard_delete)
                body = json.dumps(res, ensure_ascii=False).encode("utf-8")
                self.send_response(200)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)
                return
            self.send_error(404)

    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(("127.0.0.1", args.port), Handler) as httpd:
        url = f"http://127.0.0.1:{args.port}"
        print(f"\n[Step 5 Visual QA] Open in your browser: {url}")
        print("Press Ctrl+C in this window when you finish reviewing.\n")
        threading.Timer(0.8, lambda: webbrowser.open(url)).start()
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nReview server closed.")


if __name__ == "__main__":
    main()
