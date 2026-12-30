/* v120: collapsible cards in More; payment methods live in the wallet tab */
(function () {
  var open = {}, N = ':not(#_):not(#__):not(#___)';
  var s = document.createElement('style');
  s.textContent = 'html body .more-page-section' + N + '{display:flex!important;flex-direction:column;gap:8px}html body .more-page-section>*' + N + '{margin:0!important}'
    + 'html body [data-mxh="1"]' + N + '{display:none!important}'
    + '.mxh{display:flex;justify-content:space-between;align-items:center;width:100%;box-sizing:border-box;padding:0 14px;min-height:48px;background:var(--surface,#fff);color:inherit;border:1px solid var(--line,#e3e7ec);border-radius:16px;font:inherit;font-weight:700;font-size:14px;cursor:pointer}'
    + '.mxh.sub{width:auto;margin-inline:12px!important;min-height:42px;font-size:13px}.mxh i{font-style:normal;color:#4169e1;font-size:18px}'
    + 'html body .backup-grid div:has(>button)' + N + '{flex-wrap:wrap!important}html body .backup-grid button' + N + '{margin-inline:0!important;max-width:100%!important}'
    + 'html body .payment-settings-panel button' + N + '{white-space:nowrap!important;min-width:max-content}';
  document.head.appendChild(s);
  var CARDS = [['id', '.device-identity-card'], ['set', '#mx-acc', '⚙️ إعدادات الحساب', '⚙️ Account settings'], ['set', '#mx-set'],
    ['shared', '.shared-wallet-panel', '👨‍👩‍👧 المحفظة المشتركة', '👨‍👩‍👧 Shared wallet'], ['sec', '.security-panel', '🔐 أمان الجهاز', '🔐 Device security'],
    ['voice', '.voice-mode-card', '🎙️ الإدخال الصوتي', '🎙️ Voice input'], ['safe', '.data-safety-panel'],
    ['bk', null, '🗂️ النسخ الاحتياطي', '🗂️ Backup'], ['local', '.backup-grid', '💾 النسخ المحلي', '💾 Local copy', 1],
    ['drive', '.drive-sync-card', '☁️ Google Drive', '☁️ Google Drive', 1], ['script', '.app-script-card', '📜 Apps Script', '📜 Apps Script', 1]];
  function ar() { return !document.querySelector('.is-english'); }
  function hide(e, v) { v = v ? '1' : '0'; if (e.getAttribute('data-mxh') !== v) e.setAttribute('data-mxh', v); }
  function order(e, n) { if (e.style.order !== String(n)) e.style.order = n; }
  function more() {
    var p = document.querySelector('.more-page-section');
    if (!p) return;
    [].forEach.call(p.children, function (c) {
      if (c.classList.contains('page-heading') || (!c.id && !c.querySelector('button,input,select') && c.textContent.trim().length < 20 && /عملية|operation|transaction/i.test(c.textContent))) hide(c, true);
    });
    CARDS.forEach(function (c, i) {
      var key = c[0], sub = !!c[4];
      if (c[2]) {
        var h = p.querySelector(':scope>.mxh[data-k="' + key + '"]');
        if (!h) {
          h = document.createElement('button'); h.type = 'button'; h.className = 'mxh' + (sub ? ' sub' : ''); h.setAttribute('data-k', key);
          h.appendChild(document.createElement('span')); h.appendChild(document.createElement('i'));
          h.onclick = function () { open[key] = !open[key]; more(); };
          p.appendChild(h);
        }
        var label = ar() ? c[2] : c[3], arrow = open[key] ? '⌄' : '‹';
        if (h.firstChild.textContent !== label) h.firstChild.textContent = label;
        if (h.lastChild.textContent !== arrow) h.lastChild.textContent = arrow;
        order(h, i * 2); hide(h, sub && !open.bk);
      }
      var e = c[1] && p.querySelector(c[1]);
      if (!e) return;
      order(e, i * 2 + 1);
      var shown = key === 'id' || key === 'safe' || (open[key] && (!sub || open.bk));
      hide(e, !shown);
    });
    var g = p.querySelector('.backup-grid');
    if (g && !g.querySelector('.mx-bkt')) {
      var t = document.createElement('div'); t.className = 'mx-bkt'; t.style.gridColumn = '1/-1';
      var b = document.createElement('b'), d = document.createElement('small');
      b.textContent = ar() ? 'النسخ الاحتياطي — بياناتك معك دائمًا' : 'Backup — your data stays with you';
      d.textContent = ar() ? ' تصدير نسخة JSON أو استرجاع نسخة سابقة. يظهر تذكير عند التشغيل، وتُنشأ نسخة تلقائيًا إذا مر أكثر من 5 أيام.' : ' Export or restore a JSON copy. A copy is created automatically after 5 days.';
      d.style.display = 'block'; t.appendChild(b); t.appendChild(d); g.prepend(t);
      var old = g.querySelector('.masroof-backup-unified-title'); if (old) hide(old, true);
    }
  }
  var payOpen = false;
  function wallet() {
    var link = [].filter.call(document.querySelectorAll('button'), function (b) { return /^\s*(ربط وسائل الدفع|Link payment)/.test(b.textContent); })[0];
    var card = document.getElementById('mx-paycard');
    if (!link) return;
    if (!card) {
      card = document.createElement('div'); card.id = 'mx-paycard';
      var h = document.createElement('button'); h.type = 'button'; h.className = 'mxh';
      var body = document.createElement('div'); body.id = 'mx-pay';
      h.onclick = function () { payOpen = !payOpen; wallet(); };
      card.appendChild(h); card.appendChild(body); card.style.marginBottom = '10px';
      link.parentNode.insertBefore(card, link);
    }
    var head = card.firstChild, box = card.lastChild;
    var text = (ar() ? 'وسائل الدفع' : 'Payment methods') + (payOpen ? '  ⌄' : '  ‹');
    if (head.textContent !== text) head.textContent = text;
    var disp = payOpen ? '' : 'none';
    if (box.style.display !== disp) box.style.display = disp;
    if (window.__mxPayTick && box.dataset.on !== '1') { box.dataset.on = '1'; window.__mxPayTick(Date.now()); }
  }
  new MutationObserver(function () { more(); wallet(); }).observe(document.documentElement, { childList: true, subtree: true });
})();
