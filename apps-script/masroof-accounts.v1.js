/* v119: up to 5 separate accounts. Loads before everything else.
   Account 1 keeps the original keys, so existing data is untouched. */
(function () {
  var P = Storage.prototype, get = P.getItem, set = P.setItem, rem = P.removeItem, L = window.localStorage;
  var list = null;
  try { list = JSON.parse(get.call(L, 'masroof-accounts')); } catch (e) {}
  if (!Array.isArray(list) || !list.length) list = [{ id: 1, name: 'الحساب الأساسي', desc: '', color: '#b08d57' }];
  var cur = +get.call(L, 'masroof-account') || 1;
  if (!list.some(function (a) { return a.id === cur; })) cur = 1;
  var SHARED = /^masroof-(account|categories|cats-|subcat|subcategor|category-|legacy-cats|payment-method-names|payment-methods|local-pin|pin-|webauthn|theme|color-scheme|language|voice-mode|ai-consent|drive-client-id)/;
  function real(k) { k = String(k); return cur > 1 && k.indexOf('masroof') === 0 && !SHARED.test(k) ? 'a' + cur + ':' + k : k; }
  if (cur > 1) {
    P.getItem = function (k) { return get.call(this, this === L ? real(k) : k); };
    P.setItem = function (k, v) { return set.call(this, this === L ? real(k) : k, v); };
    P.removeItem = function (k) { return rem.call(this, this === L ? real(k) : k); };
    var open = IDBFactory.prototype.open;
    IDBFactory.prototype.open = function (n, v) {
      if (String(n).indexOf('masroof') === 0) n = 'a' + cur + ':' + n;
      return v === undefined ? open.call(this, n) : open.call(this, n, v);
    };
  }
  function save() { set.call(L, 'masroof-accounts', JSON.stringify(list)); }
  /* categories are shared: drop the target's private IndexedDB copy so it reads the shared one */
  function go(id) {
    var done = false, finish = function () { if (done) return; done = true; set.call(L, 'masroof-account', String(id)); location.reload(); };
    var name = (id > 1 ? 'a' + id + ':' : '') + 'masroof-local-db';
    try {
      var op = cur > 1 ? open : IDBFactory.prototype.open, r = op.call(indexedDB, name);
      r.onupgradeneeded = function () { r.transaction.abort(); };
      r.onerror = finish;
      r.onsuccess = function () {
        var db = r.result;
        if (!db.objectStoreNames.contains('categories')) { db.close(); return finish(); }
        var t = db.transaction('categories', 'readwrite'); t.objectStore('categories').clear();
        t.oncomplete = t.onabort = function () { db.close(); finish(); };
      };
    } catch (e) { finish(); }
    setTimeout(finish, 1500);
  }
  function add(name) {
    if (list.length >= 5 || !name) return;
    var id = 1;
    while (list.some(function (a) { return a.id === id; })) id++;
    var colors = ['#b08d57', '#2563eb', '#16a34a', '#dc2626', '#7c3aed'];
    ['masroof-app-script-url', 'masroof-app-script-secret'].forEach(function (k) { var v = L.getItem(k); if (v !== null) set.call(L, 'a' + id + ':' + k, v); });
    set.call(L, 'a' + id + ':masroof-device-name-v1', name);
    list.push({ id: id, name: name, desc: '', color: colors[id - 1] });
    save(); go(id);
  }
  function el(t, text) { var e = document.createElement(t); if (text != null) e.textContent = text; return e; }
  function card() {
    var p = document.querySelector('.more-page-section');
    if (!p || p.querySelector('#mx-acc')) return;
    var me = list.filter(function (a) { return a.id === cur; })[0];
    var c = el('div'); c.id = 'mx-acc'; c.className = 'panel';
    function field(label, node) { var l = el('label', label); l.appendChild(node); c.appendChild(l); return node; }
    var s = field('الحساب الحالي', el('select'));
    list.forEach(function (a) { var o = el('option', a.name + (a.desc ? ' — ' + a.desc : '')); o.value = a.id; s.appendChild(o); });
    s.value = cur; s.onchange = function () { go(+s.value); };
    [['name', 'اسم الحساب'], ['desc', 'الوصف'], ['color', 'لون الشريط']].forEach(function (f) {
      var i = field(f[1], el('input')); if (f[0] === 'color') i.type = 'color'; i.value = me[f[0]];
      i.onchange = function () { if (f[0] !== 'name' || i.value.trim()) { me[f[0]] = i.value.trim(); save(); paint(); } };
    });
    if (list.length < 5) {
      var n = field('حساب جديد (' + list.length + '/5)', el('input')); n.placeholder = 'اسم الحساب الجديد';
      var b = el('button', '+ إنشاء الحساب'); b.type = 'button'; b.className = 'outline-button'; b.onclick = function () { add(n.value.trim()); }; c.appendChild(b);
    }
    var head = p.querySelector('.page-heading');
    p.insertBefore(c, head ? head.nextSibling : p.firstChild);
  }
  var style;
  function paint() {
    var me = list.filter(function (a) { return a.id === cur; })[0];
    if (!style) { style = el('style'); document.head.appendChild(style); }
    style.textContent = 'html body .mobile-nav:not(#_):not(#__){border-top:4px solid ' + me.color + '!important}'
      + '#mx-acc{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px;padding:12px;margin-bottom:10px}#mx-acc label{display:block;min-width:0;font-size:11px}'
      + 'html body #mx-acc :is(input,select,button):not(#_):not(#__){width:100%!important;min-width:0!important;height:40px!important;box-sizing:border-box}';
  }
  /* ---- v125: full backup of every account ---- */
  var nativeOpen = cur > 1 ? open : IDBFactory.prototype.open;
  var SECRET = /secret|pin|webauthn|device-id|sync-queue|snapshot|last-auto|upload-status|masroof-account/i;
  function dbName(id) { return (id > 1 ? 'a' + id + ':' : '') + 'masroof-local-db'; }
  function lsKeys(id) {
    var out = {};
    for (var i = 0; i < L.length; i++) {
      var raw = L.key(i), m = /^a(\d):(.*)$/.exec(raw), owner = m ? +m[1] : 1, k = m ? m[2] : raw;
      if (owner === id && k.indexOf('masroof') === 0 && !SHARED.test(k) && !SECRET.test(k)) out[k] = get.call(L, raw);
    }
    return out;
  }
  function ask(req) { return new Promise(function (ok, no) { req.onsuccess = function () { ok(req.result); }; req.onerror = function () { no(req.error); }; }); }
  function readDb(id) {
    return new Promise(function (ok) {
      var r = nativeOpen.call(indexedDB, dbName(id));
      r.onupgradeneeded = function () { r.transaction.abort(); };
      r.onerror = function () { ok(null); };
      r.onsuccess = function () {
        var db = r.result, names = [].slice.call(db.objectStoreNames);
        Promise.all(names.map(function (n) {
          var s = db.transaction(n).objectStore(n);
          return Promise.all([ask(s.getAll()), ask(s.getAllKeys())]).then(function (x) {
            return { name: n, keyPath: s.keyPath, auto: s.autoIncrement, values: x[0], keys: x[1] };
          });
        })).then(function (stores) { db.close(); ok({ version: db.version, stores: stores }); }, function () { db.close(); ok(null); });
      };
    });
  }
  /* other accounts cannot change while this one is open, so read them once at start */
  var others = [];
  Promise.all(list.filter(function (a) { return a.id !== cur; }).map(function (a) {
    return readDb(a.id).then(function (d) { return { id: a.id, ls: lsKeys(a.id), db: d }; });
  })).then(function (x) { others = x; }).catch(function () {});
  function noImages(k, v) { return /^receiptImages?$/.test(k) || (typeof v === 'string' && v.indexOf('data:image/') === 0) ? undefined : v; }
  window.MasroofBundleFields = function (images) {
    var extra = {};
    ['masroof-currency', 'masroof-family-files-v1'].forEach(function (k) { var v = L.getItem(k); if (v !== null) extra[k] = v; });
    var b = { active: cur, list: list, current: extra, accounts: others };
    return { accountsBundle: images === false ? JSON.parse(JSON.stringify(b, noImages)) : b };
  };
  function writeDb(id, data) {
    if (!data) return Promise.resolve();
    return new Promise(function (ok, no) {
      var probe = nativeOpen.call(indexedDB, dbName(id));
      probe.onerror = function () { no(probe.error); };
      probe.onsuccess = function () {
        var have = probe.result.version, missing = data.stores.some(function (s) { return !probe.result.objectStoreNames.contains(s.name); });
        probe.result.close();
        var r = nativeOpen.call(indexedDB, dbName(id), missing ? Math.max(have + 1, data.version) : Math.max(have, 1));
        r.onupgradeneeded = function () {
          data.stores.forEach(function (s) {
            if (r.result.objectStoreNames.contains(s.name)) return;
            var o = { autoIncrement: !!s.auto };
            if (s.keyPath !== null) o.keyPath = s.keyPath;
            r.result.createObjectStore(s.name, o);
          });
        };
        r.onerror = function () { no(r.error); };
        r.onsuccess = function () {
          var db = r.result;
          if (!data.stores.length) { db.close(); return ok(); }
          var t = db.transaction(data.stores.map(function (s) { return s.name; }), 'readwrite');
          data.stores.forEach(function (s) {
            var os = t.objectStore(s.name);
            os.clear();
            s.values.forEach(function (v, i) { if (os.keyPath === null) os.put(v, s.keys[i]); else os.put(v); });
          });
          t.oncomplete = function () { db.close(); ok(); };
          t.onabort = t.onerror = function () { db.close(); no(t.error); };
        };
      };
    });
  }
  function apply(file) {
    var b = file.accountsBundle, jobs = [];
    var meta = function (id) { return b.list.filter(function (a) { return a.id === id; })[0]; };
    var mine = meta(b.active);
    if (mine) list = list.map(function (a) { return a.id === cur ? { id: cur, name: mine.name, desc: mine.desc, color: mine.color } : a; });
    Object.keys(b.current || {}).forEach(function (k) { L.setItem(k, b.current[k]); });
    if (file.deviceName) L.setItem('masroof-device-name-v1', file.deviceName);
    (b.accounts || []).forEach(function (x) {
      var id = x.id === cur ? b.active : x.id, m = meta(x.id);
      if (!(id >= 1 && id <= 5) || id === cur || !m) return;
      list = list.filter(function (a) { return a.id !== id; }).concat([{ id: id, name: m.name, desc: m.desc, color: m.color }]);
      Object.keys(x.ls || {}).forEach(function (k) { if (k.indexOf('masroof') === 0 && !SECRET.test(k) && !SHARED.test(k)) set.call(L, (id > 1 ? 'a' + id + ':' : '') + k, x.ls[k]); });
      jobs.push(writeDb(id, x.db));
    });
    list.sort(function (a, c) { return a.id - c.id; });
    save();
    return Promise.all(jobs);
  }
  window.MasroofRestoreBundle = function (file) {
    var b = file && file.accountsBundle;
    if (!b || !Array.isArray(b.list)) return;
    var back = el('div'), card = el('section'), row = el('div');
    back.className = 'app-dialog-backdrop mx-restore'; card.className = 'app-dialog'; card.style.display = 'block'; row.className = 'app-dialog-actions';
    card.appendChild(el('h2', 'استعادة كل الحسابات؟'));
    card.appendChild(el('p', 'النسخة فيها: ' + b.list.map(function (a) { return a.name; }).join('، ') + '. بيانات الحسابات غير المفتوحة هتتستبدل ببيانات النسخة.'));
    var no = el('button', 'الحساب المفتوح فقط'), yes = el('button', 'استعادة الكل');
    no.type = yes.type = 'button'; no.className = 'app-dialog-cancel'; yes.className = 'app-dialog-confirm';
    no.onclick = function () { back.remove(); };
    yes.onclick = function () {
      yes.disabled = true;
      apply(file).then(function () { setTimeout(function () { location.reload(); }, 1500); },
        function () { card.querySelector('p').textContent = 'تعذرت استعادة بعض الحسابات. النسخة الأصلية سليمة، أعد المحاولة.'; yes.disabled = false; });
    };
    row.appendChild(no); row.appendChild(yes); card.appendChild(row); back.appendChild(card); document.body.appendChild(back);
  };
  window.MasroofAccounts = { current: cur, list: list, go: go, add: add };
  document.addEventListener('DOMContentLoaded', function () {
    paint();
    new MutationObserver(card).observe(document.body, { childList: true, subtree: true });
    card();
  });
})();
