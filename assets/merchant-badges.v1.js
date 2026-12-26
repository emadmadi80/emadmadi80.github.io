/* MASROOF — Merchant Brand Badges v1.3.0 (Flicker-Free & Restored-Expense Locked) */
(function () {
  'use strict';

  var CATALOG_URLS = [
    './assets/egypt_merchants_v4.json?v=brands-4000-v79',
    './assets/egypt_merchants.json?v=brands-2500-v79'
  ];

  var MANUAL_LOGOS = {
    'carrefour': './assets/logos/carrefour.png',
    'hyper_one': './assets/logos/hyper_one.png',
    'seoudi': './assets/logos/seoudi.png',
    'spinneys': './assets/logos/spinneys.png',
    'kazyon': './assets/logos/kazyon.png',
    'fathalla': './assets/logos/fathalla.png',
    'ikea_eg': './assets/logos/ikea_eg.png',
    'el_abd': './assets/logos/el_abd.png',
    'b_laban': './assets/logos/b_laban.png',
    'talabat': './assets/logos/talabat.png',
    'breadfast': './assets/logos/breadfast.png',
    'fawry_eg': './assets/logos/fawry_eg.png',
    'chillout_eg': './assets/logos/chillout_eg.png',
    'el_tawheed_el_nour': './assets/logos/el_tawheed_el_nour.png',
    'al_baraka_mall': './assets/logos/al_baraka_mall.png',
    'el_dahan': './assets/logos/el_dahan.png',
    'heliopolis_market': './assets/logos/heliopolis_market.png',
    'bayouki': './assets/logos/bayouki.png',
    'katsu_sushi': './assets/logos/katsu_sushi.png'
  };

  var catalog = [];
  var aliasIndex = [];
  var loaded = false;
  var loading = false;
  var failedUrls = Object.create(null);
  var pendingRaf = 0;

  function normText(s) {
    return String(s || '')
      .toLowerCase()
      .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ة/g, 'ه')
      .replace(/[ىی]/g, 'ي')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function makeShort(entry) {
    if (entry && entry.short) return String(entry.short).slice(0, 3).toUpperCase();
    var src = (entry && (entry.en || entry.ar)) || 'MS';
    var parts = String(src).trim().split(/\s+/);
    if (parts.length >= 2 && /^[a-z0-9]+$/i.test(parts[0])) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return String(src).replace(/[^a-z0-9\u0600-\u06ff]/gi, '').slice(0, 2).toUpperCase() || 'MS';
  }

  function buildIndex(list) {
    var idx = [];
    (list || []).forEach(function (m) {
      if (!m || typeof m !== 'object') return;
      var id = String(m.id || '').trim();
      var terms = [];
      [m.ar, m.en, id.replace(/_br_\d+$/, '').replace(/_/g, ' ')].concat(m.aliases || []).forEach(function (t) {
        var nt = normText(t);
        if (nt && nt.length >= 2) terms.push(nt);
      });
      var uniqueTerms = Array.from(new Set(terms));
      var localLogo = m.localLogo || (id ? './assets/logos/' + id + '.png' : '');
      if (MANUAL_LOGOS[id]) localLogo = MANUAL_LOGOS[id];
      idx.push({
        id: id,
        ar: m.ar || '',
        en: m.en || '',
        color: m.color || '#173555',
        short: makeShort(m),
        localLogo: localLogo,
        terms: uniqueTerms
      });
    });
    idx.sort(function (a, b) {
      var la = Math.max.apply(null, [0].concat(a.terms.map(function (x) { return x.length; })));
      var lb = Math.max.apply(null, [0].concat(b.terms.map(function (x) { return x.length; })));
      return lb - la;
    });
    aliasIndex = idx;
  }

  function matchMerchant(text) {
    var nt = normText(text);
    if (!nt) return null;
    for (var i = 0; i < aliasIndex.length; i++) {
      var item = aliasIndex[i];
      for (var j = 0; j < item.terms.length; j++) {
        var term = item.terms[j];
        if (nt === term || nt.indexOf(term) !== -1) {
          return item;
        }
      }
    }
    return null;
  }

  function ensureStyles() {
    if (document.getElementById('masroof-badge-lock-css')) return;
    var style = document.createElement('style');
    style.id = 'masroof-badge-lock-css';
    style.textContent = [
      '.brand-badge{box-sizing:border-box!important;display:inline-grid!important;place-items:center!important;flex:0 0 auto!important;overflow:hidden!important;transition:none!important;animation:none!important;transform:none!important;}',
      '.brand-badge--lg{width:34px!important;height:34px!important;min-width:34px!important;min-height:34px!important;border-radius:9px!important;}',
      '.brand-badge--sm{width:24px!important;height:24px!important;min-width:24px!important;min-height:24px!important;border-radius:7px!important;}',
      '.brand-badge.has-logo{background:transparent!important;padding:0!important;}',
      '.brand-badge img{width:100%!important;height:100%!important;object-fit:contain!important;display:block!important;transition:none!important;animation:none!important;}'
    ].join('\n');
    (document.head || document.documentElement).appendChild(style);
  }

  function createBadgeElement(entry, sizeClass, labelText) {
    var badge = document.createElement('span');
    badge.className = 'brand-badge ' + sizeClass;
    badge.setAttribute('aria-hidden', 'true');

    var color = (entry && entry.color) || '#173555';
    var shortText = entry ? makeShort(entry) : (makeShort({ en: labelText }) || 'MS');
    badge.style.background = color;
    badge.style.color = '#ffffff';

    var fallbackSpan = document.createElement('span');
    fallbackSpan.textContent = shortText;
    fallbackSpan.style.fontSize = sizeClass === 'brand-badge--lg' ? '10px' : '8.5px';
    fallbackSpan.style.fontWeight = '800';
    fallbackSpan.style.lineHeight = '1';

    var logoUrl = entry && entry.localLogo ? entry.localLogo : '';
    if (logoUrl && !failedUrls[logoUrl]) {
      var img = document.createElement('img');
      img.decoding = 'async';
      img.loading = 'eager';
      img.alt = '';
      img.src = logoUrl;
      img.onload = function () {
        badge.classList.add('has-logo');
        badge.style.background = 'transparent';
      };
      img.onerror = function () {
        failedUrls[logoUrl] = true;
        badge.classList.remove('has-logo');
        badge.style.background = color;
        if (img.parentNode === badge) badge.removeChild(img);
        if (!fallbackSpan.parentNode) badge.appendChild(fallbackSpan);
      };
      badge.appendChild(img);
    } else {
      badge.appendChild(fallbackSpan);
    }

    return badge;
  }

  function extractRowLabel(el) {
    if (!el) return '';
    var clone = el.cloneNode(true);
    Array.prototype.forEach.call(clone.querySelectorAll('.brand-badge, .restored-expense-badge, .source-badge, button'), function (n) {
      n.remove();
    });
    return (clone.textContent || '').trim();
  }

  function lockElementBadge(target, sizeClass) {
    if (!target || !target.parentNode) return;
    var label = extractRowLabel(target);
    if (!label) return;
    var sig = sizeClass + '|' + normText(label);
    if (target.getAttribute('data-badge-locked') === sig && target.querySelector('.brand-badge')) {
      return;
    }

    var entry = matchMerchant(label);
    var existing = target.querySelector('.brand-badge');
    var nextBadge = createBadgeElement(entry, sizeClass, label);

    if (existing) {
      existing.replaceWith(nextBadge);
    } else {
      target.insertBefore(nextBadge, target.firstChild);
    }
    target.setAttribute('data-badge-locked', sig);
  }

  function applyBadges() {
    if (!loaded) return;
    ensureStyles();

    var listIcons = document.querySelectorAll('.expenses-page-section .expense-icon, .recent-panel .expense-icon');
    Array.prototype.forEach.call(listIcons, function (ic) {
      var row = ic.closest('.expense-item') || ic.parentElement;
      var nameEl = row ? (row.querySelector('.expense-main b') || row.querySelector('b') || row) : ic;
      var label = extractRowLabel(nameEl) || extractRowLabel(ic);
      if (!label) return;
      var sig = 'lg|' + normText(label);
      if (ic.getAttribute('data-badge-locked') === sig && ic.querySelector('.brand-badge')) return;
      var entry = matchMerchant(label);
      ic.textContent = '';
      ic.classList.add('has-brand');
      ic.appendChild(createBadgeElement(entry, 'brand-badge--lg', label));
      ic.setAttribute('data-badge-locked', sig);
    });

    var shopCells = document.querySelectorAll('.expenses-page-section .table-panel tbody tr td:nth-child(4)');
    Array.prototype.forEach.call(shopCells, function (td) {
      var holder = td.querySelector('.table-shop-name') || td;
      lockElementBadge(holder, 'brand-badge--sm');
    });
  }

  function scheduleApply() {
    if (pendingRaf) return;
    pendingRaf = requestAnimationFrame(function () {
      pendingRaf = 0;
      applyBadges();
    });
  }

  function loadCatalog(index) {
    if (index >= CATALOG_URLS.length) {
      loaded = true;
      loading = false;
      buildIndex([]);
      scheduleApply();
      return;
    }
    fetch(CATALOG_URLS[index], { cache: 'default' })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (data) {
        catalog = Array.isArray(data) ? data : (data.merchants || []);
        buildIndex(catalog);
        loaded = true;
        loading = false;
        scheduleApply();
      })
      .catch(function () {
        loadCatalog(index + 1);
      });
  }

  function init() {
    if (loading) return;
    loading = true;
    ensureStyles();
    loadCatalog(0);

    var root = document.getElementById('root') || document.body;
    if (root && typeof MutationObserver !== 'undefined') {
      var observer = new MutationObserver(function (mutations) {
        for (var i = 0; i < mutations.length; i++) {
          var m = mutations[i];
          if (m.type === 'childList' && m.addedNodes && m.addedNodes.length) {
            var onlyBadge = true;
            for (var j = 0; j < m.addedNodes.length; j++) {
              var n = m.addedNodes[j];
              if (!(n.nodeType === 1 && n.classList && n.classList.contains('brand-badge'))) {
                onlyBadge = false;
                break;
              }
            }
            if (!onlyBadge) {
              scheduleApply();
              break;
            }
          }
        }
      });
      observer.observe(root, { childList: true, subtree: true });
    }
  }

  window.MasroofMerchantBadges = {
    version: '1.3.0',
    refresh: function () {
      Array.prototype.forEach.call(document.querySelectorAll('[data-badge-locked]'), function (el) {
        el.removeAttribute('data-badge-locked');
      });
      scheduleApply();
    },
    match: matchMerchant
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
