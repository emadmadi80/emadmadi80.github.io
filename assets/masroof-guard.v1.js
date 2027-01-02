/* v107: exit guard, keep screen awake, move images out of text storage */
(function () {
  var st = document.createElement('style');
  st.textContent = 'html,body{overscroll-behavior:contain}';
  document.head.appendChild(st);

  /* ---- exit guard ---- */
  var depth = (history.state && history.state.mGuard) || 0, leaving = false, box = null; /* survive a reload */
  function arm() {
    if (leaving || box) return;
    while (depth < 4) { depth++; history.pushState({ mGuard: depth }, ''); }
  }
  ['pointerup', 'keydown'].forEach(function (n) { addEventListener(n, function () { setTimeout(arm, 0); }, true); });
  function ask() {
    if (box) return;
    box = document.createElement('div');
    box.className = 'masroof-exit';
    box.dir = 'rtl';
    box.style.cssText = 'position:fixed;inset:0;z-index:2147483600;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:24px';
    var card = document.createElement('div');
    card.style.cssText = 'background:#fff;color:#12273d;border-radius:18px;padding:20px;max-width:320px;width:100%;text-align:center';
    var p = document.createElement('p');
    p.textContent = 'تأكيد الخروج؟ أي إدخال لم يُعتمد ممكن يضيع.';
    card.appendChild(p);
    [['البقاء', '#12273d', '#fff', function () { box.remove(); box = null; arm(); }],
     ['خروج', '#fbecee', '#b3425a', function () {
       leaving = true; history.go(-(depth + 1)); window.close();
       setTimeout(function () { p.textContent = 'للخروج ارجع مرة أخرى.'; }, 400);
     }]].forEach(function (b) {
      var e = document.createElement('button');
      e.type = 'button'; e.textContent = b[0];
      e.style.cssText = 'width:100%;height:42px;margin-top:8px;border:0;border-radius:12px;font:inherit;font-weight:700;background:' + b[1] + ';color:' + b[2];
      e.addEventListener('click', function (ev) { ev.stopPropagation(); b[3](); });
      card.appendChild(e);
    });
    box.appendChild(card);
    document.body.appendChild(box);
  }
  /* back while entering data: warn before anything is discarded */
  function keep(form) {
    if (box) return;
    ask();
    var card = box.firstChild, btns = card.querySelectorAll('button');
    card.querySelector('p').textContent = 'تنبيه: الرجوع هيلغي الإدخال الحالي وأي بيانات لم تُحفظ.';
    var stay = btns[0], drop = btns[1].cloneNode(false);
    stay.textContent = 'متابعة الإدخال';
    drop.textContent = 'إلغاء الإدخال';
    drop.onclick = function (e) {
      e.stopPropagation(); box.remove(); box = null;
      var c = form.querySelector('.app-dialog-cancel,.masroof-quick-modal-close,.masroof-quick-modal-backdrop button,.cancel-button,.voice-cancel,.masroof-plan-modal-close') || document.querySelector('.masroof-quick-modal-close');
      if (c) c.click();
      else if (form.hasAttribute('data-mx-dirty')) { form.removeAttribute('data-mx-dirty'); var home = document.querySelector('.mobile-nav button'); if (home) home.click(); }
      arm();
    };
    card.replaceChild(drop, btns[1]);
  }
  addEventListener('popstate', function (e) {
    var now = (e.state && e.state.mGuard) || 0;
    if (now < depth) {
      depth = now;
      if (leaving) return;
      /* back: top of the tab, then overview, then the exit question */
      var nav = document.querySelectorAll('.mobile-nav button'), first = nav[0];
      /* a viewer or details screen: back just closes it */
      var over = document.querySelector('.masroof-storage-screen,.ai-receipt-zoom,.receipt-lightbox,.report-details-backdrop,.masroof-subcat-modal-backdrop');
      if (over) {
        var x = over.matches('.report-details-backdrop,.masroof-subcat-modal-backdrop') ? (document.querySelector('.masroof-subcat-red-close') || over.querySelector('button') || over) : over.matches('.receipt-lightbox') ? over.querySelector('button') : over.matches('.ai-receipt-zoom') ? over : over.querySelector('button');
        if (x) x.click();
        return;
      }
      var form = [].filter.call(document.querySelectorAll('.app-dialog-backdrop,.add-panel.is-quick-modal-open,.image-editor-backdrop,.masroof-plan-modal-backdrop,[data-mx-dirty]'), function (e) { return e.offsetHeight > 0; })[0];
      if (form) { keep(form); return; }
      var open = document.querySelector('.app-dialog-backdrop,.masroof-storage-screen');
      var subBack = document.querySelector('.wl-top button, .budgets-page-section > .wl-back');
      if (!open && subBack) { subBack.click(); window.scrollTo(0, 0); return; }
      if (!open && window.scrollY > 60) { window.scrollTo(0, 0); return; }
      if (!open && first && !/active|selected/.test(first.className) && first.getAttribute('aria-current') === null) { first.click(); window.scrollTo(0, 0); return; }
      if (open) ask(); else exitHint();
    }
  });
  /* last step: no dialog. Drop the remaining guards so the next back leaves the app */
  function exitHint() {
    leaving = true;
    if (depth) { var n = depth; depth = 0; history.go(-n); }
    var t = document.createElement('div');
    t.className = 'masroof-exit-hint';
    t.textContent = 'ارجع مرة تانية للخروج';
    t.style.cssText = 'position:fixed;left:16px;right:16px;bottom:100px;z-index:2147483600;background:#12273d;color:#fff;border-radius:14px;padding:14px;text-align:center;font-weight:700';
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); leaving = false; }, 3000);
  }
  addEventListener('beforeunload', function (e) {
    if (!leaving && document.querySelector('.app-dialog-backdrop')) { e.preventDefault(); e.returnValue = ''; }
  });

  /* ---- screen wake lock ---- */
  var lock = null, pending = false, last = Date.now();
  /* keep awake while any network upload/download is running */
  var busy = 0, nativeFetch = window.fetch;
  window.fetch = function () {
    busy++; sync();
    var done = function () { busy--; };
    var req = nativeFetch.apply(this, arguments);
    req.then(done, done);
    return req;
  };
  function wanted() {
    return busy > 0 || Date.now() - last < 90000 || !!document.querySelector('.app-dialog-backdrop,.voice-listening-strip');
  }
  function sync() {
    if (!navigator.wakeLock || document.visibilityState !== 'visible' || pending) return;
    if (wanted() && !lock) {
      pending = true;
      navigator.wakeLock.request('screen').then(function (l) {
        lock = l; pending = false;
        l.addEventListener('release', function () { lock = null; });
      }).catch(function () { pending = false; });
    } else if (!wanted() && lock) lock.release();
  }
  addEventListener('pointerdown', function () { last = Date.now(); sync(); }, true);
  document.addEventListener('visibilitychange', sync);
  setInterval(sync, 5000);

  /* ---- images: localStorage -> IndexedDB (delete only after commit) ---- */
  var QUEUE = 'masroof-sync-queue-v1', FALL = 'masroof-migration-snapshot-v1-fallback', REF = 'idbimg:';
  function open() {
    return new Promise(function (ok, no) {
      var r = indexedDB.open('masroof-slim', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('kv'); };
      r.onsuccess = function () { ok(r.result); };
      r.onerror = function () { no(r.error); };
    });
  }
  function put(entries) {
    return open().then(function (db) {
      return new Promise(function (ok, no) {
        var t = db.transaction('kv', 'readwrite');
        entries.forEach(function (x) { t.objectStore('kv').put(x[1], x[0]); });
        t.oncomplete = function () { db.close(); ok(); };
        t.onabort = t.onerror = function () { db.close(); no(t.error); };
      });
    });
  }
  function get(key) {
    return open().then(function (db) {
      return new Promise(function (ok, no) {
        var r = db.transaction('kv').objectStore('kv').get(key);
        r.onsuccess = function () { db.close(); r.result ? ok(r.result) : no(new Error('queued image missing')); };
        r.onerror = function () { db.close(); no(r.error); };
      });
    });
  }
  function key(s) {
    var h = 5381;
    for (var i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
    return REF + h + '-' + s.length;
  }
  function slim() {
    var raw = localStorage.getItem(QUEUE), jobs = Promise.resolve();
    if (raw && raw.indexOf('data:image/') > -1) {
      var imgs = [];
      var small = JSON.stringify(JSON.parse(raw, function (k, v) {
        if (typeof v === 'string' && v.indexOf('data:image/') === 0) { var id = key(v); imgs.push([id, v]); return id; }
        return v;
      }));
      jobs = put(imgs).then(function () { if (localStorage.getItem(QUEUE) === raw) localStorage.setItem(QUEUE, small); });
    }
    var fall = localStorage.getItem(FALL);
    if (fall) jobs = jobs.then(function () { return put([['fallback-snapshot', fall]]); }).then(function () { localStorage.removeItem(FALL); });
    return jobs.catch(function () {});
  }
  function hydrate(value) {
    if (typeof value === 'string') return value.indexOf(REF) === 0 ? get(value) : Promise.resolve(value);
    if (!value || typeof value !== 'object') return Promise.resolve(value);
    var out = Array.isArray(value) ? [] : {};
    return Promise.all(Object.keys(value).map(function (k) {
      return hydrate(value[k]).then(function (v) { out[k] = v; });
    })).then(function () { return out; });
  }
  window.MasroofSlim = { slim: slim, hydrate: hydrate, queued: function () { setTimeout(slim, 0); } };
  setTimeout(slim, 3000);
  document.addEventListener('visibilitychange', slim);
})();

/* v110 crop controls layout */
(function(){var s=document.createElement("style");s.textContent="html body .image-editor .image-tools{display:grid!important;grid-template-columns:minmax(0,1fr) 92px 82px!important;gap:8px!important;align-items:center!important}html body .image-editor .image-tools label{display:flex!important;flex-direction:column!important;justify-content:center!important;align-items:stretch!important;gap:2px!important;height:48px!important;margin:0!important;padding:6px 0 0!important;min-width:0!important}html body .image-editor .image-tools label input{order:1;width:100%!important;height:22px!important;margin:0!important;min-width:0!important}html body .image-editor .image-tools label span{order:2;white-space:nowrap!important;text-align:center!important;font-size:12px!important;line-height:16px!important;width:auto!important}html body .image-editor .image-tools button:not(#_):not(#__){max-height:48px!important;display:flex!important;align-items:center!important;justify-content:center!important;gap:4px!important;height:48px!important;min-height:48px!important;width:100%!important;margin:0!important;padding:0 4px!important;white-space:nowrap!important;font-size:12px!important}";document.head.appendChild(s);})();

/* v111 ui: approved layout changes */
(function(){var s=document.createElement("style");s.textContent="/* toast at top, never over buttons */\nhtml body .toast:not(#_):not(#__):not(#___){top:calc(env(safe-area-inset-top,0px) + 8px)!important;bottom:auto!important}\n/* date 4 : shop 3.5 : note 2.5 */\nhtml body .input-row:has(.date-input):not(#_):not(#__):not(#___){display:grid!important;grid-template-columns:minmax(0,4fr) minmax(0,3.5fr) minmax(0,2.5fr)!important;gap:6px!important}\nhtml body .input-row:has(.date-input)>*:not(#_):not(#__):not(#___),html body .input-row:has(.date-input) input:not(#_):not(#__):not(#___){min-width:0!important;width:100%!important;height:44px!important;box-sizing:border-box!important;font-size:11.5px!important;padding-inline:5px!important}\nhtml body .input-row:has(.date-input) .date-input input::-webkit-calendar-picker-indicator{margin:0;padding:0}\nhtml body .input-row:has(.date-input) input::placeholder{font-size:10px}\n/* voice and receipt buttons: same height, larger text */\nhtml body .capture-row:not(#_):not(#__):not(#___){display:grid!important;grid-template-columns:1fr 1fr!important;gap:8px!important;align-items:stretch!important}\nhtml body .capture-row .capture-button:not(#_):not(#__):not(#___){height:58px!important;min-height:58px!important;max-height:58px!important;width:100%!important;min-width:0!important;margin:0!important;padding:4px 6px!important;gap:5px!important}\nhtml body .capture-row .capture-button :is(strong,b,span):not(#_):not(#__):not(#___){font-size:12px!important;white-space:nowrap!important;line-height:1.4!important}\nhtml body .capture-row .capture-button small:not(#_):not(#__):not(#___){font-size:9px!important;white-space:nowrap!important;line-height:1.3!important}\n/* category edit/delete icons */\nhtml body .cats-v4-subacts:not(#_):not(#__):not(#___){gap:10px!important}\nhtml body .cats-v4-subacts button:not(#_):not(#__):not(#___){width:38px!important;height:38px!important;min-height:38px!important;max-height:38px!important}\nhtml body button.cats-v4-reclass:not(#_):not(#__):not(#___){display:none!important}\nhtml body .capture-row .capture-button>*:not(#_):not(#__):not(#___){min-width:0!important}\nhtml body .capture-row .capture-button :is(strong,b,span):not(#_):not(#__):not(#___){font-size:11.5px!important}\nhtml body .capture-row .capture-button small:not(#_):not(#__):not(#___){font-size:8px!important;display:block!important}\n";document.head.appendChild(s);
function note(){var i=document.querySelectorAll('.input-row input[placeholder^="مثال"]');for(var n=0;n<i.length;n++)if(i[n].closest('.input-row').querySelector('.date-input'))i[n].placeholder='ملاحظة';}
new MutationObserver(note).observe(document.documentElement,{childList:true,subtree:true});})();

/* v112: keep the field that withdraw/adjust hides */
(function(){var s=document.createElement("style");s.textContent='html body [class*=backdrop] [style*="display: none"]:not(#_):not(#__):not(#___){display:none!important}';document.head.appendChild(s);})();

/* v120: inline forms count as data entry once something is typed */
document.addEventListener('input', function (e) {
  var f = e.target.closest && e.target.closest('.planning-goal-form,.security-pin-form,.payment-settings-panel');
  if (f) f.setAttribute('data-mx-dirty', '1');
}, true);
document.addEventListener('click', function (e) {
  var f = e.target.closest && e.target.closest('[data-mx-dirty] button');
  if (f) f.closest('[data-mx-dirty]').removeAttribute('data-mx-dirty');
}, true);
