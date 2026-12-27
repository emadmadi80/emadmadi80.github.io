/* Masroof Backup & Restore Subcategory Bridge v100 (no bundle edit required + toast count) */
(function () {
  'use strict';

  function getSubcatApi() {
    var g = typeof globalThis !== 'undefined' ? globalThis : window;
    return (g && g.Masrof && g.Masrof.SubCategory) || null;
  }

  function countSubcats(tree) {
    if (!tree || !Array.isArray(tree.expenses)) return 0;
    return tree.expenses.reduce(function (sum, grp) {
      return sum + (grp && Array.isArray(grp.subcategories) ? grp.subcategories.length : 0);
    }, 0);
  }

  function getOverrides() {
    try {
      var raw = localStorage.getItem('masroof-subcat-overrides-v1');
      var parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (e) {
      return {};
    }
  }

  function attachSubcategoriesToBackupObject(backupObj) {
    if (!backupObj || typeof backupObj !== 'object') return backupObj;
    var api = getSubcatApi();
    var bundle = (api && typeof api.BackupExport === 'function') ? api.BackupExport() : null;
    if (bundle) {
      backupObj.subcategoriesBackup = bundle;
      backupObj.subcatTree = bundle.tree || null;
    } else if (window.MasroofCategoriesDB && typeof window.MasroofCategoriesDB.getTree === 'function') {
      backupObj.subcatTree = window.MasroofCategoriesDB.getTree();
    }
    backupObj.subcatOverrides = getOverrides();
    return backupObj;
  }

  function restoreSubcategoriesFromBackupObject(backupObj) {
    if (!backupObj || typeof backupObj !== 'object') return { ok: false, count: 0 };
    var payload = backupObj.subcategoriesBackup || backupObj.masroofSubcategoriesBackup || backupObj.subcatBundle || null;
    var tree = backupObj.subcatTree || (payload && payload.tree) || null;
    var overrides = backupObj.subcatOverrides || (payload && payload.overrides) || null;
    var ok = false;

    if (tree && Array.isArray(tree.expenses)) {
      try {
        localStorage.setItem('masroof-categories-tree-v2', JSON.stringify(tree));
        localStorage.setItem('masroof-legacy-cats-migrated-v4', '1');
        if (window.MasroofCategoriesDB && typeof window.MasroofCategoriesDB.saveTree === 'function') {
          window.MasroofCategoriesDB.saveTree(tree);
        }
        ok = true;
      } catch (e) {}
    }
    if (overrides && typeof overrides === 'object') {
      try { localStorage.setItem('masroof-subcat-overrides-v1', JSON.stringify(overrides)); } catch (e) {}
    }

    var api = getSubcatApi();
    if (payload && api && typeof api.BackupImport === 'function') {
      try { api.BackupImport(payload, { reload: false }); ok = true; } catch (e) {}
    }

    var count = countSubcats(tree);
    if (ok) {
      try {
        window.__masroofLastRestoredSubcatsCount = count;
        document.dispatchEvent(new CustomEvent('masroof-categories-updated', { detail: { count: count } }));
      } catch (e) {}
    }
    return { ok: ok, count: count };
  }

  var OrigBlob = window.Blob;
  if (typeof OrigBlob === 'function' && !OrigBlob.__masroofWrapped) {
    function MasroofBlob(parts, options) {
      var nextParts = parts;
      try {
        var type = (options && options.type) || '';
        if (type.indexOf('application/json') !== -1 && Array.isArray(parts) && parts.length) {
          var joined = parts.map(function (p) { return typeof p === 'string' ? p : ''; }).join('');
          if (joined.indexOf('"app"') !== -1 && joined.indexOf('"expenses"') !== -1) {
            var parsed = JSON.parse(joined);
            if (parsed && parsed.app === 'masroof' && Array.isArray(parsed.expenses)) {
              attachSubcategoriesToBackupObject(parsed);
              nextParts = [JSON.stringify(parsed, null, 2)];
            }
          }
        }
      } catch (e) {}
      return new OrigBlob(nextParts, options);
    }
    MasroofBlob.prototype = OrigBlob.prototype;
    MasroofBlob.__masroofWrapped = true;
    window.Blob = MasroofBlob;
  }

  var origReadAsText = FileReader.prototype.readAsText;
  if (typeof origReadAsText === 'function' && !origReadAsText.__masroofWrapped) {
    FileReader.prototype.readAsText = function (blob, encoding) {
      var reader = this;
      reader.addEventListener('load', function () {
        try {
          if (typeof reader.result !== 'string') return;
          var txt = reader.result;
          if (txt.indexOf('"app"') === -1 || txt.indexOf('"expenses"') === -1) return;
          var parsed = JSON.parse(txt);
          if (parsed && parsed.app === 'masroof') {
            restoreSubcategoriesFromBackupObject(parsed);
          }
        } catch (e) {}
      }, { once: true });
      return origReadAsText.call(this, blob, encoding);
    };
    origReadAsText.__masroofWrapped = true;
  }

  window.MasroofBackupBridge = {
    version: 'v100-20261227',
    attach: attachSubcategoriesToBackupObject,
    restore: restoreSubcategoriesFromBackupObject,
    countSubcats: countSubcats
  };
})();
