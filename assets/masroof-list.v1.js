/* v112: approved expense list design. Data and actions come from the app (window.__mx). */
(function () {
  var st = { all: false, closed: {}, cat: '', q: '', from: '', to: '', open: {} }, root = null, sig = '';
  var css = document.createElement('style');
  css.textContent = '.mx-on>.toolbar,.mx-on>.table-panel{display:none!important}'
    + '#mx .h{display:flex;justify-content:space-between;align-items:center;margin:4px}#mx h2{font-size:18px;margin:0}'
    + '#mx .lnk{all:unset;cursor:pointer;font-size:13px;font-weight:700}#mx .lnk u{text-decoration:none;color:#4169e1;font-size:18px}'
    + '#mx .dh{all:unset;cursor:pointer;display:flex;justify-content:space-between;width:100%;box-sizing:border-box;padding:12px 8px 6px;font-size:13px;font-weight:700;color:var(--ink-faint,#8795a5)}#mx .dh em{font-style:normal;color:#4169e1}#mx .tt{color:#16a37b}'
    + '#mx .card{background:var(--surface,#fff);border:1px solid var(--line,#e6e9ee);border-radius:18px}#mx .row{display:flex;align-items:center;gap:8px;padding:10px;border-bottom:1px solid var(--line,#edf0f3)}#mx .row:last-child{border:0}'
    + '#mx .av{position:relative;flex:0 0 44px;height:44px;border-radius:50%;border:1px solid var(--line,#dfe3e8);display:flex;align-items:center;justify-content:center;font-size:21px}#mx .av img{width:100%;height:100%;border-radius:50%;object-fit:contain}#mx .av>b{position:absolute;left:-5px;bottom:-5px;font-size:17px;line-height:1}'
    + '#mx .mid{flex:1;min-width:0}#mx .nm{font-size:14px;font-weight:700;overflow-wrap:break-word}#mx .nt{font-size:11px;line-height:15px;opacity:.7;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}#mx .nt.open{display:block}'
    + '#mx .rc{display:flex;gap:3px}#mx .rc img{width:30px;height:38px;object-fit:cover;border-radius:6px;cursor:pointer}'
    + '#mx .am{flex:0 0 auto;min-width:48px;text-align:center}#mx .am strong{display:block;font-size:15px}#mx .am small{font-size:10px;opacity:.55}'
    + '#mx .ac{display:flex;flex-direction:column;gap:4px}#mx .ac button{all:unset;cursor:pointer;width:28px;height:28px;text-align:center;font-size:14px}'
    + '#mx .f{display:flex;gap:8px;margin-top:8px}#mx .f>*{flex:1 1 0;min-width:0;height:40px;box-sizing:border-box;background:var(--surface,#fff);color:inherit;border:1px solid var(--line,#d9dee5);border-radius:12px;padding:0 10px;font:inherit;font-size:12px;display:flex;align-items:center;gap:4px}#mx .f input[type=date]{all:unset;flex:1;min-width:0;font-size:12px}';
  css.textContent += 'html body #mx .f label input[type=date]:not(#_):not(#__){height:30px!important;min-height:0!important;max-height:30px!important;border:0!important;background:transparent!important;box-shadow:none!important;padding:0!important;margin:0!important;width:100%!important;min-width:0!important;font-size:12px!important}';
  css.textContent += 'html body .expenses-page-section.mx-on>:is(.toolbar,.table-panel,.masroof-exp-toggle-bar):not(#_):not(#__){display:none!important}'
    + '#mx .am{flex:0 0 62px;text-align:center}#mx .rc{flex:0 0 42px;justify-content:center;align-items:center}#mx .rc img+img{display:none}'
    + '#mx .av>b{left:-7px;bottom:-6px;width:22px;height:22px;border-radius:50%;background:#fff;border:1px solid #d9dee5;display:flex;align-items:center;justify-content:center;font-size:13px}'
    + '#mx .f{display:grid;grid-template-columns:minmax(0,1fr) 40px minmax(0,1fr);gap:6px}#mx .f>.gap{border:0;background:none;padding:0}'
    + 'html body #mx .f>button.clr:not(#_):not(#__){all:unset;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#4169e1;line-height:1}#mx .clr b{font-size:19px}#mx .clr small{font-size:9px;font-weight:700;margin-top:2px}';
  css.textContent += '.expenses-page-section #mx .top{position:sticky;top:var(--mx-top,66px);z-index:6;background:var(--paper,#f1f3f6);padding:4px 0 6px}html[data-theme=dark] .expenses-page-section #mx .top{background:#101923}';
  addEventListener('scroll', function () { var hd = document.querySelector('.topbar'); if (hd) document.documentElement.style.setProperty('--mx-top', Math.max(0, hd.getBoundingClientRect().bottom) + 'px'); }, { passive: true });
  document.head.appendChild(css);
  function isAr() { return !document.querySelector('.is-english'); }
  function T(a, e) { return isAr() ? a : e; }
  function el(tag, cls, text, on) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    if (on) { e.onclick = on; if (tag === 'button') e.type = 'button'; }
    return e;
  }
  var PAY = { cash: ['نقد', 'Cash'], card: ['بطاقة', 'Card'], wallet: ['محفظة', 'Wallet'] };
  function pay(id) {
    var n = {};
    try { n = JSON.parse(localStorage.getItem('masroof-payment-method-names-v1') || '{}') || {}; } catch (e) {}
    var x = n[id];
    return x ? T(x.ar || x.en, x.en || x.ar) : PAY[id] ? T(PAY[id][0], PAY[id][1]) : (id || '');
  }
  function groups() { var d = window.MasroofCategoriesDB; return d ? d.getTree().expenses : []; }
  function num(n) { return (+n || 0).toLocaleString('en-US', { maximumFractionDigits: 1 }); }
  function guessSub(x, g) {
    var note = String(x.note || ''), subs = g.subcategories || [];
    var hit = subs.filter(function (c) { return note.indexOf(c.ar) > -1 && c.ar; })[0];
    if (hit) return hit;
    try {
      var r = window.MasroofCategoriesDB.classifyText((x.shopName || '') + ' ' + note, groups());
      if (r && r.code === x.category) return subs.filter(function (c) { return c.id === r.subId; })[0] || {};
    } catch (e) {}
    return {};
  }
  /* display only: drop a leading category label from the note; stored note is unchanged */
  function cleanNote(note) {
    var parts = String(note || '').split(' · ');
    var head = parts[0].replace(/[^\u0600-\u06FFa-zA-Z0-9 &\/]/g, '').trim();
    var names = [];
    groups().forEach(function (g) {
      [g].concat(g.subcategories || []).forEach(function (c) { [c.ar, c.en].forEach(function (n) { if (n) names.push(n.replace(/[^\u0600-\u06FFa-zA-Z0-9 &\/]/g, '').trim()); }); });
    });
    if (names.indexOf(head) > -1) parts.shift();
    return parts.join(' · ');
  }
  function row(x) {
    var g = groups().filter(function (c) { return c.code === x.category; })[0] || {};
    var s = (g.subcategories || []).filter(function (c) { return c.id === x.subcategory; })[0] || {};
    var r = el('div', 'row'), av = el('div', 'av'), badge = null;
    try { badge = window.MasroofBrands && window.MasroofBrands.createBadgeEl(x.shopName, x.note, 'lg'); } catch (e) {}
    var img = badge && badge.querySelector && badge.querySelector('img');
    var main = el('span', '', g.icon || '🧾');
    if (img) {
      var logo = el('img'); logo.alt = x.shopName || ''; logo.onerror = function () { logo.replaceWith(main); }; logo.src = img.src;
      av.appendChild(logo);
    } else av.appendChild(main);
    if (!s.icon && x.subcategory !== '' && window.MasroofSubFor) { var sid = window.MasroofSubFor(x); s = (g.subcategories || []).filter(function (c) { return c.id === sid; })[0] || {}; }
    if (s.icon) av.appendChild(el('b', '', s.icon));
    var mid = el('div', 'mid');
    mid.appendChild(el('div', 'nm', x.shopName || T(s.ar || g.ar || '', s.en || g.en || '')));
    var note = cleanNote(x.note);
    if (note) {
      var nt = el('div', 'nt' + (st.open[x.id] ? ' open' : ''), note, function () { st.open[x.id] = !st.open[x.id]; nt.classList.toggle('open'); });
      mid.appendChild(nt);
    }
    r.appendChild(av); r.appendChild(mid);
    var am = el('div', 'am'), st_ = el('strong'), parts = num(x.amount).split('.'); st_.dir = 'rtl'; var nb = el('bdi'); nb.dir = 'ltr'; nb.appendChild(document.createTextNode(parts[0])); st_.appendChild(nb); if (parts[1]) nb.appendChild(el('i', '', '.' + parts[1])); st_.appendChild(el('span', 'mx-cur', ' ' + window.MasroofCur(isAr()))); am.appendChild(st_); am.appendChild(el('small', '', pay(x.paymentMethod))); r.appendChild(am);
    var pics = x.receiptImages || (x.receiptImage ? [x.receiptImage] : []);
    var rc = el('div', 'rc');
    if (pics.length) {
      pics.slice(0, 2).forEach(function (src) {
        var p = el('img'); p.src = src; p.loading = 'lazy'; p.decoding = 'async'; p.alt = T('صورة الفاتورة', 'Receipt'); p.onclick = function () { window.__mx.view(src); };
        rc.appendChild(p);
      });
    }
    r.appendChild(rc);
    var ac = el('div', 'ac');
    var ed = el('button', '', '✏️', function () { window.MasroofEditFull(x.id); }); ed.setAttribute('aria-label', T('تعديل', 'Edit'));
    var del = el('button', '', '🗑️', function () { window.__mx.del(x.id); }); del.setAttribute('aria-label', T('حذف', 'Delete'));
    ac.appendChild(ed); ac.appendChild(del); r.appendChild(ac);
    return r;
  }
  function sorted(list) {
    return list.slice().sort(function (a, b) {
      return String(b.date).localeCompare(String(a.date)) || String(b.time || b.createdAt || '').localeCompare(String(a.time || a.createdAt || ''));
    });
  }
  var body;
  function drawDays(list) {
    var days = [], by = {}, full = {};
    list.forEach(function (x) { full[x.date] = (full[x.date] || 0) + (+x.amount || 0); });
    sorted(wasHome ? sorted(list).slice(0, 5) : list).forEach(function (x) { if (!by[x.date]) { by[x.date] = []; days.push(x.date); } by[x.date].push(x); });
    if (st.all) {
      days = days.filter(function (d) { return (!st.from || d >= st.from) && (!st.to || d <= st.to); });
      days.forEach(function (d) {
        by[d] = by[d].filter(function (x) { return (!st.cat || x.category === st.cat) && (!st.q || String(x.shopName || '').toLowerCase().indexOf(st.q.toLowerCase()) > -1); });
      });
      days = days.filter(function (d) { return by[d].length; });
    } else if (!wasHome) {
      var n = 0, k = 0;
      while (k < days.length && (n < 5 || k < 3)) n += by[days[k++]].length;
      days = days.slice(0, k);
    }
    body.textContent = '';
    days.forEach(function (d, i) {
      if (st.closed[d] === undefined) st.closed[d] = !wasHome && i > 2;
      var total = wasHome ? full[d] : by[d].reduce(function (s, x) { return s + (+x.amount || 0); }, 0);
      var h = el('button', 'dh', null, function () { st.closed[d] = !st.closed[d]; drawDays(window.__mx.all()); });
      var left = el('span', '', new Date(d + 'T12:00:00').toLocaleDateString(T('ar-EG', 'en-GB'), { day: 'numeric', month: 'long' }) + ' ');
      left.appendChild(el('em', '', st.closed[d] ? T('‹', '›') : '⌄'));
      h.appendChild(left); var tt = el('span', 'tt', num(total)); tt.appendChild(el('span', 'mx-cur', ' ' + window.MasroofCur(isAr()))); h.appendChild(tt);
      body.appendChild(h);
      if (st.closed[d]) return;
      var card = el('div', 'card');
      by[d].forEach(function (x) { card.appendChild(row(x)); });
      body.appendChild(card);
    });
    if (!days.length) body.appendChild(el('p', '', T('لا توجد نتائج', 'No results')));
  }
  function draw() {
    var list = window.__mx.all();
    root.textContent = '';
    var h = el('div', 'h');
    h.appendChild(el('h2', '', st.all ? T('كل المصروفات', 'All expenses') : wasHome ? T('آخر 5 حركات', 'Last 5 transactions') : T('أحدث المصروفات', 'Latest expenses')));
    var link = el('button', 'lnk', st.all ? T('إغلاق ✕', 'Close ✕') : T('عرض الكل ', 'View all ') + list.length + ' ', function () {
      if (wasHome) {
        var more = document.querySelector('.recent-panel .text-action');
        if (more) { goAll = true; more.click(); }
        return;
      }
      st.all = !st.all; st.cat = st.q = st.from = st.to = ''; draw();
    });
    if (!st.all) link.appendChild(el('u', '', T('‹', '›')));
    h.appendChild(link); var top = el('div', 'top'); top.appendChild(h); root.appendChild(top);
    if (st.all) {
      var f1 = el('div', 'f'), sel = el('select'), q = el('input');
      [['', T('كل التصنيفات', 'All categories')]].concat(groups().map(function (g) { return [g.code, (g.icon || '') + ' ' + T(g.ar, g.en)]; })).forEach(function (o) {
        var op = el('option', '', o[1]); op.value = o[0]; sel.appendChild(op);
      });
      sel.value = st.cat; sel.onchange = function () { st.cat = sel.value; drawDays(list); };
      q.placeholder = T('🔍 اسم المتجر', '🔍 Shop name'); q.value = st.q; q.oninput = function () { st.q = q.value; drawDays(list); };
      f1.appendChild(sel); f1.appendChild(q); top.appendChild(f1);
      var f2 = el('div', 'f'), inputs = [];
      [['from', T('من:', 'From:')], ['to', T('إلى:', 'To:')]].forEach(function (p, n) {
        var box = el('label', '', p[1]), i = el('input'); i.type = 'date'; i.value = st[p[0]];
        i.onchange = function () { st[p[0]] = i.value; drawDays(list); };
        inputs.push(i); box.appendChild(i); f2.appendChild(box);
        if (!n) {
          var clr = el('button', 'clr', null, function () { st.from = st.to = ''; inputs.forEach(function (x) { x.value = ''; }); drawDays(list); });
          clr.appendChild(el('b', '', '↻')); clr.appendChild(el('small', '', 'Clear'));
          f2.appendChild(clr);
        }
      });
      f1.insertBefore(el('span', 'gap'), q);
      top.appendChild(f2);
    }
    body = el('div'); root.appendChild(body); drawDays(list);
  }
  var goAll = false, wasHome = false, lastData = null;
  function sync() {
    var sec = document.querySelector('.expenses-page-section'), home = false;
    var has = sec && window.__mx && sec.querySelector('.table-panel table');
    if (!sec) {
      sec = document.querySelector('.recent-panel');
      has = sec && window.__mx && sec.querySelector('.expense-list');
      home = true;
    }
    if (!has) { if (root) { root.remove(); root = null; } if (sec && sec.classList.contains('mx-on')) sec.classList.remove('mx-on'); return; }
    if (home) st.all = false;
    else if (goAll) { goAll = false; st.all = true; st.cat = st.q = st.from = st.to = ''; sig = ''; }
    var data = window.__mx.all(), next = isAr() + '|' + home;
    if (!root || root.parentNode !== sec) { root = el('div'); root.id = 'mx'; sec.appendChild(root); sig = ''; }
    if (!sec.classList.contains('mx-on')) sec.classList.add('mx-on');
    wasHome = home;
    if (next !== sig || data !== lastData) { sig = next; lastData = data; draw(); }
  }
  css.textContent += 'html body .expenses-page-section:has(>.table-panel table)>:is(.toolbar,.table-panel):not(#_):not(#__):not(#___){display:none!important}';
  new MutationObserver(sync).observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class'] });
  css.textContent += 'html body .recent-panel:has(>.expense-list)>:not(#mx):not(#_):not(#__){display:none!important}'
    + 'html body .recent-panel.mx-on:not(#_):not(#__){background:none!important;border:0!important;box-shadow:none!important;padding:0!important}';
  css.textContent += '#mx .av>b{width:26px;height:26px;font-size:15.5px;left:-8px;bottom:-7px}';
  setInterval(sync, 400);
  var hooked = false;
  (function hook() {
    if (window.MasroofBrands && window.MasroofBrands.subscribe) { if (!hooked) { hooked = true; window.MasroofBrands.subscribe(function () { sig = ''; sync(); }); } }
    else setTimeout(hook, 200);
  })();
})();

/* v115: approved layout and report tweaks */
(function(){var s=document.createElement('style');s.textContent=
'html body #mx .av{margin-inline-end:6px;border-color:rgba(18,39,61,.07)!important}html body #mx .av>b:not(#_){width:30px;height:30px;font-size:18px;left:-10px;bottom:-9px;border-color:rgba(18,39,61,.07)!important}'
+'#mx .av>span,#mx .av>b{filter:drop-shadow(0 2px 2px rgba(0,0,0,.28))}#mx .am strong i{font-style:normal;font-size:.6em}'
+'html[data-theme=dark] body #mx .card,html[data-theme=dark] body #mx .card *:not(#_):not(#__){color:#1f2328!important;opacity:1}html[data-theme=dark] body #mx .card{background:#fff!important}'
+'html body .topbar .avatar:not(#_):not(#__){display:none!important}'
+'html body .page-heading .overline:not(#_):not(#__):not(#___){font-size:17px!important;line-height:1.5!important;letter-spacing:0!important}html body .page-heading h1:not(#_):not(#__){font-size:12.6px!important;line-height:1.5!important;margin:2px 0!important}'
+'html body .report-panel.masroof-subcat-hidden:not(#_){display:none!important}html body .report-total span:not(#_),html body :is(.report-panel,.masroof-subcat-panel) .panel-title h2:not(#_){display:none!important}'
+'html body .recharts-cartesian-axis.yAxis text:not(#_),html body .recharts-yAxis text:not(#_){font-size:8px!important}.recharts-tooltip-label{display:none!important}'
+'html body .recharts-yAxis tspan:not(#_):not(#__){font-size:8px!important}'
+'.recharts-wrapper,.recharts-wrapper svg{direction:ltr!important;overflow:visible!important}'
+'html body button:has(>svg[class*=pencil]):not(#_)>svg,html body button:has(>svg[class*=trash]):not(#_)>svg{display:none!important}button:has(>svg[class*=pencil])::before{content:"✏️";font-size:14px}button:has(>svg[class*=trash])::before{content:"🗑️";font-size:14px}';
document.head.appendChild(s);
/* quick add on the expenses tab -> overview, just below the four cards */
document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('.expenses-page-section .page-heading button');if(!b)return;e.preventDefault();e.stopPropagation();
var nav=document.querySelectorAll('.mobile-nav button')[0];if(!nav)return;nav.click();
setTimeout(function(){var q=[].filter.call(document.querySelectorAll('button'),function(x){return /إدخال يدوي|Manual/.test(x.textContent)&&x.offsetParent})[0];if(!q)return;var p=q.closest('section,article,.panel')||q.parentElement.parentElement;var h=document.querySelector('header');window.scrollTo(0,p.getBoundingClientRect().top+window.scrollY-(h?h.offsetHeight:0)-6);},250);},true);})();

/* v118: compact amount row */
(function(){var s=document.createElement('style');var N=':not(#_):not(#__):not(#___)';
s.textContent='html body #mx .row'+N+'{padding-inline:10px 3px!important;gap:6px!important}'
+'html body #mx .am'+N+'{flex:0 0 auto!important;min-width:56px}html body #mx .am strong'+N+'{white-space:nowrap!important}'
+'html body #mx .ac'+N+'{margin-inline-start:-4px}html body #mx .ac button'+N+'{width:24px!important}'
+'html body #mx .rc:empty'+N+'{display:none!important}'
+'html body #mx .nm'+N+'{font-size:12.6px!important}html body #mx .nt'+N+'{font-size:10.1px!important;line-height:14px!important}';
document.head.appendChild(s);})();
