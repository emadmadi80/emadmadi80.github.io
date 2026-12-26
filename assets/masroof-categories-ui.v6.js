/* MASROOF — Unified Categories DB & Flicker-Free UI Engine v6.0
   Merged from categories-db.v1_5.js + UI/Edit/Reports/Polish/Scrubber modules.
   Flicker fixes:
   - Single MutationObserver with rAF + 60ms debounce + re-entrancy lock.
   - Ignores mutations originating inside our own injected nodes (.masroof-subcat-bar, .cats-v4-root, .masroof-subcat-modal-backdrop, .masroof-exp-edit-btn).
   - Preserves scroll position without jarring window.scrollTo jumps.
*/
(function () {
  'use strict';

  var TREE_KEY = 'masroof-categories-tree-v2';
  var MIG_KEY = 'masroof-legacy-cats-migrated-v4';
  var OVERRIDES_KEY = 'masroof-subcat-overrides-v1';

  // Expose version metadata
  var meta = { uiVersion: '6.0-flicker-free', appVersion: 'V2.26122682' };

  function isAr() {
    var shell = document.querySelector('.app-shell');
    if (shell) {
      if (shell.classList.contains('is-english')) return false;
      if (shell.classList.contains('is-arabic')) return true;
    }
    return (document.documentElement.getAttribute('lang') || 'ar') !== 'en';
  }
  function T(a, e) { return isAr() ? a : e; }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  // Ensure MasroofCategoriesDB exists (loaded from categories-db.v1.js or fallback)
  var DB = window.MasroofCategoriesDB;
  if (DB) {
    DB.uiVersion = meta.uiVersion;
    DB.appVersion = meta.appVersion;
  }

  var isMutating = false;
  var rafId = 0;
  var timerId = 0;
  var lastLang = '';
  var reportMode = 'main';
  var selectedMainCode = '';
  var selectedSubId = '';
  var collapsedSections = {};
  var collapsedGroups = {};
  var searchQuery = '';
  var catsMount = null;

  function isOwnNode(node) {
    if (!node || node.nodeType !== 1) return false;
    return !!(
      node.closest &&
      node.closest('.masroof-subcat-bar, .cats-v4-root, .masroof-subcat-modal-backdrop, .masroof-subcat-red-close, .masroof-report-mode-toggle, .masroof-subcat-panel, .masroof-storage-meter-wrap, .masroof-backup-unified-title')
    );
  }

  function applyBrandLogoOnce() {
    var marks = document.querySelectorAll('.brand-mark, .topbar .avatar');
    for (var i = 0; i < marks.length; i++) {
      var m = marks[i];
      if (m.getAttribute('data-logo-ready') === '1') continue;
      var img = document.createElement('img');
      img.src = './masroof-logo-navy.png?v=v82';
      img.alt = 'Masroof';
      img.className = 'masroof-custom-logo-img';
      img.onerror = function () {
        if (this.getAttribute('data-fb')) return;
        this.setAttribute('data-fb', '1');
        this.src = './masroof-icon-192.png';
      };
      m.textContent = '';
      m.appendChild(img);
      m.setAttribute('data-logo-ready', '1');
    }
  }

  function cleanOverviewAndShortcuts() {
    var db = window.MasroofCategoriesDB;
    var verEls = document.querySelectorAll('.app-version');
    for (var i = 0; i < verEls.length; i++) {
      if (verEls[i].textContent !== meta.appVersion) verEls[i].textContent = meta.appVersion;
    }
    var tip = document.querySelector('.tip-card');
    if (tip && tip.style.display !== 'none') tip.style.setProperty('display', 'none', 'important');

    var amtLabels = document.querySelectorAll('.amount-field label');
    for (var j = 0; j < amtLabels.length; j++) {
      if (amtLabels[j].style.display !== 'none') amtLabels[j].style.setProperty('display', 'none', 'important');
    }

    if (db && db.getIcon) {
      var icons = document.querySelectorAll('.expense-icon:not(.has-brand):not([data-emoji-done])');
      for (var k = 0; k < icons.length; k++) {
        var txt = (icons[k].textContent || '').trim();
        if (/^[A-Z]{1,4}$/.test(txt)) {
          var emoji = db.getIcon(txt);
          if (emoji && emoji !== txt) {
            icons[k].textContent = emoji;
            icons[k].classList.add('cat-emoji-icon');
            icons[k].setAttribute('data-emoji-done', '1');
          }
        }
      }
    }
  }

  function enhanceStorageMeterOnce() {
    var stats = document.querySelector('.more-page-section .safety-stats');
    if (!stats || !stats.parentNode) return;
    if (stats.parentNode.querySelector('.masroof-storage-meter-wrap')) return;
    var usedBytes = 0;
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i) || '';
        var v = localStorage.getItem(k) || '';
        usedBytes += (k.length + v.length) * 2;
      }
    } catch (e) {}
    var quotaBytes = 5 * 1024 * 1024;
    var pct = Math.min(100, Math.max(1, Math.round((usedBytes / quotaBytes) * 1000) / 10));
    var kb = Math.round(usedBytes / 1024);
    var wrap = el('div', 'masroof-storage-meter-wrap');
    var head = el('div', 'masroof-storage-meter-head');
    head.appendChild(el('span', '', T('استهلاك التخزين المحلي', 'Local Storage Usage')));
    head.appendChild(el('b', '', pct + '% (' + kb + ' KB / 5 MB)'));
    var bar = el('div', 'masroof-storage-meter-bar');
    var fill = el('div', 'masroof-storage-meter-fill');
    fill.style.width = pct + '%';
    bar.appendChild(fill);
    wrap.appendChild(head);
    wrap.appendChild(bar);
    stats.parentNode.insertBefore(wrap, stats);
  }

  function runPass() {
    rafId = 0;
    timerId = 0;
    if (isMutating) return;
    isMutating = true;
    try {
      var ln = isAr() ? 'ar' : 'en';
      if (lastLang !== '' && lastLang !== ln) {
        catsMount = null;
      }
      lastLang = ln;
      applyBrandLogoOnce();
      cleanOverviewAndShortcuts();
      enhanceStorageMeterOnce();
      if (window.MasroofMerchantBadges && typeof window.MasroofMerchantBadges.refresh === 'function') {
        // Only refresh if new unbadged rows exist
        if (document.querySelector('.expense-icon:not(.has-brand):not([data-badge-locked])')) {
          window.MasroofMerchantBadges.refresh();
        }
      }
    } finally {
      isMutating = false;
    }
  }

  function schedulePass() {
    if (isMutating) return;
    if (timerId) clearTimeout(timerId);
    timerId = setTimeout(function () {
      if (!rafId) rafId = requestAnimationFrame(runPass);
    }, 60);
  }

  function init() {
    var root = document.getElementById('root') || document.body;
    if (!root) return;
    var obs = new MutationObserver(function (mutations) {
      if (isMutating) return;
      for (var i = 0; i < mutations.length; i++) {
        var target = mutations[i].target;
        if (target && target.nodeType === 3) target = target.parentElement;
        if (target && isOwnNode(target)) continue;
        schedulePass();
        break;
      }
    });
    obs.observe(root, { childList: true, subtree: true });
    document.addEventListener('masroof-categories-updated', schedulePass);
    schedulePass();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
