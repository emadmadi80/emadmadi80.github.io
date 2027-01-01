/* MASROOF — Wallet (sources, balances, transfers, payment-method links, monthly wallet report).
   Design rules
   - Balances are never stored: balance = sum(wallet movements) + sum(expenses stamped with walletSourceId) * -1.
     Deleting an expense (or undoing a delete) therefore updates the wallet automatically, with no double counting.
   - The wallet ledger (deposits, withdrawals, transfers, prepaid payments) is separate from expense reports.
   - Everything lives in localStorage "masroof-wallet-v1" and travels with backups / Drive / Apps Script. */
(function () {
  'use strict';
  var KEY = 'masroof-wallet-v1';
  var TYPES = [
    { id: 'cash', ar: 'نقد', en: 'Cash', ic: { ar: 'نقد', en: 'Cash' } },
    { id: 'bank', ar: 'حسابات بنكية', en: 'Bank accounts', one: { ar: 'حساب بنكي', en: 'Bank account' }, ic: { ar: 'بنك', en: 'Bank' } },
    { id: 'card', ar: 'بطاقات بنكية', en: 'Bank cards', one: { ar: 'بطاقة بنكية', en: 'Bank card' }, ic: { ar: 'بطاقة', en: 'Card' } },
    { id: 'ewallet', ar: 'محافظ إلكترونية', en: 'E-wallets', one: { ar: 'محفظة إلكترونية', en: 'E-wallet' }, ic: { ar: 'محفظة', en: 'Wallet' } },
    { id: 'other', ar: 'مصادر أخرى', en: 'Other sources', one: { ar: 'مصدر آخر', en: 'Other' }, ic: { ar: 'أخرى', en: 'Other' } }
  ];
  var ctx = { tr: [], methods: [], Q: true, cur: 'ج.م', toast: function () {}, openBudgets: function () {} };
  var root = null, view = 'main', month = null, filter = 'all', openDlg = null, lastTr = null;

  /* ---------------- helpers ---------------- */
  function uid(p) { return (p || 'w') + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function today() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function r2(n) { return Math.round((+n || 0) * 100) / 100; }
  function num(v) {
    var s = String(v == null ? '' : v).replace(/[٠-٩]/g, function (c) { return String(c.charCodeAt(0) - 1632); })
      .replace(/[۰-۹]/g, function (c) { return String(c.charCodeAt(0) - 1776); }).replace(/[,،\s]/g, '').replace('٫', '.');
    var n = parseFloat(s); return isFinite(n) ? n : NaN;
  }
  function fmt(n) { n = r2(n); return n.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 }); }
  function ar() { return ctx.Q !== false; }
  function T(a, e) { return ar() ? a : e; }
  function typeOf(id) { for (var i = 0; i < TYPES.length; i++) if (TYPES[i].id === id) return TYPES[i]; return TYPES[TYPES.length - 1]; }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function ld(x) { return '\u2066' + x + '\u2069'; }

  /* ---------------- data ---------------- */
  function empty() { return { v: 1, sources: [], tx: [], links: {}, pending: [], resolved: [] }; }
  function load() {
    try {
      var d = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (!d || typeof d !== 'object') return empty();
      d.sources = Array.isArray(d.sources) ? d.sources : []; d.tx = Array.isArray(d.tx) ? d.tx : []; d.links = d.links && typeof d.links === 'object' ? d.links : {};
      d.pending = Array.isArray(d.pending) ? d.pending : []; d.resolved = Array.isArray(d.resolved) ? d.resolved : [];
      return d;
    } catch (e) { return empty(); }
  }
  var cache = null;
  function data() { return cache || (cache = load()); }
  function save(d) {
    cache = d;
    try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {}
    try { document.dispatchEvent(new CustomEvent('masroof-wallet-changed')); } catch (e) {}
    render();
  }
  window.addEventListener('storage', function (e) { if (e.key === KEY) { cache = null; render(); } });
  window.addEventListener('masroof-brands-ready', function () { render(); });

  function activeSources() { return data().sources.filter(function (s) { return !s.archived; }); }
  function sourceById(id) { var a = data().sources; for (var i = 0; i < a.length; i++) if (a[i].id === id) return a[i]; return null; }
  function expenseMoves() {
    var out = [];
    (ctx.tr || []).forEach(function (e) {
      if (e && e.walletSourceId && sourceById(e.walletSourceId)) out.push({ id: 'x:' + e.id, sid: e.walletSourceId, kind: 'expense', amount: -r2(e.amount), date: e.date, label: e.shopName || e.category || '', note: e.note || '', ref: e.id, time: e.time || '' });
    });
    return out;
  }
  function allMoves() { return data().tx.concat(expenseMoves()); }
  function balances(moves) {
    var b = {}; (moves || allMoves()).forEach(function (m) { b[m.sid] = r2((b[m.sid] || 0) + m.amount); }); return b;
  }
  function balanceOf(sid) { return balances()[sid] || 0; }
  function total() { var b = balances(), t = 0; activeSources().forEach(function (s) { t += b[s.id] || 0; }); return r2(t); }
  function hasSources() { return activeSources().length > 0; }

  /* ---------------- mutations ---------------- */
  function addSource(type, name, opening, linkMethod) {
    var d = data(), s = { id: uid('s'), type: type, name: String(name).trim().slice(0, 60), createdAt: new Date().toISOString() };
    d.sources = d.sources.concat([s]);
    if (opening && opening !== 0) d.tx = d.tx.concat([{ id: uid('t'), sid: s.id, kind: 'open', amount: r2(opening), date: today(), label: '', note: '' }]);
    if (linkMethod) d.links[linkMethod] = s.id;
    save(d); return s;
  }
  function renameSource(id, name) { var d = data(); d.sources = d.sources.map(function (s) { if (s.id === id) { var o = {}; for (var k in s) o[k] = s[k]; o.name = String(name).trim().slice(0, 60); return o; } return s; }); save(d); }
  function removeSource(id) {
    var d = data(), used = d.tx.some(function (t) { return t.sid === id; }) || expenseMoves().some(function (m) { return m.sid === id; });
    for (var k in d.links) if (d.links[k] === id) delete d.links[k];
    if (used) d.sources = d.sources.map(function (s) { if (s.id !== id) return s; var o = {}; for (var k2 in s) o[k2] = s[k2]; o.archived = true; return o; });
    else d.sources = d.sources.filter(function (s) { return s.id !== id; });
    save(d); return used ? 'archived' : 'deleted';
  }
  function addMove(sid, kind, amount, date, label, note, extra) {
    var d = data(), m = { id: uid('t'), sid: sid, kind: kind, amount: r2(amount), date: date || today(), label: label || '', note: note || '' };
    if (extra) for (var k in extra) m[k] = extra[k];
    d.tx = d.tx.concat([m]); save(d); return m;
  }
  function transfer(from, to, amount, fee, date, note) {
    var d = data(), tid = uid('tr'), dt = date || today();
    d.tx = d.tx.concat([{ id: uid('t'), sid: from, kind: 'out', amount: -r2(amount), date: dt, label: '', note: note || '', tid: tid, peer: to },
      { id: uid('t'), sid: to, kind: 'in', amount: r2(amount), date: dt, label: '', note: note || '', tid: tid, peer: from }]);
    if (fee > 0) d.tx = d.tx.concat([{ id: uid('t'), sid: from, kind: 'fee', amount: -r2(fee), date: dt, label: '', note: note || '', tid: tid }]);
    save(d);
  }
  function setLink(method, sid) { var d = data(); if (sid) d.links[method] = sid; else delete d.links[method]; save(d); }
  function resolve(method) { var sid = data().links[method]; var s = sid && sourceById(sid); return s && !s.archived ? sid : null; }

  /* ---------------- reports ---------------- */
  function monthOf(date) { return String(date).slice(0, 7); }
  function monthReport(m) {
    var moves = allMoves(), start = m + '-01', rows = [], open = {};
    var sums = { open: 0, openings: 0, deposits: 0, withdrawals: 0, expenses: 0, transfersIn: 0, transfersOut: 0, fees: 0, close: 0 };
    moves.forEach(function (x) {
      if (x.date < start) open[x.sid] = r2((open[x.sid] || 0) + x.amount);
      else if (monthOf(x.date) === m) rows.push(x);
    });
    rows.forEach(function (x) {
      var k = x.kind;
      if (k === 'open') sums.openings += x.amount;
      else if (k === 'deposit' || k === 'refund') sums.deposits += x.amount;
      else if (k === 'withdraw') sums.withdrawals += x.amount;
      else if (k === 'adjust') (x.amount >= 0 ? (sums.deposits += x.amount) : (sums.withdrawals += x.amount));
      else if (k === 'expense' || k === 'prepaid') sums.expenses += x.amount;
      else if (k === 'in') sums.transfersIn += x.amount;
      else if (k === 'out') sums.transfersOut += x.amount;
      else if (k === 'fee') sums.fees += x.amount;
    });
    var per = [];
    data().sources.forEach(function (s) {
      var o = open[s.id] || 0, delta = 0;
      rows.forEach(function (x) { if (x.sid === s.id) delta += x.amount; });
      if (s.archived && !o && !delta) return;
      per.push({ source: s, open: r2(o), delta: r2(delta), close: r2(o + delta) });
      sums.open += o; sums.close += o + delta;
    });
    ['open', 'openings', 'deposits', 'withdrawals', 'expenses', 'transfersIn', 'transfersOut', 'fees', 'close'].forEach(function (k) { sums[k] = r2(sums[k]); });
    rows.sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
    return { month: m, rows: rows, per: per, sums: sums };
  }
  function shiftMonth(m, k) { var p = m.split('-'), d = new Date(+p[0], +p[1] - 1 + k, 1); return d.getFullYear() + '-' + pad(d.getMonth() + 1); }
  function monthLabel(m) {
    var p = m.split('-'), d = new Date(+p[0], +p[1] - 1, 1);
    try { return new Intl.DateTimeFormat(ar() ? 'ar-EG-u-nu-latn' : 'en-US', { month: 'long', year: 'numeric' }).format(d); } catch (e) { return m; }
  }
  var KIND = {
    open: ['رصيد افتتاحي', 'Opening balance'], deposit: ['إيداع', 'Deposit'], withdraw: ['سحب', 'Withdrawal'], adjust: ['تسوية', 'Adjustment'], refund: ['استرداد مدفوع مسبقًا', 'Prepaid refund'],
    out: ['تحويل صادر', 'Transfer out'], in: ['تحويل وارد', 'Transfer in'], fee: ['رسوم تحويل', 'Transfer fee'], expense: ['مصروف', 'Expense'], prepaid: ['مدفوع مسبقًا', 'Prepaid payment']
  };
  function kindName(k) { return (KIND[k] || [k, k])[ar() ? 0 : 1]; }


  /* ---------- pending refunds (deleted prepaid expenses) ---------- */
  function pendingList() { return data().pending.slice(); }
  function onPrepaidDeleted(info) {
    var d = data(), debit = null;
    d.tx.forEach(function (t) { if (t.kind === 'prepaid' && t.ref === info.id) debit = t; });
    if (!debit) return null;
    var consumed = 0; (info.alloc || []).forEach(function (a) { if (a.done) consumed += r2(a.amount); });
    var remaining = r2(r2(info.total) - consumed);
    if (!(remaining > 0)) return null;
    if (d.pending.some(function (p) { return p.ref === info.id; })) return null;
    var src = sourceById(debit.sid), p = { id: uid('p'), kind: 'refund', title: String(info.title || '').slice(0, 80), amount: remaining, sid: src && !src.archived ? src.id : '', date: today(), ref: info.id, createdAt: new Date().toISOString() };
    d.pending = d.pending.concat([p]); save(d); return p;
  }
  function resolvePending(id) { var d = data(); d.pending = d.pending.filter(function (p) { return p.id !== id; }); if (d.resolved.indexOf(id) < 0) d.resolved = d.resolved.concat([id]); return d; }
  function acceptPending(id, sid, amount, date, note) {
    var d = data(), p = null; d.pending.forEach(function (x) { if (x.id === id) p = x; });
    if (!p || !sourceById(sid) || !(amount > 0)) return false;
    d.tx = d.tx.concat([{ id: uid('t'), sid: sid, kind: 'refund', amount: r2(amount), date: date || today(), label: p.title, note: note || '', ref: p.ref }]);
    d = resolvePending(id); save(d); return true;
  }
  function discardPending(id) { var d = resolvePending(id); save(d); }

  /* ---------------- sync helpers ---------------- */
  function exportData() { var d = data(); return { v: 1, sources: d.sources, tx: d.tx, links: d.links, pending: d.pending, resolved: d.resolved }; }
  function mergeData(remote) {
    if (!remote || typeof remote !== 'object') return 0;
    var d = data(), added = 0, sIds = {}, tIds = {};
    d.sources.forEach(function (s) { sIds[s.id] = 1; }); d.tx.forEach(function (t) { tIds[t.id] = 1; });
    (Array.isArray(remote.sources) ? remote.sources : []).forEach(function (s) { if (s && typeof s.id === 'string' && !sIds[s.id] && typeof s.name === 'string') { d.sources.push({ id: s.id, type: s.type || 'other', name: String(s.name).slice(0, 60), createdAt: s.createdAt || '', archived: !!s.archived }); sIds[s.id] = 1; added++; } });
    (Array.isArray(remote.tx) ? remote.tx : []).forEach(function (t) { if (t && typeof t.id === 'string' && !tIds[t.id] && sIds[t.sid] && isFinite(+t.amount) && /^\d{4}-\d{2}-\d{2}$/.test(String(t.date))) { d.tx.push({ id: t.id, sid: t.sid, kind: String(t.kind || 'deposit'), amount: r2(t.amount), date: t.date, label: String(t.label || '').slice(0, 120), note: String(t.note || '').slice(0, 200), tid: t.tid, peer: t.peer, ref: t.ref }); tIds[t.id] = 1; added++; } });
    var rIds = {}; d.resolved.forEach(function (x) { rIds[x] = 1; });
    (Array.isArray(remote.resolved) ? remote.resolved : []).forEach(function (x) { if (typeof x === 'string' && !rIds[x]) { d.resolved.push(x); rIds[x] = 1; added++; } });
    var before = d.pending.length; d.pending = d.pending.filter(function (p) { return !rIds[p.id]; }); if (d.pending.length !== before) added++;
    var pIds = {}; d.pending.forEach(function (p) { pIds[p.id] = 1; });
    (Array.isArray(remote.pending) ? remote.pending : []).forEach(function (p) { if (p && typeof p.id === 'string' && !pIds[p.id] && !rIds[p.id] && isFinite(+p.amount) && +p.amount > 0) { d.pending.push({ id: p.id, kind: 'refund', title: String(p.title || '').slice(0, 80), amount: r2(p.amount), sid: sIds[p.sid] ? p.sid : '', date: /^\d{4}-\d{2}-\d{2}$/.test(String(p.date)) ? p.date : today(), ref: p.ref, createdAt: p.createdAt || '' }); pIds[p.id] = 1; added++; } });
    if (remote.links && typeof remote.links === 'object') for (var k in remote.links) if (!d.links[k] && sIds[remote.links[k]]) { d.links[k] = remote.links[k]; added++; }
    if (added) { cache = d; try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {} try { document.dispatchEvent(new CustomEvent('masroof-wallet-changed')); } catch (e) {} render(); }
    return added;
  }

  var core = { data: data, balances: balances, balanceOf: balanceOf, total: total, addSource: addSource, addMove: addMove, transfer: transfer, setLink: setLink, resolve: resolve,
    monthReport: monthReport, pendingList: pendingList, onPrepaidDeleted: onPrepaidDeleted, acceptPending: acceptPending, discardPending: discardPending, removeSource: removeSource, renameSource: renameSource, mergeData: mergeData, exportData: exportData, hasSources: hasSources, reset: function () { cache = null; } };

  /* ================= UI (browser only) ================= */
  if (typeof document === 'undefined') { window.MasroofWallet = { core: core, setCtx: function (c) { for (var k in c) ctx[k] = c[k]; } }; return; }

  function closeDlg() { if (openDlg) { openDlg(); openDlg = null; } }
  function dialog(o) {
    closeDlg();
    var back = el('div', 'app-dialog-backdrop wl-backdrop'), dlg = el('section', 'app-dialog rec-dialog wl-dialog');
    dlg.setAttribute('role', 'dialog'); dlg.setAttribute('aria-modal', 'true'); dlg.setAttribute('dir', ar() ? 'rtl' : 'ltr');
    dlg.addEventListener('click', function (e) { e.stopPropagation(); });
    var head = el('div', 'rec-head'), mark = el('div', 'app-dialog-mark', o.mark || '＋'), copy = el('div', 'app-dialog-copy');
    copy.appendChild(el('h2', '', o.title)); if (o.sub) copy.appendChild(el('p', '', o.sub));
    head.appendChild(mark); head.appendChild(copy); dlg.appendChild(head);
    var close = function () { back.remove(); if (openDlg === close) openDlg = null; };
    if (o.body) o.body(dlg, close);
    if (o.actions) {
      var act = el('div', 'app-dialog-actions wl-actions' + (o.stack ? ' stack' : ''));
      o.actions.forEach(function (a) {
        var b = el('button', a.cls || 'app-dialog-cancel', a.t); b.type = 'button';
        b.addEventListener('click', function () { if (a.f) { if (a.f(close) === false) return; } if (!a.keep) close(); });
        act.appendChild(b);
      });
      dlg.appendChild(act);
    }
    back.appendChild(dlg); if (!o.modal) back.addEventListener('click', close);
    document.body.appendChild(back); openDlg = close; return close;
  }
  function field(label, input) { var f = el('div', 'wl-fld'); f.appendChild(el('label', '', label)); f.appendChild(input); return f; }
  function inp(ph, val, mode) { var i = el('input'); i.type = 'text'; if (mode) i.inputMode = mode; i.placeholder = ph || ''; i.value = val == null ? '' : val; i.autocomplete = 'off'; return i; }
  function dateInp(val) { var i = el('input'); i.type = 'date'; i.value = val || today(); return i; }
  function sourceSelect(preselect, exclude) {
    var s = el('select'); var b = balances();
    activeSources().forEach(function (x) { if (exclude && x.id === exclude) return; var o = el('option', '', x.name + ' · ' + fmt(b[x.id] || 0) + ' ' + ctx.cur); o.value = x.id; if (x.id === preselect) o.selected = true; s.appendChild(o); });
    return s;
  }
  function err(dlg, msg) { var e = dlg.querySelector('.wl-err'); if (!e) { e = el('div', 'wl-err'); var a = dlg.querySelector('.wl-actions'); dlg.insertBefore(e, a); } e.textContent = msg; }
  function requireSources(then) {
    if (hasSources()) return then();
    dialog({ title: T('أضف مصدرًا أولًا', 'Add a source first'), sub: T('لا توجد مصادر في المحفظة بعد.', 'The wallet has no sources yet.'), mark: '!',
      actions: [{ t: T('إلغاء', 'Cancel') }, { t: T('إضافة مصدر', 'Add source'), cls: 'app-dialog-confirm', f: function () { setTimeout(function () { addSourceDialog(); }, 0); } }] });
  }

  function addSourceDialog(presetType, onDone) {
    var chosen = presetType || 'cash', typeChips, name, open, link;
    dialog({ title: T('إضافة مصدر', 'Add source'), sub: T('يمكنك إضافة أكثر من مصدر من النوع نفسه.', 'You can add several sources of the same type.'),
      body: function (dlg) {
        typeChips = el('div', 'wl-chips'); name = inp(T('اسم المصدر، مثل: CIB — جاري', 'Source name, e.g. CIB — Current'));
        open = inp('0.00', '', 'decimal'); link = el('select');
        function paint() {
          typeChips.textContent = '';
          TYPES.forEach(function (t) { var c = el('button', 'wl-chip' + (chosen === t.id ? ' sel' : ''), (t.one || t)[ar() ? 'ar' : 'en'] || t[ar() ? 'ar' : 'en']); c.type = 'button'; c.addEventListener('click', function () { chosen = t.id; paint(); note(); }); typeChips.appendChild(c); });
        }
        var noteEl = el('div', 'wl-note');
        function note() { var same = activeSources().filter(function (s) { return s.type === chosen; }); noteEl.textContent = same.length ? T('لديك بالفعل: ', 'You already have: ') + same.map(function (s) { return '«' + s.name + '»'; }).join('، ') + T(' — سيظهر الجميع في المجموعة نفسها.', ' — they will be grouped together.') : ''; noteEl.style.display = same.length ? '' : 'none'; }
        var none = el('option', '', T('بدون ربط الآن', 'Do not link now')); none.value = ''; link.appendChild(none);
        (ctx.methods || []).forEach(function (m) { var o = el('option', '', m.name + (data().links[m.id] ? T(' (مرتبطة بمصدر آخر)', ' (linked elsewhere)') : '')); o.value = m.id; link.appendChild(o); });
        paint(); note();
        dlg.appendChild(field(T('نوع المصدر', 'Source type'), typeChips)); dlg.appendChild(field(T('الاسم', 'Name'), name));
        dlg.appendChild(field(T('الرصيد الحالي الذي تحتفظ به', 'Balance you currently hold'), open)); dlg.appendChild(field(T('اربطه بوسيلة دفع (اختياري)', 'Link to a payment method (optional)'), link)); dlg.appendChild(noteEl);
      },
      actions: [{ t: T('إلغاء', 'Cancel') }, { t: T('حفظ المصدر', 'Save source'), cls: 'app-dialog-confirm', keep: true, f: function (close) {
        var dlg = document.querySelector('.wl-dialog'), n = name.value.trim(), o = open.value.trim() === '' ? 0 : num(open.value);
        if (!n) { err(dlg, T('اكتب اسم المصدر', 'Enter a source name')); return false; }
        if (isNaN(o)) { err(dlg, T('الرصيد غير صالح', 'Invalid balance')); return false; }
        var s = addSource(chosen, n, o, link.value || null); close(); ctx.toast(T('تمت إضافة المصدر', 'Source added')); if (onDone) onDone(s); } }] });
  }

  function moveDialog(mode) {     // deposit | withdraw
    requireSources(function () {
      var sel, amt, label, date, note, adjust = false, chips, target;
      dialog({ title: mode === 'deposit' ? T('إيداع دخل', 'Deposit income') : T('سحب أو تسوية', 'Withdraw or adjust'), mark: mode === 'deposit' ? '＋' : '－',
        sub: mode === 'deposit' ? T('أضف دخلًا إلى أحد مصادرك.', 'Add income to one of your sources.') : T('اسحب مبلغًا أو اضبط الرصيد على القيمة الفعلية.', 'Withdraw an amount or set the real balance.'),
        body: function (dlg) {
          sel = sourceSelect(); amt = inp('0.00', '', 'decimal'); label = inp(mode === 'deposit' ? T('مصدر الدخل، مثل: راتب', 'Income label, e.g. Salary') : T('السبب (اختياري)', 'Reason (optional)'));
          date = dateInp(); note = inp(T('ملاحظة (اختياري)', 'Note (optional)')); target = inp('0.00', '', 'decimal');
          dlg.appendChild(field(mode === 'deposit' ? T('إلى', 'To') : T('من', 'From'), sel));
          if (mode === 'withdraw') {
            chips = el('div', 'wl-chips'); var c1 = el('button', 'wl-chip sel', T('سحب مبلغ', 'Withdraw')), c2 = el('button', 'wl-chip', T('تسوية الرصيد', 'Set balance')); c1.type = c2.type = 'button';
            var fAmt = field(T('المبلغ', 'Amount'), amt), fTar = field(T('الرصيد الفعلي الصحيح', 'Correct actual balance'), target); fTar.style.display = 'none';
            c1.onclick = function () { adjust = false; c1.className = 'wl-chip sel'; c2.className = 'wl-chip'; fAmt.style.display = ''; fTar.style.display = 'none'; };
            c2.onclick = function () { adjust = true; c2.className = 'wl-chip sel'; c1.className = 'wl-chip'; fAmt.style.display = 'none'; fTar.style.display = ''; };
            chips.appendChild(c1); chips.appendChild(c2); dlg.appendChild(chips); dlg.appendChild(fAmt); dlg.appendChild(fTar);
          } else dlg.appendChild(field(T('المبلغ', 'Amount'), amt));
          if (window.MasroofCategoriesDB) {
            var qList = mode === 'deposit'
              ? window.MasroofCategoriesDB.walletIncome
              : (window.MasroofCategoriesDB.walletTransfers || []).filter(function (x) { return x.kind === 'withdraw'; });
            if (qList && qList.length) {
              var qChips = el('div', 'wl-chips');
              qList.forEach(function (q) {
                var txt = q.icon + ' ' + (ar() ? q.ar : q.en);
                var b = el('button', 'wl-chip', txt); b.type = 'button';
                b.addEventListener('click', function () { label.value = txt; });
                qChips.appendChild(b);
              });
              dlg.appendChild(field(mode === 'deposit' ? T('فئة الدخل', 'Income category') : T('نوع السحب', 'Withdrawal type'), qChips));
            }
          }
          dlg.appendChild(field(mode === 'deposit' ? T('وصف الدخل', 'Description') : T('السبب', 'Reason'), label)); dlg.appendChild(field(T('التاريخ', 'Date'), date)); dlg.appendChild(field(T('ملاحظة', 'Note'), note));
        },
        actions: [{ t: T('إلغاء', 'Cancel') }, { t: T('حفظ', 'Save'), cls: 'app-dialog-confirm', keep: true, f: function (close) {
          var dlg = document.querySelector('.wl-dialog'), sid = sel.value, dt = date.value || today();
          if (adjust) {
            var tv = num(target.value); if (isNaN(tv)) { err(dlg, T('أدخل الرصيد الصحيح', 'Enter the correct balance')); return false; }
            var diff = r2(tv - balanceOf(sid)); if (diff === 0) { err(dlg, T('الرصيد مطابق بالفعل', 'The balance already matches')); return false; }
            addMove(sid, 'adjust', diff, dt, label.value.trim() || T('تسوية الرصيد', 'Balance adjustment'), note.value.trim()); close(); ctx.toast(T('تمت التسوية', 'Balance adjusted')); return;
          }
          var v = num(amt.value); if (!(v > 0)) { err(dlg, T('أدخل مبلغًا صحيحًا', 'Enter a valid amount')); return false; }
          addMove(sid, mode, mode === 'deposit' ? v : -v, dt, label.value.trim(), note.value.trim());
          close(); ctx.toast(mode === 'deposit' ? T('تم الإيداع', 'Deposit saved') : T('تم السحب', 'Withdrawal saved'));
          if (mode === 'withdraw' && balanceOf(sid) < 0) ctx.toast(T('تنبيه: أصبح رصيد هذا المصدر سالبًا', 'Heads-up: this source is now negative'));
        } }] });
    });
  }

  function transferDialog() {
    if (activeSources().length < 2) { dialog({ title: T('التحويل يحتاج مصدرين', 'Transfers need two sources'), sub: T('أضف مصدرًا ثانيًا ثم حوّل بينهما.', 'Add a second source, then transfer between them.'), mark: '!', actions: [{ t: T('إلغاء', 'Cancel') }, { t: T('إضافة مصدر', 'Add source'), cls: 'app-dialog-confirm', f: function () { setTimeout(function () { addSourceDialog(); }, 0); } }] }); return; }
    var from, to, amt, fee, date, note, after = el('div', 'wl-after');
    dialog({ title: T('تحويل بين المصادر', 'Transfer between sources'), mark: '⇄', sub: T('ينقص من مصدر ويضيف لآخر في حركة واحدة.', 'Debits one source and credits another in one step.'),
      body: function (dlg) {
        from = sourceSelect(); to = sourceSelect(null, from.value); amt = inp('0.00', '', 'decimal'); fee = inp('0.00', '', 'decimal'); date = dateInp(); note = inp(T('ملاحظة (اختياري)', 'Note (optional)'));
        function rebuildTo() { var keep = to.value; to.textContent = ''; var b = balances(); activeSources().forEach(function (x) { if (x.id === from.value) return; var o = el('option', '', x.name + ' · ' + fmt(b[x.id] || 0) + ' ' + ctx.cur); o.value = x.id; if (x.id === keep) o.selected = true; to.appendChild(o); }); calc(); }
        function calc() { var a = num(amt.value), f = num(fee.value) || 0, b = balances(); if (!(a > 0) || !to.value) { after.textContent = ''; return; }
          after.textContent = T('بعد التحويل: ', 'After: ') + sourceById(from.value).name + ' ' + fmt((b[from.value] || 0) - a - f) + ' · ' + sourceById(to.value).name + ' ' + fmt((b[to.value] || 0) + a); }
        from.addEventListener('change', rebuildTo); to.addEventListener('change', calc); amt.addEventListener('input', calc); fee.addEventListener('input', calc);
        dlg.appendChild(field(T('من', 'From'), from)); dlg.appendChild(field(T('إلى', 'To'), to)); dlg.appendChild(field(T('المبلغ', 'Amount'), amt)); dlg.appendChild(field(T('رسوم التحويل (اختياري)', 'Transfer fee (optional)'), fee));
        dlg.appendChild(field(T('التاريخ', 'Date'), date)); if (window.MasroofCategoriesDB && window.MasroofCategoriesDB.walletTransfers) {
          var tChips = el('div', 'wl-chips');
          window.MasroofCategoriesDB.walletTransfers.filter(function (x) { return x.kind === 'transfer'; }).forEach(function (q) {
            var txt = q.icon + ' ' + (ar() ? q.ar : q.en);
            var b = el('button', 'wl-chip', txt); b.type = 'button';
            b.addEventListener('click', function () { note.value = txt; });
            tChips.appendChild(b);
          });
          dlg.appendChild(field(T('نوع التحويل', 'Transfer type'), tChips));
        }
        dlg.appendChild(field(T('ملاحظة', 'Note'), note)); dlg.appendChild(after); rebuildTo();
      },
      actions: [{ t: T('إلغاء', 'Cancel') }, { t: T('تأكيد التحويل', 'Confirm transfer'), cls: 'app-dialog-confirm', keep: true, f: function (close) {
        var dlg = document.querySelector('.wl-dialog'), a = num(amt.value), f = fee.value.trim() === '' ? 0 : num(fee.value);
        if (!(a > 0)) { err(dlg, T('أدخل مبلغ التحويل', 'Enter the transfer amount')); return false; }
        if (isNaN(f) || f < 0) { err(dlg, T('الرسوم غير صالحة', 'Invalid fee')); return false; }
        if (!to.value || to.value === from.value) { err(dlg, T('اختر مصدرين مختلفين', 'Choose two different sources')); return false; }
        transfer(from.value, to.value, a, f, date.value || today(), note.value.trim()); close(); ctx.toast(T('تم التحويل', 'Transfer done'));
        if (balanceOf(from.value) < 0) ctx.toast(T('تنبيه: أصبح رصيد المصدر المحوَّل منه سالبًا', 'Heads-up: the source is now negative'));
      } }] });
  }

  function pendingDialog(id) {
    var p = null; data().pending.forEach(function (x) { if (x.id === id) p = x; }); if (!p) return;
    var sel, amt, date, note;
    dialog({ title: T('استرداد معلّق: ' + p.title, 'Pending refund: ' + p.title), mark: '↺',
      sub: T('الرصيد غير الموزَّع من مدفوع محذوف. عدّل المبلغ إن لزم ثم قرّر.', 'Unallocated balance of a deleted prepaid. Adjust the amount if needed, then decide.'),
      body: function (dlg) {
        sel = sourceSelect(p.sid || undefined); amt = inp('0.00', String(p.amount), 'decimal'); date = dateInp(p.date); note = inp(T('ملاحظة (اختياري)', 'Note (optional)'));
        dlg.appendChild(field(T('المبلغ المسترَد', 'Refund amount'), amt)); dlg.appendChild(field(T('إضافته إلى', 'Add to'), sel)); dlg.appendChild(field(T('التاريخ', 'Date'), date)); dlg.appendChild(field(T('ملاحظة', 'Note'), note));
        if (!activeSources().length) dlg.appendChild(el('div', 'wl-err', T('لا توجد مصادر؛ أضف مصدرًا أولًا.', 'No sources; add one first.')));
      },
      actions: [
        { t: T('حذف الحركة', 'Discard'), cls: 'app-dialog-cancel wl-danger', f: function () { setTimeout(function () { dialog({ title: T('حذف الاسترداد المعلّق؟', 'Discard this pending refund?'), mark: '!', sub: T('لن يُضاف المبلغ إلى المحفظة.', 'The amount will not be added to the wallet.'),
          actions: [{ t: T('رجوع', 'Back') }, { t: T('تأكيد الحذف', 'Confirm discard'), cls: 'app-dialog-confirm', f: function () { discardPending(id); ctx.toast(T('حُذفت الحركة المعلّقة', 'Pending movement discarded')); } }] }); }, 0); } },
        { t: T('إبقاؤها معلّقة', 'Keep pending') },
        { t: T('قبول وإضافة للمحفظة', 'Accept and add'), cls: 'app-dialog-confirm', keep: true, f: function (close) {
          var dlg = document.querySelector('.wl-dialog'), v = num(amt.value);
          if (!(v > 0)) { err(dlg, T('أدخل مبلغًا صحيحًا', 'Enter a valid amount')); return false; }
          if (!sel.value) { err(dlg, T('اختر المصدر', 'Choose a source')); return false; }
          acceptPending(id, sel.value, v, date.value || today(), note.value.trim()); close(); ctx.toast(T('أُضيف الاسترداد إلى المحفظة', 'Refund added to the wallet')); } }] });
  }
  function sourceDialog(sid) {
    var s = sourceById(sid); if (!s) return;
    var moves = allMoves().filter(function (m) { return m.sid === sid; }).sort(function (a, b) { return a.date < b.date ? 1 : -1; }).slice(0, 12), name;
    dialog({ title: s.name, sub: typeOf(s.type)[ar() ? 'ar' : 'en'] + ' · ' + fmt(balanceOf(sid)) + ' ' + ctx.cur, mark: typeOf(s.type).ic[ar() ? 'ar' : 'en'].slice(0, 4),
      body: function (dlg) {
        name = inp('', s.name); dlg.appendChild(field(T('اسم المصدر', 'Source name'), name));
        var linked = Object.keys(data().links).filter(function (k) { return data().links[k] === sid; }).map(function (k) { var m = (ctx.methods || []).filter(function (x) { return x.id === k; })[0]; return m ? m.name : k; });
        dlg.appendChild(el('div', 'wl-note', linked.length ? T('مرتبط بوسائل الدفع: ', 'Linked to: ') + linked.join('، ') : T('غير مرتبط بأي وسيلة دفع.', 'Not linked to any payment method.')));
        var list = el('div', 'wl-list'); moves.forEach(function (m) { list.appendChild(moveRow(m, true)); }); if (!moves.length) list.appendChild(el('div', 'wl-note', T('لا توجد حركات بعد.', 'No movements yet.')));
        dlg.appendChild(list);
      },
      actions: [{ t: T('حذف / أرشفة', 'Delete / archive'), cls: 'app-dialog-cancel wl-danger', f: function () { var r = removeSource(sid); ctx.toast(r === 'archived' ? T('أُرشف المصدر لوجود حركات عليه', 'Archived (it has history)') : T('تم حذف المصدر', 'Source deleted')); } },
        { t: T('حفظ الاسم', 'Save name'), cls: 'app-dialog-confirm', f: function () { if (name.value.trim() && name.value.trim() !== s.name) renameSource(sid, name.value); } }] });
  }

  /* ---------- gate: asks what to do when a payment method has no linked source ---------- */
  function afterDebit(sid, amount) {
    var b = balanceOf(sid); /* the new expense is not yet in ctx.tr, so subtract it here */
    if (b - amount < 0) ctx.toast(T('تنبيه: أصبح رصيد «' + (sourceById(sid) || {}).name + '» سالبًا', 'Heads-up: “' + (sourceById(sid) || {}).name + '” is now negative'));
  }
  function gate(o) {
    if (o.ar != null) ctx.Q = o.ar;
    var sid = resolve(o.method);
    if (sid) { o.onProceed(sid); return; }
    if (!hasSources()) { o.onProceed(null); return; }
    var mname = ((ctx.methods || []).filter(function (m) { return m.id === o.method; })[0] || {}).name || o.method;
    dialog({ title: T('وسيلة الدفع غير مرتبطة', 'Payment method not linked'), mark: '!', modal: true, stack: true,
      sub: T('«' + mname + '» ليست مرتبطة بأي مصدر في المحفظة', '“' + mname + '” is not linked to any wallet source'),
      body: function (dlg) { var r = el('div', 'wl-sum'); r.appendChild(el('span', '', T('المصروف', 'Expense'))); r.appendChild(el('b', '', (o.label ? o.label + ' · ' : '') + fmt(o.amount) + ' ' + ctx.cur)); dlg.appendChild(r);
        dlg.appendChild(el('div', 'wl-note', T('المصروفات بلا ربط تظهر في التقارير ولا تُخصم من المحفظة، ويمكن ربطها لاحقًا.', 'Unlinked expenses appear in reports but are not deducted from the wallet.'))); },
      actions: [
        { t: T('ربط لأول مرة واختيار المصدر', 'Link now and choose a source'), cls: 'app-dialog-confirm', f: function () { setTimeout(function () { linkNowDialog(o, mname); }, 0); } },
        { t: T('متابعة التسجيل دون ربط', 'Continue without linking'), cls: 'app-dialog-cancel', f: function () { o.onProceed(null); } },
        { t: T('إلغاء وإعادة الإدخال', 'Cancel and re-enter'), cls: 'app-dialog-cancel wl-cancel', f: function () { if (o.onCancel) o.onCancel(); } }] });
  }
  function linkNowDialog(o, mname) {
    var sel;
    dialog({ title: T('اختر المصدر المرتبط بـ«' + mname + '»', 'Choose the source for “' + mname + '”'), mark: '⇄', modal: true,
      body: function (dlg) { sel = sourceSelect(); dlg.appendChild(field(T('المصدر', 'Source'), sel));
        var add = el('button', 'outline-button compact-button wl-inline', T('＋ إنشاء مصدر جديد', '＋ Create a new source')); add.type = 'button';
        add.addEventListener('click', function () { closeDlg(); addSourceDialog(null, function (s) { setLink(o.method, s.id); o.onProceed(s.id); }); }); dlg.appendChild(add); },
      actions: [{ t: T('رجوع', 'Back'), f: function () { setTimeout(function () { gate(o); }, 0); } }, { t: T('ربط ومتابعة', 'Link and continue'), cls: 'app-dialog-confirm', f: function () { setLink(o.method, sel.value); o.onProceed(sel.value); } }] });
  }

  /* ---------------- rendering ---------------- */
  function moveRow(m, compact) {
    var s = sourceById(m.sid), r = el('div', 'wl-move');
    var main = el('div', 'wl-move-main'), t = m.label || kindName(m.kind);
    var titleTxt = m.kind === 'expense' ? kindName('expense') + ' · ' + t : (m.label && m.kind !== 'in' && m.kind !== 'out' ? kindName(m.kind) + ' · ' + m.label : kindName(m.kind));
    var badge = (m.kind === 'expense' || m.kind === 'prepaid') && window.MasroofBrands && window.MasroofBrands.createBadgeEl ? window.MasroofBrands.createBadgeEl(m.label, m.note, ar() ? 'ar' : 'en', 'sm') : null;
    if (badge) {
      var bEl = el('b', 'brand-inline-wrap');
      bEl.appendChild(badge);
      bEl.appendChild(el('span', 'brand-inline-text', titleTxt));
      main.appendChild(bEl);
    } else {
      main.appendChild(el('b', '', titleTxt));
    }
    var peer = m.peer && sourceById(m.peer) ? (m.kind === 'out' ? ' → ' : ' ← ') + sourceById(m.peer).name : '';
    main.appendChild(el('small', '', ld(m.date) + ' · ' + (s ? s.name : '') + peer + (m.note && !compact ? ' · ' + m.note : '')));
    r.appendChild(main); var a = el('span', m.amount >= 0 ? 'pos' : 'neg', (m.amount >= 0 ? '+' : '−') + fmt(Math.abs(m.amount))); r.appendChild(a); return r;
  }
  function card(title, sub, right, onClick) {
    var c = el('button', 'wl-link'); c.type = 'button'; var l = el('span'); l.appendChild(el('b', '', title)); if (sub) l.appendChild(el('small', '', sub)); c.appendChild(l);
    if (right) c.appendChild(right); else c.appendChild(el('span', 'wl-chev', ar() ? '‹' : '›')); c.addEventListener('click', onClick); return c;
  }
  function renderMain(box) {
    var b = balances(), srcs = activeSources();
    var head = el('div', 'wl-head'); var hl = el('div'); hl.appendChild(el('h1', '', T('المحفظة', 'Wallet'))); hl.appendChild(el('p', '', T('أرصدتك الفعلية في كل مصدر', 'Your actual balance in every source'))); head.appendChild(hl); box.appendChild(head);
    var hero = el('div', 'wl-hero'); hero.appendChild(el('small', '', T('إجمالي الرصيد المتاح', 'Total available balance')));
    var big = el('b', '', fmt(total())); big.appendChild(el('em', '', ctx.cur)); hero.appendChild(big);
    hero.appendChild(el('small', '', srcs.length + T(' مصدر', ' sources')));
    var acts = el('div', 'wl-acts');
    [[T('＋ إيداع دخل', '＋ Deposit'), function () { moveDialog('deposit'); }], [T('－ سحب / تسوية', '－ Withdraw / adjust'), function () { moveDialog('withdraw'); }], [T('⇄ تحويل', '⇄ Transfer'), transferDialog]].forEach(function (x) { var bt = el('button', '', x[0]); bt.type = 'button'; bt.addEventListener('click', x[1]); acts.appendChild(bt); });
    hero.appendChild(acts); box.appendChild(hero);
    var pend = data().pending;
    if (pend.length) {
      var pp = el('div', 'panel wl-panel wl-pending'), ph = el('div', 'wl-ph-row'); ph.appendChild(el('b', 'wl-ph', T('حركات معلّقة بانتظار قرارك', 'Pending movements awaiting your decision'))); ph.appendChild(el('span', 'wl-badge', String(pend.length))); pp.appendChild(ph);
      pend.forEach(function (x) {
        var r = el('button', 'wl-move wl-pend-row'); r.type = 'button'; var mn = el('div', 'wl-move-main');
        mn.appendChild(el('b', '', T('استرداد: ', 'Refund: ') + x.title)); var sn = sourceById(x.sid);
        mn.appendChild(el('small', '', T('الرصيد غير الموزَّع من مدفوع محذوف', 'Unallocated balance of a deleted prepaid') + (sn ? ' · ' + sn.name : '')));
        r.appendChild(mn); r.appendChild(el('span', 'pos', '+' + fmt(x.amount))); r.addEventListener('click', function () { pendingDialog(x.id); }); pp.appendChild(r);
      }); box.appendChild(pp);
    }
    if (!srcs.length) {
      var e = el('div', 'wl-empty'); e.appendChild(el('b', '', T('ابدأ بإضافة أول مصدر', 'Start by adding your first source'))); e.appendChild(el('small', '', T('أضف النقد أو حسابًا بنكيًا أو بطاقة أو محفظة إلكترونية مع الرصيد الذي تحتفظ به.', 'Add cash, a bank account, a card or an e-wallet with the balance you hold.')));
      var ab = el('button', 'save-button', T('＋ إضافة مصدر', '＋ Add source')); ab.type = 'button'; ab.addEventListener('click', function () { addSourceDialog(); }); e.appendChild(ab); box.appendChild(e);
    } else {
      TYPES.forEach(function (t) {
        var list = srcs.filter(function (s) { return s.type === t.id; }); if (!list.length) return;
        var g = el('div', 'wl-group'), gh = el('div', 'wl-gh'); gh.appendChild(el('span', '', t[ar() ? 'ar' : 'en']));
        var add = el('button', 'wl-add', T('＋ إضافة', '＋ Add')); add.type = 'button'; add.addEventListener('click', function () { addSourceDialog(t.id); }); gh.appendChild(add); g.appendChild(gh);
        list.forEach(function (s) {
          var r = el('button', 'wl-src ' + t.id); r.type = 'button'; r.appendChild(el('i', '', t.ic[ar() ? 'ar' : 'en'].slice(0, 4)));
          var mid = el('div'); mid.appendChild(el('b', '', s.name));
          var links = Object.keys(data().links).filter(function (k) { return data().links[k] === s.id; }).map(function (k) { var m = (ctx.methods || []).filter(function (x) { return x.id === k; })[0]; return m ? m.name : k; });
          mid.appendChild(el('small', '', links.length ? T('مرتبط بـ ', 'Linked to ') + links.join('، ') : T('غير مرتبط', 'Not linked'))); r.appendChild(mid);
          var bal = b[s.id] || 0; r.appendChild(el('strong', bal < 0 ? 'neg' : '', fmt(bal))); r.addEventListener('click', function () { sourceDialog(s.id); }); g.appendChild(r);
        }); box.appendChild(g);
      });
      var addAny = el('button', 'outline-button wl-wide', T('＋ إضافة مصدر جديد', '＋ Add a new source')); addAny.type = 'button'; addAny.addEventListener('click', function () { addSourceDialog(); }); box.appendChild(addAny);
      var recent = allMoves().sort(function (a, b2) { return a.date < b2.date ? 1 : a.date > b2.date ? -1 : 0; }).slice(0, 5), p = el('div', 'panel wl-panel'); p.appendChild(el('b', 'wl-ph', T('آخر الحركات', 'Latest movements')));
      if (!recent.length) p.appendChild(el('small', 'wl-note', T('لا توجد حركات بعد.', 'No movements yet.'))); recent.forEach(function (m) { p.appendChild(moveRow(m)); }); box.appendChild(p);
    }
    var unlinked = (ctx.methods || []).filter(function (m) { return !resolve(m.id); }).length;
    var badge = unlinked && hasSources() ? el('span', 'wl-badge', T(unlinked + ' غير مرتبطة', unlinked + ' unlinked')) : null;
    box.appendChild(card(T('ربط وسائل الدفع بالمصادر', 'Link payment methods to sources'), T('كل مصروف يُخصم من المصدر المرتبط بوسيلة دفعه', 'Each expense is deducted from the linked source'), badge, function () { view = 'links'; render(); }));
    box.appendChild(card(T('تقارير المحفظة الشهرية', 'Monthly wallet reports'), T('إيداعات وسحب وتحويلات وأرصدة كل شهر', 'Deposits, withdrawals, transfers and balances per month'), null, function () { view = 'report'; month = month || monthOf(today()); render(); }));
    box.appendChild(card(T('الميزانيات', 'Budgets'), T('حدود التصنيفات وتنبيهات التجاوز', 'Category limits and overspend alerts'), null, function () { ctx.openBudgets(); }));
  }
  function renderLinks(box) {
    var top = el('div', 'wl-top'), back = el('button', 'outline-button compact-button', ar() ? '→ المحفظة' : '← Wallet'); back.type = 'button'; back.addEventListener('click', function () { view = 'main'; render(); }); top.appendChild(back); box.appendChild(top);
    var head = el('div', 'wl-head'), hl = el('div'); hl.appendChild(el('h1', '', T('ربط وسائل الدفع', 'Payment method links'))); hl.appendChild(el('p', '', T('كل مصروف يُخصم من المصدر المرتبط بوسيلة دفعه', 'Each expense is deducted from the source linked to its payment method'))); head.appendChild(hl); box.appendChild(head);
    if (!hasSources()) { box.appendChild(el('div', 'wl-note', T('أضف مصدرًا أولًا لتتمكن من الربط.', 'Add a source first to create links.'))); return; }
    (ctx.methods || []).forEach(function (m) {
      var row = el('div', 'wl-map' + (resolve(m.id) ? '' : ' warn')); row.appendChild(el('b', '', m.name)); row.appendChild(el('span', 'wl-arrow', ar() ? '←' : '→'));
      var s = el('select'), none = el('option', '', T('غير مرتبطة — اختر مصدرًا', 'Not linked — choose a source')); none.value = ''; s.appendChild(none);
      activeSources().forEach(function (x) { var o = el('option', '', x.name); o.value = x.id; if (data().links[m.id] === x.id) o.selected = true; s.appendChild(o); });
      s.addEventListener('change', function () { setLink(m.id, s.value || null); ctx.toast(s.value ? T('تم الربط', 'Linked') : T('أُلغي الربط', 'Link removed')); }); row.appendChild(s); box.appendChild(row);
    });
    box.appendChild(el('div', 'wl-note', T('يمكن لأكثر من وسيلة دفع أن تشير إلى المصدر نفسه. تغيير الربط يسري على المصروفات الجديدة فقط ولا يعدّل الحركات السابقة.', 'Several payment methods may point to the same source. Changing a link affects new expenses only.')));
    var add = el('button', 'save-button wl-wide', T('＋ إضافة مصدر جديد', '＋ Add a new source')); add.type = 'button'; add.addEventListener('click', function () { addSourceDialog(); }); box.appendChild(add);
  }

  function reportHtml(rep) {
    var ln = ar() ? 'rtl' : 'ltr', lang = ar() ? 'ar' : 'en', esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    var h = '<!DOCTYPE html><html dir="' + ln + '"><head><meta charset="utf-8"><style>*{box-sizing:border-box}body{font-family:Arial,sans-serif;margin:0;color:#12273d}header{border-bottom:4px solid #26a69a;padding:0 0 12px;margin-bottom:18px}h1{margin:4px 0 0;font-size:22px}table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:10.5px}th,td{border:1px solid #d9e0e9;padding:7px 7px;text-align:' + (ar() ? 'right' : 'left') + ';vertical-align:middle;line-height:1.45;word-wrap:break-word;overflow-wrap:anywhere}th{background:#16324f;color:#fff;text-align:center;font-size:10.5px}th:nth-child(1){width:14%}th:nth-child(2){width:17%}th:nth-child(3){width:34%}th:nth-child(4){width:18%}th:nth-child(5){width:17%}.c-dt{direction:ltr;unicode-bidi:isolate;text-align:center;white-space:nowrap;font-size:10px}.c-amt{direction:ltr;unicode-bidi:isolate;text-align:center;white-space:nowrap;font-weight:bold;font-size:10px}.summary{display:flex;justify-content:space-between;gap:8px 14px;background:#e7f5f0;border-radius:8px;padding:12px 14px;margin-bottom:18px;font-size:12px;flex-wrap:wrap}.total td{background:#26a69a;color:#fff;font-weight:700}.total .c-amt{background:#e7f5f0;color:#16776e}</style></head><body>';
    h += '<header><div style="color:#26a69a;font-weight:700;font-size:12px">MASROOF · ' + esc(T('تقرير المحفظة', 'Wallet report')) + '</div><h1>' + esc(monthLabel(rep.month)) + '</h1></header>';
    var s = rep.sums;
    h += '<div class="summary"><span>' + esc(T('رصيد أول الشهر', 'Opening')) + ': <b dir="ltr" style="unicode-bidi:isolate">' + fmt(s.open) + '</b></span><span>' + esc(T('إيداعات', 'Deposits')) + ': <b dir="ltr" style="unicode-bidi:isolate">' + fmt(s.deposits) + '</b></span><span>' + esc(T('سحب', 'Withdrawals')) + ': <b dir="ltr" style="unicode-bidi:isolate">' + fmt(s.withdrawals) + '</b></span><span>' + esc(T('مصروفات مخصومة', 'Expense debits')) + ': <b dir="ltr" style="unicode-bidi:isolate">' + fmt(s.expenses) + '</b></span><span>' + esc(T('رصيد آخر الشهر', 'Closing')) + ': <b dir="ltr" style="unicode-bidi:isolate">' + fmt(s.close) + '</b></span></div>';
    h += '<table><thead><tr><th>' + esc(T('التاريخ', 'Date')) + '</th><th>' + esc(T('النوع', 'Type')) + '</th><th>' + esc(T('البيان', 'Description')) + '</th><th>' + esc(T('المصدر', 'Source')) + '</th><th>' + esc(T('المبلغ', 'Amount')) + '</th></tr></thead><tbody>';
    rep.rows.forEach(function (m) {
      var sr = sourceById(m.sid);
      var bdg = (m.kind === 'expense' || m.kind === 'prepaid') && window.MasroofBrands && window.MasroofBrands.renderInlinePdfBadge ? window.MasroofBrands.renderInlinePdfBadge(m.label, m.note, lang) : '';
      h += '<tr><td class="c-dt">' + esc(m.date) + '</td><td>' + esc(kindName(m.kind)) + '</td><td>' + bdg + '<span>' + esc(m.label || m.note || '') + '</span></td><td>' + esc(sr ? sr.name : '') + '</td><td class="c-amt">' + (m.amount >= 0 ? '+' : '−') + fmt(Math.abs(m.amount)) + '</td></tr>';
    });
    h += '<tr class="total"><td colspan="4">' + esc(T('رصيد آخر الشهر', 'Closing balance')) + '</td><td class="c-amt">' + fmt(s.close) + '</td></tr></tbody></table></body></html>';
    return h;
  }
  function exportExcel(rep) {
    var html = reportHtml(rep).replace('<html ', '<html xmlns:x="urn:schemas-microsoft-com:office:excel" ');
    var blob = new Blob(['\ufeff' + html], { type: 'application/vnd.ms-excel;charset=utf-8' }), a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'masroof-wallet-' + rep.month + '.xls'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  }
  function exportPdf(rep) {
    if (typeof window.__masroofPdf !== 'function') { ctx.toast(T('تصدير PDF غير متاح', 'PDF export unavailable')); return; }
    var w = null; try { w = window.open('', '_blank'); if (w) w.document.write('<meta charset="utf-8"><body style="font-family:sans-serif;text-align:center;padding:40px">' + T('جارٍ تجهيز ملف PDF…', 'Preparing PDF…')); } catch (e) {}
    window.__masroofPdf(reportHtml(rep), 'masroof-wallet-' + rep.month + '.pdf', w, ar());
  }
  function renderReport(box) {
    month = month || monthOf(today());
    var rep = monthReport(month), s = rep.sums;
    var top = el('div', 'wl-top'), back = el('button', 'outline-button compact-button', ar() ? '→ المحفظة' : '← Wallet'); back.type = 'button'; back.addEventListener('click', function () { view = 'main'; render(); }); top.appendChild(back); box.appendChild(top);
    var head = el('div', 'wl-head'), hl = el('div'); hl.appendChild(el('h1', '', T('تقرير المحفظة', 'Wallet report'))); hl.appendChild(el('p', '', T('حركات الإيداع والسحب والتحويل والخصم', 'Deposits, withdrawals, transfers and deductions'))); head.appendChild(hl); box.appendChild(head);
    var bar = el('div', 'wl-bar'), prev = el('button', 'wl-chip', ar() ? '▶' : '◀'), nxt = el('button', 'wl-chip', ar() ? '◀' : '▶'), cur = el('span', 'wl-chip sel', monthLabel(month));
    prev.type = nxt.type = 'button'; prev.addEventListener('click', function () { month = shiftMonth(month, -1); render(); }); nxt.addEventListener('click', function () { month = shiftMonth(month, 1); render(); });
    var pdf = el('button', 'wl-chip', 'PDF'), xl = el('button', 'wl-chip', 'Excel'); pdf.type = xl.type = 'button'; pdf.addEventListener('click', function () { exportPdf(monthReport(month)); }); xl.addEventListener('click', function () { exportExcel(monthReport(month)); });
    var sp = el('span', 'wl-grow'); [prev, cur, nxt, sp, pdf, xl].forEach(function (x) { bar.appendChild(x); }); box.appendChild(bar);
    var hero = el('div', 'wl-hero'); hero.appendChild(el('small', '', T('رصيد آخر الشهر', 'Closing balance'))); var big = el('b', '', fmt(s.close)); big.appendChild(el('em', '', ctx.cur)); hero.appendChild(big);
    hero.appendChild(el('small', '', T('رصيد أول الشهر ', 'Opening ') + fmt(s.open) + ' · ' + T('صافي ', 'net ') + (r2(s.close - s.open) >= 0 ? '+' : '−') + fmt(Math.abs(s.close - s.open)))); box.appendChild(hero);
    var k = el('div', 'wl-kpis');
    [[T('إيداعات', 'Deposits'), s.deposits, 'pos'], [T('سحب وتسويات', 'Withdrawals'), s.withdrawals, 'neg'], [T('مصروفات مخصومة', 'Expense debits'), s.expenses, 'neg']].forEach(function (x) { var c = el('div', 'wl-kpi'); c.appendChild(el('small', '', x[0])); c.appendChild(el('strong', x[2], (x[1] > 0 ? '+' : x[1] < 0 ? '−' : '') + fmt(Math.abs(x[1])))); k.appendChild(c); }); box.appendChild(k);
    if (s.openings) box.appendChild(el('div', 'wl-note', T('أرصدة افتتاحية أُضيفت هذا الشهر: ', 'Opening balances added this month: ') + fmt(s.openings)));
    if (s.transfersIn || s.fees) box.appendChild(el('div', 'wl-note', T('تحويلات واردة ', 'Transfers in ') + fmt(s.transfersIn) + ' · ' + T('صادرة ', 'out ') + fmt(Math.abs(s.transfersOut)) + (s.fees ? ' · ' + T('رسوم ', 'fees ') + fmt(Math.abs(s.fees)) : '')));
    var p = el('div', 'panel wl-panel'); p.appendChild(el('b', 'wl-ph', T('الأرصدة حسب المصدر', 'Balances by source')));
    if (!rep.per.length) p.appendChild(el('small', 'wl-note', T('لا توجد مصادر.', 'No sources.')));
    rep.per.forEach(function (r) { var row = el('div', 'wl-move'), mn = el('div', 'wl-move-main'); mn.appendChild(el('b', '', r.source.name)); mn.appendChild(el('small', '', T('أول ', 'open ') + fmt(r.open) + ' · ' + T('آخر ', 'close ') + fmt(r.close))); row.appendChild(mn); row.appendChild(el('span', r.delta >= 0 ? 'pos' : 'neg', (r.delta >= 0 ? '+' : '−') + fmt(Math.abs(r.delta)))); p.appendChild(row); });
    box.appendChild(p);
    var chips = el('div', 'wl-bar'); [['all', T('الكل', 'All')], ['deposit', T('إيداعات', 'Deposits')], ['withdraw', T('سحب', 'Withdrawals')], ['transfer', T('تحويلات', 'Transfers')], ['expense', T('مصروفات', 'Expenses')]].forEach(function (f) {
      var c = el('button', 'wl-chip' + (filter === f[0] ? ' sel' : ''), f[1]); c.type = 'button'; c.addEventListener('click', function () { filter = f[0]; render(); }); chips.appendChild(c); }); box.appendChild(chips);
    var match = { all: function () { return true; }, deposit: function (m) { return m.kind === 'deposit' || m.kind === 'refund' || m.kind === 'open' || (m.kind === 'adjust' && m.amount > 0); }, withdraw: function (m) { return m.kind === 'withdraw' || (m.kind === 'adjust' && m.amount < 0); }, transfer: function (m) { return m.kind === 'in' || m.kind === 'out' || m.kind === 'fee'; }, expense: function (m) { return m.kind === 'expense' || m.kind === 'prepaid'; } }[filter];
    var list = el('div', 'panel wl-panel'), shown = rep.rows.filter(match);
    if (!shown.length) list.appendChild(el('small', 'wl-note', T('لا توجد حركات في هذا الشهر.', 'No movements this month.'))); shown.forEach(function (m) { list.appendChild(moveRow(m)); }); box.appendChild(list);
  }
  function render() {
    if (!root || !document.body.contains(root)) return;
    var st = window.scrollY; root.textContent = ''; var box = el('div', 'wl-page'); root.appendChild(box);
    if (view === 'links') renderLinks(box); else if (view === 'report') renderReport(box); else renderMain(box);
    if (st) window.scrollTo(0, st);
  }
  function mount(r) { if (root !== r) { root = r; view = 'main'; } render(); }
  function setCtx(c) {
    var changed = c.tr !== lastTr || c.Q !== ctx.Q; lastTr = c.tr;
    for (var k in c) ctx[k] = c[k];
    if (changed && root && document.body.contains(root)) render();
  }

  
  function reconcileExpenses(expenses) {
    ctx.tr = Array.isArray(expenses) ? expenses.slice() : [];
    if (root && document.body.contains(root)) render();
  }

  window.MasroofWallet = { mount: mount, setCtx: setCtx, reconcileExpenses: reconcileExpenses, gate: gate, resolve: resolve, hasSources: hasSources, afterDebit: afterDebit, exportData: exportData, mergeData: mergeData, core: core,
    onPrepaidDeleted: function (info) { var p = onPrepaidDeleted(info); if (p) ctx.toast(T('أُنشئ استرداد معلّق بقيمة ' + fmt(p.amount) + ' — راجعه في المحفظة', 'Pending refund of ' + fmt(p.amount) + ' created — review it in the Wallet')); return p; },
    prepaidDebit: function (o) { /* o: {method, amount, label, onDone} */
      gate({ method: o.method, amount: o.amount, label: o.label, ar: o.ar, onCancel: o.onCancel, onProceed: function (sid) { if (sid) addMove(sid, 'prepaid', -o.amount, today(), o.label, '', { ref: o.ref }); if (o.onDone) o.onDone(sid); } });
    } };

  /* v87: lightweight summary snapshot helper for dashboard sync */
  if (window.MasroofWallet) {
    window.MasroofWallet.version = "v123-20270101";
    window.MasroofWallet.getTotalBalance = function () {
      try { return total(); } catch (e) { return 0; }
    };
    window.MasroofWallet.getSourceBalances = function () {
      try { return balances(); } catch (e) { return {}; }
    };
  }

})();
