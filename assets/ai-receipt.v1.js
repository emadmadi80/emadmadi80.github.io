/* MASROOF — AI Receipt Scanner (single-receipt upgrade + multi-receipt batch review).
   - Sends a clean compressed JPEG (<= 1280px, quality 0.78) to the user's own Apps Script
     (action: "parseReceipt" -> Google Gemini Vision).
   - Used automatically by the standard "Add receipt image" button (with Tesseract fallback offline),
     AND provides a dedicated multi-receipt batch scanner ("Scan receipts (AI)") to upload & approve
     multiple receipts at once. */
(function () {
  'use strict';
  var CONSENT = 'masroof-ai-consent-v1';
  var ctx = { Q: true, cur: 'ج.م', cats: [], methods: [], url: '', secret: '', addExpenses: null, toast: function () {} };
  var closeCur = null;

  function T(a, e) { return ctx.Q !== false ? a : e; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function today() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function r2(n) { return Math.round((+n || 0) * 100) / 100; }
  function fmt(n) { return r2(n).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 }); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function western(s) {
    return String(s || '').replace(/[٠-٩]/g, function (c) { return String(c.charCodeAt(0) - 1632); }).replace(/[۰-۹]/g, function (c) { return String(c.charCodeAt(0) - 1776); }).replace(/٫/g, '.').replace(/٬/g, '');
  }
  function configured() { return !!(ctx.url && String(ctx.url).trim() && ctx.secret && String(ctx.secret).trim()); }
  function canUseAI() { return configured() && (typeof navigator === 'undefined' || navigator.onLine !== false); }

  /* ---------------- Image compression ---------------- */
  function readAsDataUrl(fileOrUrl) {
    return new Promise(function (resolve, reject) {
      if (typeof fileOrUrl === 'string') return resolve(fileOrUrl);
      if (!fileOrUrl) return reject(new Error('No image'));
      var fr = new FileReader();
      fr.onload = function () { resolve(String(fr.result || '')); };
      fr.onerror = function () { reject(new Error('Could not read file')); };
      fr.readAsDataURL(fileOrUrl);
    });
  }

  function loadImg(src) {
    return new Promise(function (resolve, reject) {
      var im = new Image();
      im.onload = function () { resolve(im); };
      im.onerror = function () { reject(new Error('Invalid image')); };
      im.src = src;
    });
  }

  function resizeDataUrl(dataUrl, maxDim, quality) {
    return loadImg(dataUrl).then(function (im) {
      var w = im.naturalWidth || im.width || 1, h = im.naturalHeight || im.height || 1;
      var scale = Math.min(1, maxDim / Math.max(w, h));
      var nw = Math.max(1, Math.round(w * scale)), nh = Math.max(1, Math.round(h * scale));
      var cv = document.createElement('canvas');
      cv.width = nw; cv.height = nh;
      var cx = cv.getContext('2d');
      cx.fillStyle = '#ffffff';
      cx.fillRect(0, 0, nw, nh);
      cx.drawImage(im, 0, 0, nw, nh);
      return cv.toDataURL('image/jpeg', quality);
    });
  }

  function prepareForAI(fileOrUrl) {
    return readAsDataUrl(fileOrUrl).then(function (raw) {
      return Promise.all([
        resizeDataUrl(raw, 1280, 0.78),
        resizeDataUrl(raw, 640, 0.35)
      ]).then(function (res) {
        var aiUrl = res[0], thumbUrl = res[1];
        var parts = aiUrl.split(',');
        var mime = (parts[0].match(/data:([^;]+);/) || [])[1] || 'image/jpeg';
        var b64 = parts[1] || '';
        return { base64: b64, mimeType: mime, thumbUrl: thumbUrl };
      });
    });
  }

  /* ---------------- API call ---------------- */
  function callAIReceipt(base64, mimeType) {
    return new Promise(function (resolve, reject) {
      if (typeof navigator !== 'undefined' && !navigator.onLine) return reject({ code: 'OFFLINE' });
      if (!configured()) return reject({ code: 'NO_CONFIG' });
      var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      var to = setTimeout(function () { if (ctl) ctl.abort(); }, 60000);
      fetch(ctx.url.trim(), {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        signal: ctl ? ctl.signal : undefined,
        body: JSON.stringify({
          action: 'parseReceipt',
          secret: ctx.secret.trim(),
          imageBase64: base64,
          mimeType: mimeType || 'image/jpeg',
          categories: (window.MasroofCategoriesDB && window.MasroofCategoriesDB.enrichCategoriesForAI ? window.MasroofCategoriesDB.enrichCategoriesForAI(ctx.cats) : ctx.cats),
          methods: ctx.methods,
          today: today(),
          lang: ctx.Q !== false ? 'ar' : 'en'
        })
      })
        .then(function (r) { return r.json(); })
        .then(function (j) {
          clearTimeout(to);
          if (j && j.ok) resolve(j.items || []);
          else reject({ code: (j && j.code) || 'AI_FAILED', message: j && j.error });
        })
        .catch(function (e) {
          clearTimeout(to);
          reject({ code: (typeof navigator !== 'undefined' && navigator.onLine) ? 'NETWORK' : 'OFFLINE', message: String(e && e.message || e) });
        });
    });
  }

  function resolveSubAndGroup(it) {
    var db = window.MasroofCategoriesDB;
    var cat = (it && it.category) || '';
    var sub = (it && it.subcategory) || '';
    if (sub && db && db.groups) db.groups.forEach(function (g) { (g.subcategories || []).forEach(function (c) { if (c.ar === sub || c.en === sub) sub = c.id; }); });
    if (db) {
      if (sub && db.getSubcategory && db.getSubcategory(sub)) {
        var grp = db.groups.filter(function (g) {
          return (g.subcategories || []).some(function (s) { return s.id === sub; });
        })[0];
        if (grp) cat = grp.code;
      } else if (db.smartClassifyItem) {
        var hit = db.smartClassifyItem({ shopName: it && it.shop, note: it && it.note, category: cat });
        if (hit) {
          if (hit.code) cat = hit.code;
          if (hit.sub) sub = hit.sub;
        }
      }
      if (false) {
        var g2 = db.getGroup(cat);
        if (g2 && g2.subcategories && g2.subcategories.length) sub = g2.subcategories[0].id;
      }
    }
    return { category: cat, subcategory: sub };
  }

  function buildSubcatSelect(currentSubId, currentCatCode, onChange) {
    var s = el('select');
    var db = window.MasroofCategoriesDB;
    if (db && Array.isArray(db.groups) && db.groups.length) {
      var matched = false;
      db.groups.forEach(function (g) {
        var og = el('optgroup');
        og.label = (g.icon ? g.icon + ' ' : '') + (ctx.Q !== false ? g.ar : g.en);
        (g.subcategories || []).forEach(function (sub) {
          var op = el('option', '', (sub.icon ? sub.icon + ' ' : '') + (ctx.Q !== false ? sub.ar : sub.en));
          op.value = g.code + '|' + sub.id;
          if (currentSubId && sub.id === currentSubId) { op.selected = true; matched = true; }
          og.appendChild(op);
        });
        s.appendChild(og);
      });
      if (!matched && currentCatCode) {
        for (var i = 0; i < s.options.length; i++) {
          if (s.options[i].value.indexOf(currentCatCode + '|') === 0) {
            s.options[i].selected = true;
            break;
          }
        }
      }
      s.addEventListener('change', function () {
        var parts = String(s.value || '').split('|');
        onChange(parts[0] || currentCatCode, parts[1] || '');
      });
      return s;
    }
    (ctx.cats || []).forEach(function (k) {
      var op = el('option', '', (ctx.Q !== false ? k.ar : k.en) || k.code);
      op.value = k.code + '|';
      if (k.code === currentCatCode) op.selected = true;
      s.appendChild(op);
    });
    s.addEventListener('change', function () {
      var parts = String(s.value || '').split('|');
      onChange(parts[0] || '', '');
    });
    return s;
  }

  /* Single-receipt helper used by the standard "Add receipt image" button */
  function parseSingleImage(fileOrUrl) {
    if (!canUseAI()) return Promise.resolve({ ok: false, code: configured() ? 'OFFLINE' : 'NO_CONFIG' });
    return prepareForAI(fileOrUrl).then(function (prep) {
      return callAIReceipt(prep.base64, prep.mimeType).then(function (items) {
        var it = items && items[0];
        if (!it) return { ok: false, code: 'EMPTY_RESULT' };
        var res = resolveSubAndGroup(it);
        it.category = res.category || it.category;
        it.subcategory = res.subcategory || '';
        if (it.subcategory && window.MasroofCategoriesDB && window.MasroofCategoriesDB.selectSubcategory) {
          window.MasroofCategoriesDB.selectSubcategory(it.category, it.subcategory);
        }
        return { ok: true, item: it, thumbUrl: prep.thumbUrl };
      });
    }).catch(function (err) {
      return { ok: false, code: (err && err.code) || 'AI_FAILED', error: err && err.message };
    });
  }

  /* ---------------- Multi-receipt batch UI ---------------- */
  function dialog() {
    if (closeCur) closeCur();
    var back = el('div', 'app-dialog-backdrop ai-backdrop'), dlg = el('section', 'app-dialog rec-dialog ai-dialog');
    dlg.setAttribute('role', 'dialog'); dlg.setAttribute('aria-modal', 'true'); dlg.setAttribute('dir', ctx.Q !== false ? 'rtl' : 'ltr');
    dlg.addEventListener('click', function (e) { e.stopPropagation(); });
    var head = el('div', 'rec-head'), mark = el('div', 'app-dialog-mark', '🧾'), copy = el('div', 'app-dialog-copy'), h2 = el('h2'), sub = el('p');
    copy.appendChild(h2); copy.appendChild(sub); head.appendChild(mark); head.appendChild(copy); dlg.appendChild(head);
    var box = el('div', 'ai-box'); dlg.appendChild(box); back.appendChild(dlg); document.body.appendChild(back);
    var api = {
      box: box,
      set: function (t, s) { h2.textContent = t; sub.textContent = s || ''; sub.style.display = s ? '' : 'none'; },
      close: function () { back.remove(); if (closeCur === api.close) closeCur = null; }
    };
    closeCur = api.close;
    return api;
  }
  function btn(text, cls, fn) { var b = el('button', cls || 'app-dialog-cancel', text); b.type = 'button'; b.addEventListener('click', fn); return b; }
  function row(children) { var r = el('div', 'app-dialog-actions ai-actions'); children.forEach(function (c) { r.appendChild(c); }); return r; }

  function stageConsent(d, next) {
    d.set(T('قراءة الفواتير بالذكاء الاصطناعي', 'AI Receipt Scanner'), T('ارفع فاتورة أو عدة فواتير معًا لاستخراج المتجر والتصنيف والإجمالي والتاريخ تلقائيًا.', 'Upload one or multiple receipts to extract shop, category, total and date automatically.'));
    d.box.textContent = '';
    d.box.appendChild(el('div', 'ai-note', T('تُرسَل صور الفواتير مضغوطة إلى خدمة Google Gemini عبر Apps Script الخاص بك لاستخراج البيانات. لا يُحفظ أي مصروف قبل مراجعتك واعتمادك.',
      'Compressed receipt images are sent to Google Gemini through your own Apps Script to extract details. Nothing is saved until you review and approve.')));
    d.box.appendChild(row([
      btn(T('إلغاء', 'Cancel'), 'app-dialog-cancel', d.close),
      btn(T('أوافق وأتابع', 'I agree, continue'), 'app-dialog-confirm', function () {
        try { localStorage.setItem(CONSENT, '1'); } catch (e) {}
        next();
      })
    ]));
  }

  function stagePick(d) {
    d.set(T('قراءة الفواتير بالذكاء الاصطناعي', 'AI Receipt Scanner'), T('اختر صورة فاتورة واحدة أو عدة صور معًا (حتى 10 فواتير في المرة).', 'Select one or multiple receipt images (up to 10 receipts at once).'));
    d.box.textContent = '';

    if (!configured()) {
      d.box.appendChild(el('div', 'ai-note', T('اربط Apps Script من تبويب «المزيد» (الرابط والمفتاح السري)، وتأكد من إضافة GEMINI_API_KEY في Script properties ونشر نسخة جديدة من Code.gs.',
        'Connect Apps Script in the More tab (URL and secret), add GEMINI_API_KEY under Script properties, and deploy a new version of Code.gs.')));
      d.box.appendChild(row([btn(T('إغلاق', 'Close'), 'app-dialog-confirm', d.close)]));
      return;
    }

    var files = [];
    var inputGallery = el('input');
    inputGallery.type = 'file';
    inputGallery.accept = '.jpg,.jpeg,.png,.heic,.webp,image/*';
    inputGallery.multiple = true;
    inputGallery.hidden = true;

    var inputCam = el('input');
    inputCam.type = 'file';
    inputCam.accept = 'image/*';
    inputCam.setAttribute('capture', 'environment');
    inputCam.hidden = true;

    var previews = el('div', 'ai-receipt-thumbs');
    var countNote = el('div', 'ai-status');

    function addFiles(fileList) {
      Array.prototype.forEach.call(fileList || [], function (f) {
        if (!f || !/^image\//i.test(f.type || 'image/jpeg')) return;
        if (files.length >= 10) return;
        files.push(f);
      });
      paintFiles();
    }

    function paintFiles() {
      previews.textContent = '';
      if (!files.length) {
        countNote.textContent = T('لم يتم اختيار أي فواتير بعد.', 'No receipts selected yet.');
        analyzeBtn.disabled = true;
        return;
      }
      countNote.textContent = T('تم اختيار ' + files.length + ' فاتورة جاهزة للقراءة.', files.length + ' receipt(s) ready to scan.');
      analyzeBtn.disabled = false;
      files.forEach(function (f, idx) {
        var card = el('div', 'ai-receipt-chip');
        var img = el('img', 'ai-receipt-thumb');
        img.alt = f.name || 'receipt';
        var url = URL.createObjectURL(f);
        img.src = url;
        img.onload = function () { try { URL.revokeObjectURL(url); } catch (e) {} };
        var rm = btn('✕', 'ai-rm', function () { files.splice(idx, 1); paintFiles(); });
        card.appendChild(img);
        card.appendChild(el('span', '', (f.name || ('#' + (idx + 1))).slice(0, 18)));
        card.appendChild(rm);
        previews.appendChild(card);
      });
    }

    inputGallery.addEventListener('change', function () { addFiles(inputGallery.files); inputGallery.value = ''; });
    inputCam.addEventListener('change', function () { addFiles(inputCam.files); inputCam.value = ''; });

    var pickBtns = el('div', 'ai-receipt-pick-row');
    pickBtns.appendChild(btn(T('🖼 اختيار صور من الجهاز', '🖼 Choose photos'), 'ai-mic', function () { inputGallery.click(); }));
    pickBtns.appendChild(btn(T('📷 تصوير فاتورة', '📷 Take photo'), 'outline-button', function () { inputCam.click(); }));

    var analyzeBtn = btn(T('تحليل الفواتير بالذكاء الاصطناعي', 'Scan receipts with AI'), 'app-dialog-confirm', function () {
      if (!files.length) return;
      runBatch(d, files.slice());
    });

    d.box.appendChild(inputGallery);
    d.box.appendChild(inputCam);
    d.box.appendChild(pickBtns);
    d.box.appendChild(countNote);
    d.box.appendChild(previews);
    d.box.appendChild(row([btn(T('إلغاء', 'Cancel'), 'app-dialog-cancel', d.close), analyzeBtn]));
    paintFiles();
  }

  function runBatch(d, files) {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      d.set(T('لا يوجد اتصال بالإنترنت', 'No internet connection'), '');
      d.box.textContent = '';
      d.box.appendChild(el('div', 'ai-note', T('قراءة الفواتير بالذكاء الاصطناعي تحتاج اتصالًا بالإنترنت. أعد الاتصال وحاول مجددًا.', 'AI receipt scanning requires an internet connection. Reconnect and try again.')));
      d.box.appendChild(row([btn(T('رجوع', 'Back'), 'app-dialog-cancel', function () { stagePick(d); }), btn(T('إعادة المحاولة', 'Retry'), 'app-dialog-confirm', function () { runBatch(d, files); })]));
      return;
    }

    d.set(T('جارٍ قراءة الفواتير…', 'Reading receipts…'), T('يتم ضغط الصور وتحليلها عبر Gemini.', 'Compressing and analyzing images with Gemini.'));
    d.box.textContent = '';
    var spin = el('div', 'ai-spin', '⏳');
    var prog = el('div', 'ai-sum', '0 / ' + files.length);
    d.box.appendChild(spin);
    d.box.appendChild(prog);

    var results = new Array(files.length);
    var done = 0, idx = 0, fatalErr = null;
    var fallbackCat = (ctx.cats || []).filter(function (c) { return c.code === 'MX'; })[0] || (ctx.cats || [])[0] || { code: '' };

    function worker() {
      if (idx >= files.length || fatalErr) return Promise.resolve();
      var myIdx = idx++;
      var f = files[myIdx];
      return prepareForAI(f).then(function (prep) {
        return callAIReceipt(prep.base64, prep.mimeType).then(function (items) {
          var it = items && items[0];
          if (it) {
            var res = resolveSubAndGroup(it);
            results[myIdx] = {
              amount: it.amount || 0,
              category: res.category || it.category || fallbackCat.code,
              subcategory: res.subcategory || '',
              payment: it.payment || '',
              shop: it.shop || '',
              date: it.date || today(),
              note: it.note || '',
              needsReview: !!it.needsReview,
              thumbUrl: prep.thumbUrl,
              fileName: f.name || ''
            };
          } else {
            results[myIdx] = {
              amount: 0, category: fallbackCat.code, payment: '', shop: '', date: today(), note: '',
              needsReview: true, thumbUrl: prep.thumbUrl, fileName: f.name || ''
            };
          }
        }).catch(function (err) {
          var code = err && err.code;
          if (code === 'NO_KEY' || code === 'BAD_KEY' || code === 'RATE_LIMIT') {
            fatalErr = err;
            return;
          }
          results[myIdx] = {
            amount: 0, category: fallbackCat.code, payment: '', shop: '', date: today(),
            note: T('تعذّرت قراءة هذه الصورة — أدخلها يدويًا', 'Could not read image — enter manually'),
            needsReview: true, thumbUrl: prep.thumbUrl, fileName: f.name || ''
          };
        });
      }).catch(function () {
        results[myIdx] = {
          amount: 0, category: fallbackCat.code, payment: '', shop: '', date: today(),
          note: T('تعذّر تجهيز الصورة', 'Could not process image'),
          needsReview: true, thumbUrl: '', fileName: f.name || ''
        };
      }).then(function () {
        done++;
        prog.textContent = done + ' / ' + files.length;
        return worker();
      });
    }

    var runners = [worker()];
    if (files.length > 1 && files.length <= 4) runners.push(worker());

    Promise.all(runners).then(function () {
      if (fatalErr) {
        var code = fatalErr.code;
        var msg = code === 'NO_KEY'
          ? T('أضف GEMINI_API_KEY في Project Settings ← Script properties داخل Apps Script ثم انشر نسخة جديدة.', 'Add GEMINI_API_KEY under Project Settings → Script properties in Apps Script, then deploy a new version.')
          : code === 'BAD_KEY'
          ? T('مفتاح Gemini مرفوض؛ راجع GEMINI_API_KEY في Apps Script.', 'Gemini API key was rejected; check GEMINI_API_KEY in Apps Script.')
          : T('بلغتَ حد الاستخدام مؤقتًا؛ انتظر دقيقة ثم أعد المحاولة.', 'Rate limit reached; wait a minute and retry.');
        d.set(T('تعذّر التحليل', 'Scan failed'), '');
        d.box.textContent = '';
        d.box.appendChild(el('div', 'ai-note', msg));
        d.box.appendChild(row([btn(T('رجوع', 'Back'), 'app-dialog-cancel', function () { stagePick(d); }), btn(T('إعادة المحاولة', 'Retry'), 'app-dialog-confirm', function () { runBatch(d, files); })]));
        return;
      }
      stageReview(d, results.filter(Boolean), files);
    });
  }

  function stageReview(d, items, origFiles) {
    var list = items.map(function (it, i) {
      var res = resolveSubAndGroup(it);
      return {
        id: i, on: true,
        amount: it.amount || 0,
        category: res.category || it.category,
        subcategory: res.subcategory || '',
        payment: it.payment || '',
        shop: it.shop || '',
        date: it.date || today(),
        note: it.note || '',
        needsReview: !!it.needsReview,
        thumbUrl: it.thumbUrl || ''
      };
    });

    d.set(T('راجع الفواتير المُستخرجة', 'Review extracted receipts'), T('عدّل أي بيان قبل الاعتماد؛ سيتم حفظ صورة الفاتورة مع كل مصروف.', 'Edit any field before approving; the receipt image will be attached to each expense.'));
    var sum = el('div', 'ai-sum'), wrap = el('div', 'ai-list');

    function recalc() {
      var on = list.filter(function (x) { return x.on; });
      sum.textContent = on.length + T(' فاتورة محددة · الإجمالي ', ' selected · total ') + fmt(on.reduce(function (a, x) { return a + (+x.amount || 0); }, 0)) + ' ' + ctx.cur;
      approveAll.textContent = T('اعتماد المحدد (' + on.length + ')', 'Approve selected (' + on.length + ')');
    }
    function sel(opts, val, onch) {
      var s = el('select');
      opts.forEach(function (o) { var op = el('option', '', o[1]); op.value = o[0]; if (String(o[0]) === String(val)) op.selected = true; s.appendChild(op); });
      s.addEventListener('change', function () { onch(s.value); });
      return s;
    }
    function inp(val, ph, mode, onch, type) {
      var i = el('input');
      i.type = type || 'text';
      if (mode) i.inputMode = mode;
      i.value = val; i.placeholder = ph || ''; i.autocomplete = 'off';
      i.addEventListener('input', function () { onch(i.value); });
      return i;
    }

    function render() {
      wrap.textContent = '';
      list.forEach(function (x) {
        var c = el('div', 'ai-item' + (x.needsReview ? ' review' : '') + (x.on ? '' : ' off'));
        var top = el('div', 'ai-item-top');
        var cb = el('input'); cb.type = 'checkbox'; cb.checked = x.on;
        cb.addEventListener('change', function () { x.on = cb.checked; c.classList.toggle('off', !x.on); recalc(); });
        top.appendChild(cb);

        if (x.thumbUrl) {
          var th = el('img', 'ai-receipt-thumb');
          th.src = x.thumbUrl;
          th.alt = 'receipt';
          top.appendChild(th);
        }

        var amt = inp(x.amount ? String(x.amount) : '', '0.00', 'decimal', function (v) {
          var n = parseFloat(western(v).replace(',', '.'));
          x.amount = isFinite(n) ? n : 0;
          if (x.amount > 0) c.classList.remove('bad');
          recalc();
        });
        amt.className = 'ai-amt';
        top.appendChild(amt);

        if (x.needsReview) top.appendChild(el('span', 'ai-flag', T('راجعني', 'Check me')));
        var pay = sel([['', T('بدون', 'None')]].concat((ctx.methods || []).map(function (m) { return [m.id, m.name]; })), x.payment, function (v) { x.payment = v; }); pay.className += ' ai-pay'; top.appendChild(pay);
        var one = btn(T('اعتماد', 'Approve'), 'ai-one', function () { approve([x]); });
        top.appendChild(one);
        var rm = btn('✕', 'ai-rm', function () {
          list = list.filter(function (y) { return y !== x; });
          if (!list.length) { stagePick(d); return; }
          render(); recalc();
        });
        rm.setAttribute('aria-label', T('حذف', 'Remove'));
        top.appendChild(rm);
        c.appendChild(top);

        function subSel_(x) {
          if (x.subcategory === undefined || x.subcategory === null) x.subcategory = window.MasroofSubFor ? window.MasroofSubFor({ category: x.category, shopName: x.shop, note: x.note }) : '';
          var g = window.MasroofCategoriesDB && window.MasroofCategoriesDB.getGroup(x.category);
          return sel([['', T('بدون فرعي', 'No subcategory')]].concat(((g && g.subcategories) || []).map(function (s) { return [s.id, (s.icon ? s.icon + ' ' : '') + (ctx.Q !== false ? s.ar : s.en)]; })), x.subcategory, function (v) { x.subcategory = v; });
        }
        var g1 = el('div', 'ai-grid');
        g1.appendChild(sel((ctx.cats || []).map(function (k) { var ic = (window.MasroofCategoriesDB && window.MasroofCategoriesDB.getIcon(k.code)) || ''; return [k.code, (ic ? ic + ' ' : '') + ((ctx.Q !== false ? k.ar : k.en) || k.code)]; }), x.category, function (v) { x.category = v; x.subcategory = undefined; render(); })); g1.appendChild(subSel_(x));
        c.appendChild(g1);
        var g2 = el('div', 'ai-grid');
        var shopWrap = el('div', 'ai-receipt-shop-wrap');
        var badgeEl = window.MasroofBrands && window.MasroofBrands.createBadgeEl ? window.MasroofBrands.createBadgeEl(x.shop, x.note, ctx.Q !== false ? 'ar' : 'en', 'sm') : null;
        if (badgeEl) shopWrap.appendChild(badgeEl);
        shopWrap.appendChild(inp(x.shop, T('اسم المتجر', 'Shop'), '', function (v) { x.shop = v; }));
        g2.appendChild(shopWrap);
        g2.appendChild(inp(x.date, '', '', function (v) { x.date = v; }, 'date'));
        c.appendChild(g2);

        var noteInp = inp(x.note, T('ملاحظة (اختياري)', 'Note (optional)'), '', function (v) { x.note = v; });
        c.appendChild(noteInp);

        wrap.appendChild(c);
      });
    }

    function approve(chosen) {
      var ok = chosen.filter(function (x) { return x.on && x.amount > 0; });
      var bad = chosen.filter(function (x) { return x.on && !(x.amount > 0); });
      if (bad.length) {
        ctx.toast(T('أدخل مبلغًا لكل فاتورة قبل الاعتماد', 'Enter an amount for each receipt before approving'));
        render();
        Array.prototype.forEach.call(wrap.children, function (node, i) {
          if (list[i] && !(list[i].amount > 0) && list[i].on) node.classList.add('bad');
        });
        if (!ok.length) return;
      }
      if (!ok.length || !ctx.addExpenses) return;
      ctx.addExpenses(ok.map(function (x) {
        var subObj = x.subcategory && window.MasroofCategoriesDB && window.MasroofCategoriesDB.getSubcategory ? window.MasroofCategoriesDB.getSubcategory(x.subcategory) : null;
        var subTag = subObj ? (subObj.icon + ' ' + (ctx.Q !== false ? subObj.ar : subObj.en)) : '';
        var finalNote = x.note || '';
        if (subTag && finalNote.indexOf(subObj.ar) === -1 && finalNote.indexOf(subObj.en) === -1) {
          finalNote = finalNote ? (subTag + ' · ' + finalNote) : subTag;
        }
        return {
          amount: x.amount,
          category: x.category,
          subcategory: x.subcategory || undefined,
          payment: x.payment,
          shop: x.shop,
          date: x.date,
          note: finalNote,
          source: 'image',
          receiptImage: x.thumbUrl || undefined,
          receiptImages: x.thumbUrl ? [x.thumbUrl] : undefined
        };
      }), function (saved) {
        if (!saved) return;
        list = list.filter(function (x) { return ok.indexOf(x) < 0; });
        if (!list.length) { d.close(); return; }
        render(); recalc();
      });
    }

    var approveAll = btn('', 'app-dialog-confirm', function () { approve(list.filter(function (x) { return x.on; })); });
    d.box.textContent = '';
    d.box.appendChild(sum);
    d.box.appendChild(wrap);
    d.box.appendChild(row([
      btn(T('إضافة المزيد', 'Add more'), 'app-dialog-cancel', function () { stagePick(d); }),
      btn(T('إلغاء', 'Cancel'), 'app-dialog-cancel', d.close),
      approveAll
    ]));
    render();
    recalc();
  }

  function open() {
    var d = dialog(), go = function () { stagePick(d); };
    var consented = false;
    try { consented = localStorage.getItem(CONSENT) === '1'; } catch (e) {}
    if (!consented) stageConsent(d, go); else go();
  }

  window.MasroofAIReceipt = {
    open: open,
    setCtx: function (c) { for (var k in c) ctx[k] = c[k]; },
    canUseAI: canUseAI,
    parseSingleImage: parseSingleImage
  };
})();

/* v103: compact receipt thumbnails + tap to enlarge */
(function () {
  var css = '.ai-dialog,.ai-dialog *{box-sizing:border-box!important}'
    + '.ai-dialog .ai-box,.ai-dialog .ai-item{grid-template-columns:minmax(0,1fr)!important;min-width:0!important}'
    + '.ai-dialog .ai-list{grid-template-columns:minmax(0,1fr)!important;overflow-x:hidden!important;max-height:52dvh!important}'
    + '.ai-dialog .ai-item>*,.ai-dialog .ai-item input,.ai-dialog .ai-item select{min-width:0!important;max-width:100%!important}'
    + '.ai-dialog .ai-item input:not([type=checkbox]),.ai-dialog .ai-item select{width:100%!important}'
    + '.ai-dialog img.ai-receipt-thumb{width:67px!important;height:86px!important;flex:0 0 67px!important;object-fit:cover!important;border-radius:10px!important;cursor:zoom-in}'
    + '.ai-dialog .ai-item-top input[type=checkbox]{flex:0 0 18px!important;width:18px!important}'
    + '.ai-dialog .ai-item-top button{flex:0 0 auto!important;width:auto!important;padding:8px!important}'
    + '.ai-receipt-zoom{position:fixed;inset:0;z-index:2147483647;background:rgba(0,0,0,.92);display:flex;align-items:center;justify-content:center;padding:16px;cursor:zoom-out}'
    + '.ai-receipt-zoom img{max-width:100%;max-height:100%;object-fit:contain}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.matches || !t.matches('.ai-dialog img.ai-receipt-thumb') || t.closest('.ai-receipt-chip')) return;
    var z = document.createElement('div'); z.className = 'ai-receipt-zoom';
    var im = document.createElement('img'); im.src = t.src; im.alt = 'receipt'; z.appendChild(im);
    z.addEventListener('click', function (ev) { ev.stopPropagation(); z.remove(); });
    document.body.appendChild(z);
  }, true);
})();

/* v106: receipt picker, two columns of five */
(function () {
  var st = document.createElement('style');
  st.textContent = '.ai-dialog .ai-receipt-thumbs{display:grid!important;grid-template-columns:1fr 1fr!important;grid-template-rows:repeat(5,auto);grid-auto-flow:column;gap:6px 10px!important}'
    + '.ai-dialog .ai-receipt-chip{display:flex!important;align-items:center;justify-content:center;gap:10px;margin:0!important;padding:0!important}'
    + '.ai-dialog .ai-receipt-chip span{display:none!important}'
    + '.ai-dialog .ai-receipt-chip img.ai-receipt-thumb{width:64px!important;flex:0 0 64px!important;height:82px!important;height:min(82px,calc((100dvh - 340px)/5))!important;cursor:default}'
    + '.ai-dialog .ai-receipt-chip button{flex:0 0 auto!important;width:36px!important;min-height:36px!important;padding:0!important}';
  st.textContent += '.ai-dialog .ai-receipt-pick-row{display:grid!important;grid-template-columns:1fr 1fr!important;gap:8px!important}' + 'html body .ai-backdrop .ai-dialog.rec-dialog .ai-receipt-pick-row button:is(.ai-mic,.outline-button):not(#_):not(#__){max-height:40px!important;width:100%!important;min-width:0!important;height:40px!important;min-height:40px!important;margin:0!important;padding:0 6px!important;font-size:12px!important;font-weight:700!important;line-height:1.2!important;border-radius:10px!important;white-space:nowrap}';
  document.head.appendChild(st);
})();
