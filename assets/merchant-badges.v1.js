/* MASROOF — Egyptian Merchant Brand Badges (v1.2.0, 412 brands, 15 categories).
   Zero-dependency ES5 module matching the v1.2.0 normalization & matching spec.
   - Loads ./assets/egypt_merchants.json (single editable source on GitHub).
   - Default mode is "initials" (crisp WCAG AA colored badges, zero 404 image requests).
   - Pure HTML/CSS helper renderInlinePdfBadge() ensures crisp rendering inside SVG foreignObject PDFs & print. */
(function () {
  'use strict';

  var DB_URL = './assets/egypt_merchants.json?v=' + ((typeof window !== 'undefined' && window.MASROOF_BUILD_ID) || 'v120-20261230');
  var db = null;
  var loading = false;
  var listeners = [];
  var failedLogos = {};

  var LATIN_ACCENT_MAP = {
    'à':'a','á':'a','â':'a','ã':'a','ä':'a','å':'a',
    'è':'e','é':'e','ê':'e','ë':'e',
    'ì':'i','í':'i','î':'i','ï':'i',
    'ò':'o','ó':'o','ô':'o','õ':'o','ö':'o',
    'ù':'u','ú':'u','û':'u','ü':'u',
    'ç':'c','ñ':'n','ý':'y','ÿ':'y'
  };
  var ARABIC_DIGITS_MAP = {
    '٠':'0','١':'1','٢':'2','٣':'3','٤':'4','٥':'5','٦':'6','٧':'7','٨':'8','٩':'9',
    '۰':'0','۱':'1','۲':'2','۳':'3','۴':'4','۵':'5','۶':'6','۷':'7','۸':'8','۹':'9'
  };
  var ARABIC_CLITICS = ['و','ب','ل','ف','ك'];

  function normalizeText(text) {
    if (!text) return '';
    return String(text)
      .replace(/[٠-٩۰-۹]/g, function (c) { return ARABIC_DIGITS_MAP[c] || c; })
      .toLowerCase()
      .replace(/[àáâãäåèéêëìíîïòóôõöùúûüçñýÿ]/g, function (c) { return LATIN_ACCENT_MAP[c] || c; })
      .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '')
      .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
      .replace(/[إأآٱ]/g, 'ا')
      .replace(/ة/g, 'ه')
      .replace(/[ىی]/g, 'ي')
      .replace(/ک/g, 'ك')
      .replace(/ؤ/g, 'و')
      .replace(/ئ/g, 'ي')
      .replace(/[\u0027\u2019\u2018\u0060\u00B4\u0022]/g, '')
      .replace(/&/g, ' & ')
      .replace(/[^a-z0-9\u0600-\u06FF&]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  
  function sanitizeColor(c, fallback) {
    var s = String(c || '').trim();
    if (/^#[0-9a-fA-F]{3,8}$/.test(s) || /^rgba?\([0-9,\s.%]+\)$/.test(s)) return s;
    return fallback;
  }

  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function isArabicStart(s) {
    if (!s) return false;
    var code = s.charCodeAt(0);
    return code >= 0x0621 && code <= 0x064A;
  }

  function matchesPhrase(padded, nkw) {
    if (padded.indexOf(' ' + nkw + ' ') !== -1) return 1000;
    if (nkw.length >= 4 && isArabicStart(nkw)) {
      for (var i = 0; i < ARABIC_CLITICS.length; i++) {
        if (padded.indexOf(' ' + ARABIC_CLITICS[i] + nkw + ' ') !== -1) return 800;
      }
      if (nkw.indexOf('ال') === 0 && nkw.length >= 5) {
        if (padded.indexOf(' ل' + nkw.slice(1) + ' ') !== -1) return 800;
      }
    }
    return -1;
  }

  function isExcluded(padded, m) {
    var ex = m.exclude_keywords;
    if (!ex || !ex.length) return false;
    for (var i = 0; i < ex.length; i++) {
      var nek = normalizeText(ex[i]);
      if (nek && padded.indexOf(' ' + nek + ' ') !== -1) return true;
    }
    return false;
  }

  /* cache: the same shop/note was matched against every merchant on each row */
  var hitCache = new Map(), hitDb = null;
  function findMerchant(query) {
    if (!db || !db.merchants || !db.merchants.length) return null;
    if (hitDb !== db) { hitDb = db; hitCache.clear(); }
    var key = String(query || '');
    if (!hitCache.has(key)) hitCache.set(key, findMerchantRaw(query));
    return hitCache.get(key);
  }
  function findMerchantRaw(query) {
    if (!db || !db.merchants || !db.merchants.length) return null;
    var nq = normalizeText(query);
    if (!nq) return null;
    var padded = ' ' + nq + ' ';
    var best = null;
    var bestScore = -1;
    var list = db.merchants;
    for (var i = 0; i < list.length; i++) {
      var m = list[i];
      if (isExcluded(padded, m)) continue;
      var kws = m.keywords || [];
      var cands = m.match_keywords_only ? kws : [m.name_ar, m.name_en].concat(kws);
      for (var j = 0; j < cands.length; j++) {
        var nkw = normalizeText(cands[j]);
        if (!nkw) continue;
        var score = -1;
        if (nq === nkw) {
          score = 2000 + nkw.length;
        } else {
          var bonus = matchesPhrase(padded, nkw);
          if (bonus > 0) score = bonus + nkw.length;
        }
        if (score > bestScore) {
          bestScore = score;
          best = m;
        }
      }
    }
    return best;
  }

  function resolveLogoUrl(m) {
    if (!m || !m.logo_path) return null;
    var mode = (typeof window !== 'undefined' && window.MASROOF_BRAND_LOGOS_MODE) || 'initials';
    var uploaded = (typeof window !== 'undefined' && window.MASROOF_UPLOADED_LOGOS) || [];
    var allowed = (mode === 'auto');
    if (!allowed && uploaded && uploaded.length) {
      for (var i = 0; i < uploaded.length; i++) {
        if (uploaded[i] === m.id) { allowed = true; break; }
      }
    }
    if (!allowed) return null;
    var url = './' + String(m.logo_path).replace(/^\.?\//, '');
    return failedLogos[url] ? null : url;
  }

  function isLatinLabel(label) {
    return /^[A-Za-z0-9&+.\-\s]+$/.test(label || '');
  }

  function getBadge(shopName, note, lang) {
    var m = findMerchant(shopName) || (note ? findMerchant(note) : null);
    if (!m) return null;
    var isEn = (lang === 'en');
    var label = isEn ? (m.initials_en || m.initials_ar) : (m.initials_ar || m.initials_en);
    return {
      matched: true,
      id: m.id,
      name: isEn ? m.name_en : m.name_ar,
      brand_color: m.brand_color || '#475569',
      text_color: m.text_color || '#FFFFFF',
      label: label || '?',
      dir: isLatinLabel(label) ? 'ltr' : 'rtl',
      logo_url: resolveLogoUrl(m)
    };
  }

  function renderInlinePdfBadge(shopName, note, lang) {
    var b = getBadge(shopName, note, lang);
    if (!b) return '';
    var isEn = (lang === 'en');
    var margin = isEn ? 'margin-right:6px;' : 'margin-left:6px;';
    var label = escapeHtml(b.label);
    var bg = sanitizeColor(b.brand_color, '#475569');
    var fg = sanitizeColor(b.text_color, '#FFFFFF');
    var dir = b.dir === 'ltr' ? 'ltr' : 'rtl';
    return '<span dir="' + dir + '" style="display:inline-block;vertical-align:middle;min-width:22px;height:18px;line-height:18px;padding:0 4px;border-radius:5px;background:' + bg + ';color:' + fg + ';font-size:8px;font-weight:bold;text-align:center;unicode-bidi:isolate;white-space:nowrap;' + margin + '">' + label + '</span>';
  }

  function createBadgeEl(shopName, note, lang, size) {
    if (typeof document === 'undefined') return null;
    var b = getBadge(shopName, note, lang);
    if (!b) return null;
    var sz = size === 'lg' ? 'brand-badge--lg' : 'brand-badge--sm';
    var sp = document.createElement('span');
    sp.className = 'brand-badge ' + sz + (b.logo_url ? ' has-logo' : '');
    sp.setAttribute('title', b.name);
    sp.setAttribute('aria-label', b.name);
    sp.setAttribute('dir', b.dir);
    if (b.logo_url) {
      sp.style.backgroundColor = 'transparent';
      var img = document.createElement('img');
      img.src = b.logo_url;
      img.alt = b.name;
      img.addEventListener('error', function () {
        markLogoFailed(b.logo_url);
        sp.className = 'brand-badge ' + sz;
        sp.textContent = b.label;
        sp.style.backgroundColor = b.brand_color;
        sp.style.color = b.text_color;
      });
      sp.appendChild(img);
    } else {
      sp.style.backgroundColor = b.brand_color;
      sp.style.color = b.text_color;
      sp.textContent = b.label;
    }
    return sp;
  }

  function notify() {
    var copy = listeners.slice();
    for (var i = 0; i < copy.length; i++) {
      try { copy[i](); } catch (e) {}
    }
    try {
      if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
        window.dispatchEvent(new CustomEvent('masroof-brands-ready'));
      }
    } catch (e) {}
  }

  function markLogoFailed(url) {
    if (!url || failedLogos[url]) return;
    failedLogos[url] = true;
    notify();
  }

  function setDb(data) {
    if (data && data.merchants && data.merchants.length) {
      db = data;
      notify();
    }
  }

  function ensureLoaded() {
    if (db || loading || typeof fetch !== 'function') return;
    loading = true;
    fetch(DB_URL)
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (data) { db = data; loading = false; notify(); })
      .catch(function () { loading = false; });
  }

  function subscribe(fn) {
    if (typeof fn !== 'function') return function () {};
    listeners.push(fn);
    ensureLoaded();
    return function () {
      var idx = listeners.indexOf(fn);
      if (idx >= 0) listeners.splice(idx, 1);
    };
  }

  var api = {
    getBadge: getBadge,
    findMerchant: findMerchant,
    normalizeText: normalizeText,
    renderInlinePdfBadge: renderInlinePdfBadge,
    createBadgeEl: createBadgeEl,
    markLogoFailed: markLogoFailed,
    setDb: setDb,
    isLoaded: function () { return !!db; },
    count: function () { return db && db.merchants ? db.merchants.length : 0; },
    subscribe: subscribe
  };


  var ID_ALIASES = {
    seoudi_market: 'seoudi',
    hyper_one: 'hyperone',
    el_ezaby: 'elezaby',
    elezaby: 'el_ezaby',
    mcdonalds_eg: 'mcdonalds',
    kfc_eg: 'kfc',
    burger_king_eg: 'burger_king',
    pizza_hut_eg: 'pizza_hut',
    starbucks_eg: 'starbucks',
    costa_eg: 'costa',
    uber_eg: 'uber',
    careem_eg: 'careem',
    vodafone_eg: 'vodafone',
    orange_eg: 'orange',
    fawry_eg: 'fawry',
    amazon_eg: 'amazon',
    noon_eg: 'noon',
    jumia_eg: 'jumia',
    zara_eg: 'zara',
    hm_eg: 'hm'
  };

  function resolveCanonicalId(id) {
    if (!id) return '';
    return ID_ALIASES[id] || id;
  }

  function safeRenderSlot(container, shopName, note, lang, size) {
    if (!container) return null;
    var badge = api.createBadgeEl(shopName, note, lang || 'ar', size || 'sm');
    container.textContent = '';
    if (badge) {
      container.appendChild(badge);
      container.classList.add('has-brand');
    } else {
      container.classList.remove('has-brand');
    }
    return badge;
  }

  api.resolveCanonicalId = resolveCanonicalId;
  api.safeRenderSlot = safeRenderSlot;
  api.version = '1.2.1-unified';
  if (typeof window !== 'undefined') {
    window.MasroofBrands = api;
    ensureLoaded();
  }
})();
