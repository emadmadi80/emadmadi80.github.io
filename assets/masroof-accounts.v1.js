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
  window.MasroofAccounts = { current: cur, list: list, go: go, add: add };
  document.addEventListener('DOMContentLoaded', function () {
    paint();
    new MutationObserver(card).observe(document.body, { childList: true, subtree: true });
    card();
  });
})();
