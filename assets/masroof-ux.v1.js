/* v117: edit card, currency, wallet layout, category rows, sync reminder, login, cache reload */
(function () {
  var st = document.createElement('style');
  var N = ':not(#_):not(#__):not(#___)';
  st.textContent = '.mx-r{grid-column:1/-1;flex:0 0 100%;width:100%;justify-self:stretch;box-sizing:border-box;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:6px;margin-bottom:8px}.mx-r.c3{grid-template-columns:minmax(0,3fr) minmax(0,3fr) minmax(0,4fr)}.mx-r label{display:block;min-width:0;font-size:11px;opacity:.85}'
    + 'html body .mx-r :is(input,select,button.select-popover-trigger)' + N + '{width:100%!important;min-width:0!important;height:40px!important;box-sizing:border-box;border:1px solid var(--line,#d9dee5);border-radius:10px;background:transparent;color:inherit;font:inherit;font-size:12px;padding:0 6px!important;margin:0!important}'
    + 'html body .mx-pair' + N + '{grid-column:1/-1;display:flex!important;gap:6px;width:100%}html body .mx-pair>*' + N + '{flex:6 1 0!important;min-width:0!important}html body .mx-pair>.mx-a' + N + '{flex:4 1 0!important}html body .mx-pair input' + N + '{width:100%!important;min-width:0!important}'
    + 'html body .cats-v4-subrow' + N + '{padding-block:4px!important;min-height:0!important}html body .cats-v4-subrow .cats-v4-subacts button' + N + '{width:34px!important;height:34px!important;min-height:34px!important}'
    + 'html body .lock-screen' + N + '{padding-bottom:50px!important}html body .lock-screen :is(input,button)' + N + '{min-height:48px!important}'
    + '.mx-cur{font-size:60%;font-weight:400}';
  document.head.appendChild(st);
  var CUR = localStorage.getItem('masroof-currency') === 'SAR' ? 'SAR' : 'EGP';
  window.MasroofCur = function (ar) { return ar ? (CUR === 'SAR' ? 'ر.س' : 'ج.م') : CUR; };
  function T(a, e) { return document.querySelector('.is-english') ? e : a; }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  /* full edit card */
  window.MasroofEditFull = function (id) {
    var x = window.__mx.all().filter(function (e) { return e.id === id; })[0];
    if (!x) return;
    var groups = window.MasroofCategoriesDB.getTree().expenses;
    var back = el('div', 'app-dialog-backdrop'), box = el('section', 'app-dialog');
    var h = el('h2', '', T('تعديل المصروف', 'Edit expense')); h.style.gridColumn = '1/-1'; box.appendChild(h);
    function opts(sel, list, val) {
      sel.textContent = '';
      list.forEach(function (o) { var p = el('option', '', o[1]); p.value = o[0]; sel.appendChild(p); });
      sel.value = val;
    }
    var main = el('select'), sub = el('select'), shop = el('input'), note = el('input'), amt = el('input'), pay = el('select'), date = el('input');
    var cats = groups.map(function (g) { return [g.code, (g.icon || '') + ' ' + T(g.ar, g.en)]; });
    if (!groups.some(function (g) { return g.code === x.category; })) cats.push([x.category, x.category]);
    function subs(val) {
      var g = groups.filter(function (c) { return c.code === main.value; })[0];
      opts(sub, [['', T('بدون فرعي', 'None')]].concat(((g && g.subcategories) || []).map(function (s) { return [s.id, (s.icon || '') + ' ' + T(s.ar, s.en)]; })), val);
    }
    opts(main, cats, x.category);
    subs(x.subcategory !== undefined ? x.subcategory : window.MasroofSubFor(x));
    main.onchange = function () { subs(''); };
    var pays = ['cash', 'card', 'wallet'];
    if (x.paymentMethod && pays.indexOf(x.paymentMethod) < 0) pays.push(x.paymentMethod);
    var names = {};
    try { names = JSON.parse(localStorage.getItem('masroof-payment-method-names-v1')) || {}; } catch (e) {}
    Object.keys(names).forEach(function (k) { if (pays.indexOf(k) < 0) pays.push(k); });
    var base = { cash: ['نقد', 'Cash'], card: ['بطاقة', 'Card'], wallet: ['محفظة', 'Wallet'] };
    opts(pay, pays.map(function (k) { var n = names[k], b = base[k] || [k, k]; return [k, n ? T(n.ar || n.en, n.en || n.ar) : T(b[0], b[1])]; }), x.paymentMethod || 'cash');
    shop.value = x.shopName || ''; note.value = x.note || ''; amt.value = x.amount; amt.inputMode = 'decimal'; date.type = 'date'; date.value = x.date;
    [[[main, 'التصنيف الأساسي', 'Category'], [sub, 'التصنيف الفرعي', 'Subcategory']], [[shop, 'المتجر', 'Shop'], [note, 'الملاحظات', 'Notes']], [[amt, 'المبلغ', 'Amount'], [pay, 'الوسيلة', 'Payment'], [date, 'التاريخ', 'Date']]].forEach(function (row) {
      var r = el('div', 'mx-r' + (row.length === 3 ? ' c3' : ''));
      row.forEach(function (f) { var l = el('label', '', T(f[1], f[2])); l.appendChild(f[0]); r.appendChild(l); });
      box.appendChild(r);
    });
    var acts = el('div', 'app-dialog-actions'); acts.style.gridColumn = '1/-1'; var no = el('button', 'app-dialog-cancel', T('إلغاء', 'Cancel')), ok = el('button', 'app-dialog-confirm', T('حفظ التعديل', 'Save'));
    no.type = ok.type = 'button';
    no.onclick = function () { back.remove(); };
    ok.onclick = function () {
      var v = parseFloat(String(amt.value).replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); }).replace(/[,٬]/g, '').replace('٫', '.'));
      if (!(v > 0) || !date.value) { (v > 0 ? date : amt).focus(); return; }
      var patch = { category: main.value, subcategory: sub.value, shopName: shop.value.trim(), note: note.value.trim(), amount: v, paymentMethod: pay.value, date: date.value };
      var src = window.MasroofWallet && window.MasroofWallet.resolve && window.MasroofWallet.resolve(pay.value);
      if (pay.value !== x.paymentMethod) patch.walletSourceId = src || undefined;
      window.__mx.set(id, patch);
      back.remove();
    };
    acts.appendChild(no); acts.appendChild(ok); box.appendChild(acts); back.appendChild(box); document.body.appendChild(back);
  };

  /* wallet dialogs: 40/60 pairs */
  function wallet() {
    document.querySelectorAll('.app-dialog').forEach(function (d) {
      var f = {};
      [].forEach.call(d.querySelectorAll(':scope>.wl-fld'), function (w) {
        var t = (w.querySelector('label') || {}).textContent || '';
        if (/^(المبلغ|Amount)/.test(t)) f.amt = w;
        else if (/الرصيد الفعلي|Actual balance/i.test(t)) f.bal = w;
        else if (/وصف|السبب|رسوم|Description|Reason|Fee/i.test(t)) f.what = w;
        else if (/^(التاريخ|Date)/.test(t)) f.date = w;
        else if (/^(ملاحظة|Note)/.test(t)) f.note = w;
      });
      function pair(a, extra, b, before) {
        if (!a || !b) return;
        var r = el('div', 'mx-pair'); a.classList.add('mx-a');
        d.insertBefore(r, before || a);
        r.appendChild(a); if (extra) { extra.classList.add('mx-a'); r.appendChild(extra); } r.appendChild(b);
      }
      pair(f.amt, f.bal, f.what);
      pair(f.date, null, f.note, d.querySelector(':scope>.app-dialog-actions'));
    });
  }
  /* currency symbol everywhere */
  function money(root) {
    if (CUR !== 'SAR' || !root) return;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), n;
    while ((n = w.nextNode())) if (/ج\.م|EGP/.test(n.nodeValue)) n.nodeValue = n.nodeValue.replace(/ج\.م/g, 'ر.س').replace(/EGP/g, 'SAR');
  }
  /* sync reminder: at most once every 3 hours */
  function banner() {
    var b = document.querySelector('.sync-pending-banner:not([data-mx])');
    if (!b) return;
    var last = +localStorage.getItem('masroof-sync-remind') || 0, show = Date.now() - last > 3 * 3600000;
    b.setAttribute('data-mx', '1');
    if (show) localStorage.setItem('masroof-sync-remind', String(Date.now()));
    else b.style.setProperty('display', 'none', 'important');
  }
  function reload() {
    if (!navigator.onLine) { alert(T('محتاج اتصال بالإنترنت', 'You need a connection')); return; }
    var jobs = [];
    try {
      (window.__mxShops || []).concat(JSON.parse(localStorage.getItem('masroof-expenses-v1') || '[]').map(function (x) { return x.shopName; })).forEach(function (n) {
        var b = n && window.MasroofBrands && window.MasroofBrands.getBadge(n, '');
        if (b && b.logo_url) jobs.push(fetch(b.logo_url, { cache: 'reload' }).catch(function () {}));
      });
    } catch (e) {}
    if (window.caches) jobs.push(caches.keys().then(function (k) { return Promise.all(k.map(function (c) { return caches.delete(c); })); }));
    if (navigator.serviceWorker) jobs.push(navigator.serviceWorker.getRegistrations().then(function (r) { return Promise.all(r.map(function (s) { return s.unregister(); })); }));
    Promise.all(jobs).catch(function () {}).then(function () { location.reload(); });
  }
  function settings() {
    var p = document.querySelector('.more-page-section');
    if (!p || p.querySelector('#mx-set')) return;
    var c = el('div', 'panel'); c.id = 'mx-set'; c.style.cssText = 'padding:12px;margin-bottom:10px';
    var r = el('div', 'mx-r'), l = el('label', '', T('العملة', 'Currency')), s = el('select');
    [['EGP', T('جنيه مصري (ج.م)', 'Egyptian pound')], ['SAR', T('ريال سعودي (ر.س)', 'Saudi riyal')]].forEach(function (o) { var op = el('option', '', o[1]); op.value = o[0]; s.appendChild(op); });
    s.value = CUR;
    s.onchange = function () { localStorage.setItem('masroof-currency', s.value); location.reload(); };
    l.appendChild(s); r.appendChild(l);
    var l2 = el('label', '', T('الشعارات والملفات', 'Logos and files')), b = el('button', '', T('🔄 تحديث وإعادة تحميل', '🔄 Refresh and reload'));
    b.type = 'button'; b.className = 'outline-button'; b.style.cssText = 'width:100%;height:40px'; b.onclick = reload; l2.appendChild(b); r.appendChild(l2);
    c.appendChild(r); c.appendChild(el('small', '', T('تغيير العملة يغيّر الرمز فقط ولا يحوّل المبالغ.', 'Changing currency does not convert amounts.')));
    var head = p.querySelector('.page-heading');
    p.insertBefore(c, head ? head.nextSibling : p.firstChild);
  }
  new MutationObserver(function () { wallet(); settings(); banner(); money(document.body); })
    .observe(document.documentElement, { childList: true, subtree: true, characterData: true });
})();

/* v122: viewer close, sticky bars, sub-page top, image-backup confirm, keyboard */
(function () {
  var N = ':not(#_):not(#__):not(#___)', st = document.createElement('style');
  st.textContent = 'html body .receipt-lightbox .choice-close' + N + '{position:fixed!important;top:auto!important;left:auto!important;right:20px!important;bottom:calc(env(safe-area-inset-bottom,0px) + 28px)!important;width:64px!important;height:64px!important;border-radius:50%!important;background:#fff!important;color:#12273d!important;box-shadow:0 4px 18px rgba(0,0,0,.45);display:flex!important;align-items:center;justify-content:center;z-index:5}'
    + 'html body .receipt-lightbox .choice-close svg' + N + '{width:32px!important;height:32px!important}'
    + 'html body .mobile-nav' + N + '{transform:translateY(6px)}'
    + 'html body .mx-stick:not(.is-quick-modal-open)' + N + '{position:sticky!important;top:var(--mx-head,58px)!important;z-index:7;background:var(--paper,#f1f3f6)!important}'
    + 'html body .mx-stick2' + N + '{position:sticky!important;top:calc(var(--mx-head,58px) + var(--mx-back,44px))!important;z-index:6;background:var(--paper,#f1f3f6)!important;padding-block:6px}'
    + 'html[data-theme=dark] body :is(.mx-stick,.mx-stick2)' + N + '{background:#101923!important}'
    + 'html body .app-dialog-backdrop[data-mx-kb]' + N + '{align-items:flex-start!important;place-items:start center!important;overflow-y:auto!important;padding-top:10px!important;padding-bottom:45vh!important}';
  document.head.appendChild(st);
  function set(e, c) { if (e && !e.classList.contains(c)) e.classList.add(c); }
  var page = '';
  function scan() {
    var head = document.querySelector('.topbar');
    if (head) document.documentElement.style.setProperty('--mx-head', Math.max(0, head.getBoundingClientRect().bottom) + 'px');
    var manual = [].filter.call(document.querySelectorAll('button'), function (b) { return /إدخال يدوي|Manual entry/.test(b.textContent); })[0];
    if (manual && document.querySelector('.recent-panel')) set(manual.closest('section,article,.panel'), 'mx-stick');
    var top = document.querySelector('.wl-page > .wl-top'), bud = document.querySelector('.budgets-page-section > .wl-back');
    set(top, 'mx-stick'); set(bud, 'mx-stick');
    if (top) [].forEach.call(document.querySelectorAll('.wl-page > .wl-bar'), function (b) { if (/الكل|All/.test(b.textContent)) set(b, 'mx-stick2'); });
    var now = bud ? 'budgets' : top ? 'sub:' + ((document.querySelector('.wl-page h1') || {}).textContent || '') : '';
    if (now !== page) { page = now; if (now) requestAnimationFrame(function () { window.scrollTo(0, 0); }); }
  }
  new MutationObserver(scan).observe(document.documentElement, { childList: true, subtree: true });
  addEventListener('scroll', scan, { passive: true });
  function askImages(box) {
    var back = document.createElement('div'); back.className = 'app-dialog-backdrop mx-img-ask';
    var card = document.createElement('section'); card.className = 'app-dialog'; card.style.display = 'block';
    var h = document.createElement('h2'); h.textContent = 'إلغاء تضمين صور الفواتير؟';
    var p = document.createElement('p'); p.textContent = 'النسخ الاحتياطية الجاية مش هتحتوي صور الفواتير، ولو استرجعت منها هتفقد الصور.';
    var row = document.createElement('div'); row.className = 'app-dialog-actions';
    function button(cls, text, fn) { var b = document.createElement('button'); b.type = 'button'; b.className = cls; b.textContent = text; b.onclick = fn; row.appendChild(b); }
    button('app-dialog-cancel', 'إبقاء الصور', function () { back.remove(); });
    button('app-dialog-confirm', 'تأكيد الإلغاء', function () { back.remove(); if (box.checked) { box.setAttribute('data-mx-ok', '1'); box.click(); } });
    card.appendChild(h); card.appendChild(p); card.appendChild(row); back.appendChild(card); document.body.appendChild(back);
  }
  /* turning images off means future backups will not contain them */
  document.addEventListener('click', function (e) {
    var i = e.target;
    if (!i || i.type !== 'checkbox') return;
    var l = i.closest('label');
    if (!l || !/تضمين (صور|الصور)|include (receipt )?images/i.test(l.textContent) || i.checked) return;
    if (i.getAttribute('data-mx-ok')) { i.removeAttribute('data-mx-ok'); return; }
    e.preventDefault();
    e.stopPropagation(); /* React must not see the click before it is confirmed */
    askImages(i);
  }, true);
})();

/* lift a dialog once a text field is used, and keep it there so a tap on Save is not lost */
document.addEventListener('focusin', function (e) {
  var t = e.target;
  if (!t || !t.matches || !t.matches('input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]),textarea')) return;
  var back = t.closest('.app-dialog-backdrop');
  if (back) back.setAttribute('data-mx-kb', '1');
});

/* v125: dialogs never wider than the screen, overview AI buttons, sync status size */
(function () {
  var N = ':not(#_):not(#__):not(#___)', st = document.createElement('style');
  st.textContent = 'html body .app-dialog-backdrop>*' + N + ',html body .choice-backdrop>*' + N + '{box-sizing:border-box!important;width:100%!important;max-width:min(420px,100%)!important;min-width:0!important;justify-self:center!important;margin-inline:auto!important}'
    + 'html body .mx-ai' + N + '{white-space:pre-line!important;text-align:center!important;justify-content:center!important;font-size:var(--mx-ai)!important;line-height:1.5!important}'
    + 'html body .app-script-status' + N + '{font-size:var(--mx-sync,11px)!important}';
  document.head.appendChild(st);
  function run() {
    var up = document.querySelector('.app-script-upload-status');
    if (up) { var v = getComputedStyle(up).fontSize; if (document.documentElement.style.getPropertyValue('--mx-sync') !== v) document.documentElement.style.setProperty('--mx-sync', v); }
    if (document.querySelector('.is-english')) return;
    [].forEach.call(document.querySelectorAll('button'), function (b) {
      if (!/(صوت متواصل|فواتير متعددة) \(ذكاء/.test(b.textContent)) return;
      var w = document.createTreeWalker(b, NodeFilter.SHOW_TEXT), n;
      while ((n = w.nextNode())) if (n.nodeValue.indexOf(' (ذكاء') > -1) {
        var host = n.parentElement;
        document.documentElement.style.setProperty('--mx-ai', (parseFloat(getComputedStyle(host).fontSize) * 1.15).toFixed(1) + 'px');
        n.nodeValue = n.nodeValue.replace(' (ذكاء', '\n(ذكاء'); host.classList.add('mx-ai');
      }
    });
  }
  new MutationObserver(run).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
})();

/* v126: in-app yes/no dialog, and new main category groups */
(function () {
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function dialog(title) {
    var back = el('div', 'app-dialog-backdrop'), card = el('section', 'app-dialog'), row = el('div', 'app-dialog-actions');
    card.style.cssText = 'display:block;max-height:88vh;overflow-y:auto';
    card.appendChild(el('h2', '', title)); back.appendChild(card);
    function button(cls, text, fn) { var b = el('button', cls, text); b.type = 'button'; b.onclick = fn; row.appendChild(b); return b; }
    return { back: back, card: card, button: button, show: function () { card.appendChild(row); document.body.appendChild(back); } };
  }
  window.MasroofAsk = function (message) {
    return new Promise(function (ok) {
      var d = dialog('دمج النسخة'), done = false;
      function end(v) { if (done) return; done = true; watch.disconnect(); d.back.remove(); ok(v); }
      d.card.appendChild(el('p', '', message));
      d.button('app-dialog-cancel', 'إلغاء', function () { end(false); });
      d.button('app-dialog-confirm', 'متابعة', function () { end(true); });
      d.show();
      var watch = new MutationObserver(function () { if (!d.back.isConnected) end(false); });
      watch.observe(document.body, { childList: true });
    });
  };
  function addGroup(editCode) {
    function find(t) { return [].concat(t.expenses || [], t.income || []).filter(function (g) { return (g.code || g.id) === editCode; })[0]; }
    var old = typeof editCode === 'string' ? find(window.MasroofCategoriesDB.getTree()) : null;
    if (typeof editCode === 'string' && !old) return;
    var d = dialog(old ? 'تعديل التصنيف الأساسي' : 'مجموعة تصنيف جديدة');
    function field(label, ph, parent) {
      var l = el('label', '', label), i = el('input'); l.style.cssText = 'display:block;font-size:12px;margin:8px 0;min-width:0';
      i.placeholder = ph; i.style.cssText = 'width:100%;height:42px;box-sizing:border-box;margin-top:3px'; l.appendChild(i); (parent || d.card).appendChild(l); return i;
    }
    var name = field('اسم المجموعة', 'مثال: الأولاد'), en = field('الاسم بالإنجليزي (اختياري)', 'Kids'), icon = field('الإيموجي', '🧸');
    if (old) { name.value = old.ar || ''; en.value = old.en || ''; icon.value = old.icon || ''; }
    d.card.appendChild(el('b', '', old ? 'إضافة فئات فرعية (اختياري)' : 'الفئات الفرعية'));
    var box = el('div'), rows = []; d.card.appendChild(box);
    function addRow() {
      var r = el('div'); r.style.cssText = 'display:grid;grid-template-columns:minmax(0,2fr) minmax(0,3fr) minmax(0,3fr);gap:6px';
      rows.push([field('إيموجي', '🎒', r), field('الاسم', 'مدرسة', r), field('بالإنجليزي', 'School', r)]); box.appendChild(r);
    }
    if (!old) addRow();
    var more = el('button', 'outline-button', '+ فئة فرعية أخرى'); more.type = 'button'; more.onclick = addRow; d.card.appendChild(more);
    var msg = el('p'); msg.style.color = '#b3425a'; d.card.appendChild(msg);
    d.button('app-dialog-cancel', 'إلغاء', function () { d.back.remove(); });
    d.button('app-dialog-confirm', old ? 'حفظ التعديل' : 'حفظ المجموعة', function () {
      var db = window.MasroofCategoriesDB, n = name.value.trim(), tree = JSON.parse(JSON.stringify(db.getTree()));
      if (!n) { msg.textContent = 'اكتب اسم المجموعة'; return; }
      if (tree.expenses.some(function (g) { return g.ar === n && (!old || (g.code || g.id) !== editCode); })) { msg.textContent = 'الاسم موجود بالفعل'; return; }
      var code = 'C' + Date.now().toString(36).toUpperCase().slice(-6);
      var g = old ? find(tree) : { code: code, ar: n, en: n, icon: '🏷️', color: '#7c6a9c', subcategories: [] };
      if (old) code = editCode;
      g.ar = n; g.en = en.value.trim() || n; g.icon = icon.value.trim() || g.icon;
      g.subcategories = g.subcategories || [];
      if (old) g.edited = Date.now();
      rows.forEach(function (r, i) {
        var t = r[1].value.trim();
        if (t) g.subcategories.push({ id: code.toLowerCase() + '_' + Date.now().toString(36) + i, ar: t, en: r[2].value.trim() || t, icon: r[0].value.trim() || g.icon, kw: [t, r[2].value.trim()].filter(Boolean) });
      });
      if (!old) tree.expenses.push(g);
      db.saveTree(tree);
      if (window.__mxAddCat && (!old || (tree.expenses || []).indexOf(g) > -1)) window.__mxAddCat({ code: code, ar: g.ar, en: g.en, icon: g.icon, color: g.color });
      d.back.remove();
      setTimeout(function () { var nav = document.querySelector('.mobile-nav button.active'), home = document.querySelector('.mobile-nav button'); if (home && nav) { home.click(); nav.click(); } }, 300);
    });
    d.show();
  }
  window.MasroofEditGroup = addGroup;
  function place() {
    var tools = document.querySelector('.cats-v4-tools');
    if (!tools || document.getElementById('mx-addgroup')) return;
    var sec = tools.closest('.content-wrap section, main > section, [class*=page-section]') || tools.parentElement;
    var head = sec.querySelector('.page-heading') || document.querySelector('.page-heading');
    if (!head) return;
    var b = el('button', 'save-button compact-button', '+ مجموعة جديدة'); b.id = 'mx-addgroup'; b.type = 'button'; b.onclick = function () { addGroup(); };
    b.style.cssText = 'margin-inline-start:auto;flex:0 0 auto';
    head.style.display = 'flex'; head.style.alignItems = 'flex-start'; head.style.gap = '8px';
    head.appendChild(b);
  }
  new MutationObserver(place).observe(document.documentElement, { childList: true, subtree: true });
})();
