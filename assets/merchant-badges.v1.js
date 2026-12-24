/* MASROOF — Merchant Brand Badges Engine v2.1 (Supports 2,500+ Brands + Local 128x128 PNGs)
   - Reads `assets/egypt_merchants.json` (both `{ merchants: [...] }` and flat array formats)
   - Priority:
       1) Local 128x128 PNG (`./assets/logos/<id>.png`) fetched via GitHub Actions (instant + offline)
       2) Direct remote 128x128 logo URL / Google Favicon fallback
       3) Styled Brand Monogram Badge (for local Cairo/Tagamoa/Mansoura shops without websites)
   - Injects badges into Overview Recent Expenses, Expenses Table, Reports Period List, and Wallet.
*/
(function () {
  'use strict';

  var JSON_URL = './assets/egypt_merchants.json?v=brands-2500-v70';
  var exactIndex = Object.create(null);
  var tokenList = [];
  var totalCount = 0;
  var isLoaded = false;
  var sched = false;

  function norm(s) {
    return String(s || '')
      .toLowerCase()
      .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ة/g, 'ه')
      .replace(/[ىی]/g, 'ي')
      .replace(/[^\u0600-\u06FFa-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function indexMerchants(list) {
    exactIndex = Object.create(null);
    tokenList = [];
    totalCount = (list || []).length;
    (list || []).forEach(function (m) {
      if (!m) return;
      var names = [m.ar, m.en, m.name, m.nameAr, m.nameEn].concat(m.aliases || m.keywords || []);
      names.forEach(function (nm) {
        var k = norm(nm);
        if (k.length < 2) return;
        if (!exactIndex[k]) exactIndex[k] = m;
        if (k.length >= 3) tokenList.push({ k: k, m: m });
      });
    });
    tokenList.sort(function (a, b) { return b.k.length - a.k.length; });
    isLoaded = true;
    ping();
  }

  function resolveBrand(text) {
    if (!isLoaded || !text) return null;
    var q = norm(text);
    if (!q) return null;
    if (exactIndex[q]) return exactIndex[q];
    var padded = ' ' + q + ' ';
    for (var i = 0; i < tokenList.length; i++) {
      var item = tokenList[i];
      if (padded.indexOf(' ' + item.k + ' ') !== -1 || (item.k.length >= 4 && q.indexOf(item.k) !== -1)) {
        return item.m;
      }
    }
    return null;
  }

  function buildBadgeEl(brand, size) {
    var sizeClass = size === 'lg' ? 'brand-badge--lg' : 'brand-badge--sm';
    var candidates = [];
    if (brand.localLogo) candidates.push(brand.localLogo);
    if (brand.logo && candidates.indexOf(brand.logo) === -1) candidates.push(brand.logo);
    if (brand.domain) {
      var gFav = 'https://www.google.com/s2/favicons?domain=' + encodeURIComponent(brand.domain) + '&sz=128';
      if (candidates.indexOf(gFav) === -1) candidates.push(gFav);
    }

    var wrap = document.createElement('span');
    if (!candidates.length) {
      wrap.className = 'brand-badge ' + sizeClass;
      wrap.style.background = brand.color || '#173555';
      wrap.style.color = '#ffffff';
      wrap.textContent = brand.short || (brand.en || brand.ar || 'MR').slice(0, 2).toUpperCase();
      return wrap;
    }

    wrap.className = 'brand-badge ' + sizeClass + ' has-logo';
    var img = document.createElement('img');
    img.alt = brand.ar || brand.en || '';
    img.loading = 'lazy';
    img.decoding = 'async';
    img.referrerPolicy = 'no-referrer';

    var idx = 0;
    function nextSrc() {
      if (idx >= candidates.length) {
        wrap.className = 'brand-badge ' + sizeClass;
        wrap.style.background = brand.color || '#173555';
        wrap.style.color = '#ffffff';
        wrap.textContent = brand.short || (brand.en || brand.ar || 'MR').slice(0, 2).toUpperCase();
        return;
      }
      img.src = candidates[idx++];
    }
    img.onerror = nextSrc;
    wrap.appendChild(img);
    nextSrc();
    return wrap;
  }

  function decorateOverviewRecent() {
    var items = document.querySelectorAll('.recent-panel .expense-item');
    Array.prototype.forEach.call(items, function (row) {
      var iconBox = row.querySelector('.expense-icon');
      var titleEl = row.querySelector('.expense-main b');
      if (!iconBox || !titleEl) return;
      var txt = (titleEl.textContent || '').trim();
      if (!txt || iconBox.getAttribute('data-brand-q') === txt) return;
      var brand = resolveBrand(txt);
      if (!brand) return;
      iconBox.setAttribute('data-brand-q', txt);
      iconBox.classList.add('has-brand');
      iconBox.classList.remove('cat-emoji-icon');
      iconBox.textContent = '';
      iconBox.appendChild(buildBadgeEl(brand, 'lg'));
    });
  }

  function decorateInlineTarget(container, shopText) {
    if (!container || !shopText) return;
    var key = shopText.trim();
    if (!key || container.getAttribute('data-brand-q') === key) return;
    var brand = resolveBrand(key);
    if (!brand) return;
    container.setAttribute('data-brand-q', key);
    if (container.querySelector('.brand-badge')) return;
    var badge = buildBadgeEl(brand, 'sm');
    badge.style.marginInlineEnd = '6px';
    container.insertBefore(badge, container.firstChild);
  }

  function decorateExpensesTable() {
    var rows = document.querySelectorAll('.expenses-page-section .table-panel tbody tr');
    Array.prototype.forEach.call(rows, function (tr) {
      var tds = tr.querySelectorAll('td');
      if (tds.length < 4) return;
      var cell = tds[3];
      var shopEl = cell.querySelector('.table-shop-name') || cell.querySelector('strong, b') || cell;
      var txt = (shopEl.textContent || '').trim();
      if (txt) decorateInlineTarget(shopEl, txt);
    });
  }

  function decorateReportsPeriodList() {
    var rows = document.querySelectorAll('.report-expenses-list .period-expense-row');
    Array.prototype.forEach.call(rows, function (row) {
      var sm = row.querySelector('small');
      if (!sm) return;
      var txt = (sm.textContent || '').trim();
      if (txt) decorateInlineTarget(sm, txt);
    });
  }

  function run() {
    sched = false;
    if (!isLoaded) return;
    decorateOverviewRecent();
    decorateExpensesTable();
    decorateReportsPeriodList();
  }

  function ping() {
    if (!sched) {
      sched = true;
      requestAnimationFrame(run);
    }
  }

  function init() {
    var root = document.getElementById('root') || document.body;
    new MutationObserver(ping).observe(root, { childList: true, subtree: true });
    fetch(JSON_URL)
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        if (!data) return;
        var list = Array.isArray(data) ? data : (data.merchants || data.brands || []);
        indexMerchants(list);
      })
      .catch(function () {});
  }

  window.MasroofMerchantBadges = {
    version: '2.1.0',
    resolve: resolveBrand,
    renderBadge: buildBadgeEl,
    count: function () { return totalCount; }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
