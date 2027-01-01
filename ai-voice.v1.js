/* MASROOF — Continuous voice entry (extra input method; the normal voice modes are untouched).
   Flow: speak several expenses in a row -> transcript -> AI (via the user's own Apps Script) or a local parser
   -> review list (edit / remove / approve one by one or all) -> expenses are saved by the app.
   Only TEXT is sent to the AI service. If there is no connection the user chooses: retry, or continue locally. */
(function () {
  'use strict';
  var CONSENT = 'masroof-ai-consent-v1';
  var ctx = { Q: true, cur: 'ج.م', cats: [], methods: [], url: '', secret: '', addExpenses: null, toast: function () {} };
  var closeCur = null;

  /* ---------------- helpers ---------------- */
  function T(a, e) { return ctx.Q !== false ? a : e; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function today() { return ymd(new Date()); }
  function daysAgo(n) { var d = new Date(); d.setDate(d.getDate() - n); return ymd(d); }
  function r2(n) { return Math.round((+n || 0) * 100) / 100; }
  function fmt(n) { return r2(n).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 }); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function isIOS() { var ua = navigator.userAgent || ''; return /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }
  function western(s) {
    return String(s || '').replace(/[٠-٩]/g, function (c) { return String(c.charCodeAt(0) - 1632); }).replace(/[۰-۹]/g, function (c) { return String(c.charCodeAt(0) - 1776); }).replace(/٫/g, '.').replace(/٬/g, '');
  }
  function norm(s) {
    return western(s).toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, ' ').trim();
  }

  /* ---------------- local parser (offline fallback) ---------------- */
  var UNITS = { صفر: 0, واحد: 1, واحده: 1, اتنين: 2, اثنين: 2, اثنان: 2, تلاته: 3, ثلاثه: 3, اربعه: 4, خمسه: 5, سته: 6, سبعه: 7, تمانيه: 8, ثمانيه: 8, تمنيه: 8, تسعه: 9, عشره: 10, عشر: 10,
    حداشر: 11, احداشر: 11, اتناشر: 12, اثناعشر: 12, تلتاشر: 13, ثلاثهعشر: 13, اربعتاشر: 14, خمستاشر: 15, ستاشر: 16, سبعتاشر: 17, تمنتاشر: 18, تسعتاشر: 19 };
  var TENS = { عشرين: 20, عشرون: 20, تلاتين: 30, ثلاثين: 30, اربعين: 40, خمسين: 50, ستين: 60, سبعين: 70, تمانين: 80, ثمانين: 80, تسعين: 90 };
  var HUND = { ميه: 100, مايه: 100, مئه: 100, مائه: 100, ميتين: 200, مئتين: 200, مائتين: 200, تلتميه: 300, ثلاثميه: 300, ثلاثمائه: 300, تلاتميه: 300, ربعميه: 400, اربعميه: 400, خمسميه: 500, خمسمائه: 500, ستميه: 600, ستمائه: 600, سبعميه: 700, سبعمائه: 700, تمنميه: 800, ثمانميه: 800, ثمانمائه: 800, تسعميه: 900, تسعمائه: 900 };
  function wordNum(tok) {
    var t = tok.replace(/^و(?=.{3,})/, '');
    if (UNITS[t] != null) return { v: UNITS[t], k: 'u' };
    if (TENS[t] != null) return { v: TENS[t], k: 't' };
    if (HUND[t] != null) return { v: HUND[t], k: 'h' };
    if (t === 'الف') return { v: 1000, k: 'k1' };
    if (t === 'الفين') return { v: 2000, k: 'k2' };
    if (t === 'الاف' || t === 'تلاف' || t === 'الأف') return { v: 1000, k: 'kp' };
    if (t === 'مليون') return { v: 1000000, k: 'm' };
    return null;
  }
  function findNumber(text) {                      /* digits first, then spelled-out Arabic numbers */
    var m = western(text).match(/\d+(?:[.,]\d+)?/);
    if (m) return { value: parseFloat(m[0].replace(',', '.')), text: m[0] };
    var toks = norm(text).split(' '), best = null;
    for (var i = 0; i < toks.length; i++) {
      var cur = 0, total = 0, any = false, used = [], j = i;
      for (; j < toks.length; j++) {
        var t = toks[j], w = wordNum(t);
        if (!w) { if (any && (t === 'و' || /^و/.test(t) && wordNum(t))) { continue; } break; }
        any = true; used.push(toks[j]);
        if (w.k === 'k1') { total += (cur || 1) * 1000; cur = 0; }
        else if (w.k === 'k2') { total += 2000; cur = 0; }
        else if (w.k === 'kp') { total += (cur || 1) * 1000; cur = 0; }
        else if (w.k === 'm') { total += (cur || 1) * 1000000; cur = 0; }
        else cur += w.v;
      }
      if (any) { best = { value: total + cur, text: used.join(' ') }; break; }
    }
    return best && best.value > 0 ? best : null;
  }
  var PAY_WORDS = { cash: ['كاش', 'نقد', 'نقدا', 'نقدي', 'cash'], card: ['فيزا', 'بطاقه', 'كارت', 'ماستر', 'visa', 'card', 'master'], wallet: ['محفظه', 'فودافون', 'wallet'] };
  function payWordsRe() { var all = []; for (var k in PAY_WORDS) all = all.concat(PAY_WORDS[k]); return all; }
  function detectPayment(seg, methods) {
    var n = ' ' + norm(seg) + ' ', best = '', bestLen = 0;
    (methods || []).forEach(function (m) {
      var name = norm(m.name); if (name && n.indexOf(' ' + name + ' ') >= 0 && name.length > bestLen) { best = m.id; bestLen = name.length; }
      var words = PAY_WORDS[m.id] || []; words.forEach(function (w) { if (n.indexOf(' ' + w + ' ') >= 0 && w.length > bestLen) { best = m.id; bestLen = w.length; } });
    });
    return best;
  }
  var SYN = [[['قهوه', 'كوفي', 'نسكافيه', 'coffee', 'latte'], ['كافيه', 'cafe', 'coffee']], [['اكل', 'غدا', 'عشا', 'فطار', 'وجبه', 'lunch', 'dinner', 'breakfast'], ['مطعم', 'restaurant', 'طعام']],
    [['جاز', 'وقود', 'fuel', 'petrol', 'gas'], ['بنزين', 'gas', 'fuel']], [['اوبر', 'تاكسي', 'مترو', 'ميكروباص', 'uber', 'taxi', 'metro', 'bus'], ['مواصلات', 'transport']],
    [['خضار', 'فاكهه', 'سوبرماركت', 'supermarket', 'vegetables', 'fruit'], ['بقاله', 'grocery', 'ماركت']], [['دوا', 'علاج', 'pharmacy', 'medicine'], ['صيدليه', 'pharmacy']],
    [['نور', 'كهربا', 'electricity'], ['كهرباء', 'electric']], [['انترنت', 'نت', 'رصيد', 'موبايل', 'internet', 'mobile'], ['اتصالات', 'telecom', 'phone']]];
  function detectCategory(seg, cats) {
    if (window.MasroofCategoriesDB && window.MasroofCategoriesDB.classifyText) {
      var dbHit = window.MasroofCategoriesDB.classifyText(seg, cats);
      if (dbHit && dbHit.code) {
        var found = (cats || []).filter(function (c) { return c.code === dbHit.code; })[0];
        if (found) return found;
      }
    }
    var n = ' ' + norm(seg) + ' ', best = null, score = 0, toks = norm(seg).split(' ').map(function (t) { return t.replace(/^ال/, ''); });
    (cats || []).forEach(function (c) {
      var s = 0;
      [c.ar, c.en].forEach(function (name) {
        var nm = norm(name); if (!nm) return;
        if (n.indexOf(' ' + nm + ' ') >= 0) s = Math.max(s, 10 + nm.length);
        nm.split(' ').forEach(function (w) { w = w.replace(/^ال/, ''); if (w.length >= 3 && w !== 'و' && toks.indexOf(w) >= 0) s = Math.max(s, 3 + w.length); });
      });
      if (c.code && new RegExp('(^|\\s)' + c.code.toLowerCase() + '(\\s|$)').test(norm(seg))) s = Math.max(s, 8);
      if (s > score) { score = s; best = c; }
    });
    if (!best) {
      var toks2 = norm(seg).split(' ');
      SYN.forEach(function (g) {
        if (best) return;
        if (g[0].some(function (w) { return toks2.indexOf(w) >= 0; })) {
          (cats || []).forEach(function (c) { if (!best && g[1].some(function (k) { return norm(c.ar).indexOf(k) >= 0 || norm(c.en).indexOf(k) >= 0; })) best = c; });
        }
      });
    }
    return best;
  }
  function splitSegments(text) {
    var t = western(text).replace(/\s+/g, ' ').trim();
    var parts = t.split(/[\n.؛;،,!؟?]+|\s+(?:ثم|وبعدين|وبعد كده|وبعد ذلك|وبعدها|بعدها|وكمان|then|and then|also)\s+/i).map(function (x) { return x.trim(); }).filter(Boolean);
    var out = [], payRe = new RegExp('(?:^|\\s)(' + payWordsRe().join('|') + ')(?=\\s)', 'ig');
    parts.forEach(function (p) {
      var cut = [], m, rest;
      payRe.lastIndex = 0;
      while ((m = payRe.exec(p))) { var end = m.index + m[0].length; rest = p.slice(end); if (rest.trim() && findNumber(rest)) cut.push(end); }
      var last = 0; cut.forEach(function (c) { out.push(p.slice(last, c).trim()); last = c; }); out.push(p.slice(last).trim());
    });
    return out.filter(function (x) { return x && (findNumber(x) || detectCategory(x, ctx.cats)); });
  }
  function localParse(text, cats, methods) {
    cats = cats || ctx.cats; methods = methods || ctx.methods; var items = [];
    var fallback = (cats || []).filter(function (c) { return c.code === 'MX'; })[0] || (cats || [])[0] || { code: '' };
    splitSegments(text).forEach(function (seg) {
      var num = findNumber(seg), cat = detectCategory(seg, cats), pay = detectPayment(seg, methods), date = today(), n = norm(seg);
      if (/(^| )اول امبارح|قبل امبارح|day before yesterday/.test(n)) date = daysAgo(2); else if (/(^| )(امبارح|امس|yesterday)( |$)/.test(n)) date = daysAgo(1);
      var shop = ''; var sm = n.match(/(?:^| )(?:من|في|عند|at|from)\s+([^\d]+?)(?=\s+(?:ب|بـ)?\s*\d|\s+(?:كاش|فيزا|بطاقه|محفظه|نقد|cash|visa|card|wallet|for|by|with)|$)/);
      if (sm) { shop = sm[1].split(' ').slice(0, 3).join(' '); if (cat && (norm(cat.ar) === shop || norm(cat.en) === shop)) shop = ''; }
      items.push({ amount: num ? r2(num.value) : 0, category: cat ? cat.code : fallback.code, payment: pay, shop: shop, date: date, note: '', needsReview: !num || !cat });
    });
    return items;
  }

  /* ---------------- AI call ---------------- */
  function callAI(text) {
    return new Promise(function (resolve, reject) {
      if (!navigator.onLine) return reject({ code: 'OFFLINE' });
      var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null, to = setTimeout(function () { if (ctl) ctl.abort(); }, 45000);
      fetch(ctx.url.trim(), { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, signal: ctl ? ctl.signal : undefined,
        body: JSON.stringify({ action: 'parseExpenses', secret: ctx.secret.trim(), text: text, categories: (window.MasroofCategoriesDB && window.MasroofCategoriesDB.enrichCategoriesForAI ? window.MasroofCategoriesDB.enrichCategoriesForAI(ctx.cats) : ctx.cats), methods: ctx.methods, today: today(), lang: ctx.Q !== false ? 'ar' : 'en' }) })
        .then(function (r) { return r.json(); }).then(function (j) { clearTimeout(to); if (j && j.ok) resolve(j.items || []); else reject({ code: (j && j.code) || 'AI_FAILED', message: j && j.error }); })
        .catch(function (e) { clearTimeout(to); reject({ code: navigator.onLine ? 'NETWORK' : 'OFFLINE', message: String(e && e.message || e) }); });
    });
  }

  /* ---------------- UI ---------------- */
  function dialog() {
    if (closeCur) closeCur();
    var back = el('div', 'app-dialog-backdrop ai-backdrop'), dlg = el('section', 'app-dialog rec-dialog ai-dialog');
    dlg.setAttribute('role', 'dialog'); dlg.setAttribute('aria-modal', 'true'); dlg.setAttribute('dir', ctx.Q !== false ? 'rtl' : 'ltr');
    dlg.addEventListener('click', function (e) { e.stopPropagation(); });
    var head = el('div', 'rec-head'), mark = el('div', 'app-dialog-mark', '🎙'), copy = el('div', 'app-dialog-copy'), h2 = el('h2'), sub = el('p');
    copy.appendChild(h2); copy.appendChild(sub); head.appendChild(mark); head.appendChild(copy); dlg.appendChild(head);
    var box = el('div', 'ai-box'); dlg.appendChild(box); back.appendChild(dlg); document.body.appendChild(back);
    var stopRec = function () {};
    var api = { box: box, set: function (t, s) { h2.textContent = t; sub.textContent = s || ''; sub.style.display = s ? '' : 'none'; }, close: function () { stopRec(); back.remove(); if (closeCur === api.close) closeCur = null; }, onClose: function (f) { stopRec = f; } };
    closeCur = api.close; return api;
  }
  function btn(text, cls, fn) { var b = el('button', cls || 'app-dialog-cancel', text); b.type = 'button'; b.addEventListener('click', fn); return b; }
  function row(children) { var r = el('div', 'app-dialog-actions ai-actions'); children.forEach(function (c) { r.appendChild(c); }); return r; }

  function stageConsent(d, next) {
    d.set(T('الإدخال الصوتي المتواصل', 'Continuous voice entry'), T('اسرد عدة مصروفات متتالية ثم راجعها قبل الحفظ.', 'Say several expenses in a row, then review them before saving.'));
    d.box.textContent = '';
    d.box.appendChild(el('div', 'ai-note', T('عند التحليل بالذكاء الاصطناعي يُرسَل نص ما قلتَه (لا الصوت) إلى خدمة Google Gemini عبر Apps Script الخاص بك. لا يُحفظ شيء قبل مراجعتك واعتمادك. يمكنك دائمًا استخدام التحليل المحلي دون إنترنت.',
      'For AI analysis the text you said (not the audio) is sent to Google Gemini through your own Apps Script. Nothing is saved before you review and approve it. You can always use the local analysis without internet.')));
    d.box.appendChild(row([btn(T('إلغاء', 'Cancel'), 'app-dialog-cancel', d.close), btn(T('أوافق وأتابع', 'I agree, continue'), 'app-dialog-confirm', function () { try { localStorage.setItem(CONSENT, '1'); } catch (e) {} next(); })]));
  }

  function stageInput(d, preset) {
    d.set(T('تحدّث بمصروفاتك', 'Say your expenses'), T('اذكر المبلغ والتصنيف والمتجر ووسيلة الدفع لكل مصروف، ثم اضغط «تحليل».', 'Say amount, category, shop and payment for each expense, then tap “Analyze”.'));
    d.box.textContent = '';
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition, listening = false, rec = null, finalText = preset || '', interim = el('div', 'ai-interim');
    var ta = el('textarea', 'ai-text'); ta.rows = 6; ta.value = finalText; ta.placeholder = T('مثال: خمسين كاش قهوة ستاربكس، ثم ميتين كارفور فيزا بقالة…', 'e.g. fifty cash coffee Starbucks, then two hundred Carrefour visa groceries…');
    ta.addEventListener('input', function () { finalText = ta.value; });
    var mic = el('button', 'ai-mic', ''), status = el('div', 'ai-status');
    mic.type = 'button';
    function paint() { mic.className = 'ai-mic' + (listening ? ' on' : ''); mic.textContent = listening ? T('■ إيقاف الاستماع', '■ Stop listening') : T('🎙 ابدأ الاستماع', '🎙 Start listening'); status.textContent = listening ? T('أستمع الآن… تحدّث بحرية وسأواصل الاستماع.', 'Listening… speak freely, I keep listening.') : ''; }
    function stop() { listening = false; try { if (rec) { rec.onend = null; rec.stop(); } } catch (e) {} rec = null; paint(); }
    d.onClose(stop);
    function start() {
      if (!SR) { ctx.toast(T('المتصفح لا يدعم الاستماع المتواصل؛ اكتب أو استخدم ميكروفون لوحة المفاتيح', 'Speech recognition is not supported; type or use the keyboard microphone')); ta.focus(); return; }
      rec = new SR(); rec.lang = ctx.Q !== false ? 'ar-EG' : 'en-US'; rec.continuous = true; rec.interimResults = true;
      rec.onresult = function (ev) {
        var tmp = '';
        for (var i = ev.resultIndex; i < ev.results.length; i++) { var r = ev.results[i]; if (r.isFinal) { finalText = (finalText ? finalText + ' ' : '') + r[0].transcript.trim(); ta.value = finalText; } else tmp += r[0].transcript; }
        interim.textContent = tmp; ta.scrollTop = ta.scrollHeight;
      };
      rec.onerror = function (e) { if (e && (e.error === 'not-allowed' || e.error === 'service-not-allowed')) { stop(); ctx.toast(T('لم يُسمح باستخدام الميكروفون', 'Microphone permission denied')); } };
      rec.onend = function () { if (listening) { setTimeout(function () { try { rec.start(); } catch (e) { stop(); } }, 250); } };
      try { rec.start(); listening = true; paint(); } catch (e) { stop(); }
    }
    mic.addEventListener('click', function () { if (listening) stop(); else start(); });
    d.box.appendChild(mic); d.box.appendChild(status); d.box.appendChild(ta); d.box.appendChild(interim);
    if (!SR || isIOS()) d.box.appendChild(el('div', 'ai-note', T('على الآيفون: اضغط داخل المربع ثم استخدم ميكروفون لوحة المفاتيح للإملاء المتواصل.', 'On iPhone: tap the box and use the keyboard microphone for continuous dictation.')));
    var analyze = btn(T('تحليل بالذكاء الاصطناعي', 'Analyze with AI'), 'app-dialog-confirm', function () { stop(); var txt = ta.value.trim(); if (!txt) { ctx.toast(T('لا يوجد نص للتحليل', 'There is no text to analyze')); return; } runAI(d, txt); });
    var local = btn(T('تحليل محلي', 'Local analysis'), 'app-dialog-cancel', function () { stop(); var txt = ta.value.trim(); if (!txt) { ctx.toast(T('لا يوجد نص للتحليل', 'There is no text to analyze')); return; } stageReview(d, localParse(txt), txt, 'local'); });
    d.box.appendChild(row([btn(T('إلغاء', 'Cancel'), 'app-dialog-cancel', d.close), local, analyze])); paint();
  }

  function configured() { return !!(ctx.url && String(ctx.url).trim() && ctx.secret && String(ctx.secret).trim()); }
  function runAI(d, text) {
    if (!configured()) { stageProblem(d, text, 'NO_CONFIG'); return; }
    d.set(T('جارٍ التحليل…', 'Analyzing…'), T('يُرسَل النص فقط إلى الخدمة.', 'Only the text is sent.')); d.box.textContent = ''; d.box.appendChild(el('div', 'ai-spin', '⏳'));
    callAI(text).then(function (items) { if (!items.length) { stageProblem(d, text, 'EMPTY_RESULT'); return; } stageReview(d, items, text, 'ai'); }, function (e) { stageProblem(d, text, e && e.code || 'AI_FAILED', e && e.message); });
  }
  function stageProblem(d, text, code, msg) {
    var offline = code === 'OFFLINE' || code === 'NETWORK';
    var title = offline ? T('لا يوجد اتصال بالإنترنت', 'No internet connection') : code === 'NO_CONFIG' ? T('خدمة الذكاء الاصطناعي غير مُعدّة', 'AI service is not set up') : code === 'NO_KEY' ? T('مفتاح Gemini غير مضبوط', 'Gemini key is not set') : code === 'BAD_KEY' ? T('مفتاح Gemini مرفوض', 'Gemini key rejected') : code === 'RATE_LIMIT' ? T('بلغتَ حد الاستخدام مؤقتًا', 'Usage limit reached for now') : code === 'EMPTY_RESULT' ? T('لم أجد مصروفات في النص', 'No expenses found in the text') : T('تعذّر التحليل بالذكاء الاصطناعي', 'AI analysis failed');
    var body = offline ? T('الخدمة الخارجية تحتاج إنترنت. أعد الاتصال وجرّب مجددًا، أو تابع بالتحليل المحلي داخل التطبيق (أقل دقة).', 'The external service needs internet. Reconnect and retry, or continue with the local analysis (less accurate).')
      : code === 'NO_CONFIG' ? T('اربط Apps Script من تبويب المزيد (الرابط والمفتاح السري)، وأضف مفتاح Gemini في إعدادات السكربت. أو تابع بالتحليل المحلي الآن.', 'Connect Apps Script in the More tab (URL and secret) and add your Gemini key in the script settings. Or continue with the local analysis now.')
      : code === 'NO_KEY' ? T('أضف GEMINI_API_KEY في Project Settings ← Script properties داخل Apps Script ثم انشر نسخة جديدة. أو تابع بالتحليل المحلي.', 'Add GEMINI_API_KEY under Project Settings → Script properties in Apps Script, then deploy a new version. Or continue locally.')
      : code === 'EMPTY_RESULT' ? T('جرّب إعادة صياغة النص، أو استخدم التحليل المحلي.', 'Try rephrasing, or use the local analysis.')
      : (msg || '');
    d.set(title, ''); d.box.textContent = ''; d.box.appendChild(el('div', 'ai-note', body));
    if (msg && !offline && code !== 'NO_CONFIG' && code !== 'NO_KEY') d.box.appendChild(el('div', 'ai-code', String(msg).slice(0, 160)));
    var acts = [btn(T('رجوع للنص', 'Back to text'), 'app-dialog-cancel', function () { stageInput(d, text); }), btn(T('متابعة بتحليل محلي', 'Continue locally'), 'app-dialog-cancel', function () { stageReview(d, localParse(text), text, 'local'); })];
    if (code !== 'NO_CONFIG' && code !== 'NO_KEY') acts.push(btn(T('إعادة المحاولة', 'Retry'), 'app-dialog-confirm', function () { runAI(d, text); }));
    d.box.appendChild(row(acts));
  }

  function stageReview(d, items, text, how) {
    var list = items.map(function (it, i) { return { id: i, on: true, amount: it.amount || 0, category: it.category, payment: it.payment || '', shop: it.shop || '', date: it.date || today(), note: it.note || '', rawSub: it.subcategory || '', needsReview: !!it.needsReview }; });
    d.set(T('راجع المصروفات المُستخرجة', 'Review the extracted expenses'), how === 'local' ? T('تحليل محلي — راجع كل بند بعناية.', 'Local analysis — check each item carefully.') : T('حلّلها الذكاء الاصطناعي — عدّل ما يلزم قبل الاعتماد.', 'Analyzed by AI — edit anything before approving.'));
    var sum = el('div', 'ai-sum'), wrap = el('div', 'ai-list');
    function recalc() { var on = list.filter(function (x) { return x.on; }); sum.textContent = on.length + T(' مصروف محدد · الإجمالي ', ' selected · total ') + fmt(on.reduce(function (a, x) { return a + (+x.amount || 0); }, 0)) + ' ' + ctx.cur; approveAll.textContent = T('اعتماد المحدد (' + on.length + ')', 'Approve selected (' + on.length + ')'); }
    function sel(opts, val, onch) { var s = el('select'); opts.forEach(function (o) { var op = el('option', '', o[1]); op.value = o[0]; if (String(o[0]) === String(val)) op.selected = true; s.appendChild(op); }); s.addEventListener('change', function () { onch(s.value); }); return s; }
    function inp(val, ph, mode, onch, type) { var i = el('input'); i.type = type || 'text'; if (mode) i.inputMode = mode; i.value = val; i.placeholder = ph || ''; i.autocomplete = 'off'; i.addEventListener('input', function () { onch(i.value); }); return i; }
    function render() {
      wrap.textContent = '';
      list.forEach(function (x) {
        var c = el('div', 'ai-item' + (x.needsReview ? ' review' : '') + (x.on ? '' : ' off')), top = el('div', 'ai-item-top');
        var cb = el('input'); cb.type = 'checkbox'; cb.checked = x.on; cb.addEventListener('change', function () { x.on = cb.checked; c.classList.toggle('off', !x.on); recalc(); }); top.appendChild(cb);
        var amt = inp(x.amount ? String(x.amount) : '', '0.00', 'decimal', function (v) { var n = parseFloat(western(v).replace(',', '.')); x.amount = isFinite(n) ? n : 0; if (x.amount > 0) c.classList.remove('bad'); recalc(); }); amt.className = 'ai-amt'; top.appendChild(amt);
        if (x.needsReview) top.appendChild(el('span', 'ai-flag', T('راجعني', 'Check me')));
        var pay = sel([['', T('بدون', 'None')]].concat((ctx.methods || []).map(function (m) { return [m.id, m.name]; })), x.payment, function (v) { x.payment = v; }); pay.className += ' ai-pay'; top.appendChild(pay);
        var one = btn(T('اعتماد', 'Approve'), 'ai-one', function () { approve([x]); }); top.appendChild(one);
        var rm = btn('✕', 'ai-rm', function () { list = list.filter(function (y) { return y !== x; }); if (!list.length) { stageInput(d, text); return; } render(); recalc(); }); rm.setAttribute('aria-label', T('حذف', 'Remove')); top.appendChild(rm);
        c.appendChild(top);
        function subSel_(x) {
          if (x.rawSub && x.subcategory === undefined) { var gr = window.MasroofCategoriesDB && window.MasroofCategoriesDB.getGroup(x.category), hit = ((gr && gr.subcategories) || []).filter(function (s) { return [s.id, s.ar, s.en].indexOf(x.rawSub) > -1; })[0]; if (hit) x.subcategory = hit.id; x.rawSub = ''; }
          if (x.subcategory === undefined || x.subcategory === null) x.subcategory = window.MasroofSubFor ? window.MasroofSubFor({ category: x.category, shopName: x.shop, note: x.note }) : '';
          var g = window.MasroofCategoriesDB && window.MasroofCategoriesDB.getGroup(x.category);
          return sel([['', T('بدون فرعي', 'No subcategory')]].concat(((g && g.subcategories) || []).map(function (s) { return [s.id, (s.icon ? s.icon + ' ' : '') + (ctx.Q !== false ? s.ar : s.en)]; })), x.subcategory, function (v) { x.subcategory = v; });
        }
        var g1 = el('div', 'ai-grid');
        g1.appendChild(sel((ctx.cats || []).map(function (k) { var ic = (window.MasroofCategoriesDB && window.MasroofCategoriesDB.getIcon(k.code)) || ''; return [k.code, (ic ? ic + ' ' : '') + ((ctx.Q !== false ? k.ar : k.en) || k.code)]; }), x.category, function (v) { x.category = v; x.subcategory = undefined; render(); })); g1.appendChild(subSel_(x));
        c.appendChild(g1);
        var g2 = el('div', 'ai-grid');
        g2.appendChild(inp(x.shop, T('اسم المتجر', 'Shop'), '', function (v) { x.shop = v; })); g2.appendChild(inp(x.date, '', '', function (v) { x.date = v; }, 'date'));
        c.appendChild(g2); wrap.appendChild(c);
      });
    }
    function approve(chosen) {
      var ok = chosen.filter(function (x) { return x.on && x.amount > 0; }), bad = chosen.filter(function (x) { return x.on && !(x.amount > 0); });
      if (bad.length) { ctx.toast(T('أدخل مبلغًا لكل بند قبل الاعتماد', 'Enter an amount for each item before approving')); render(); Array.prototype.forEach.call(wrap.children, function (node, i) { if (!(list[i].amount > 0) && list[i].on) node.classList.add('bad'); }); if (!ok.length) return; }
      if (!ok.length) return;
      if (!ctx.addExpenses) return;
      ctx.addExpenses(ok.map(function (x) { return { amount: x.amount, category: x.category, subcategory: x.subcategory || undefined, payment: x.payment, shop: x.shop, date: x.date, note: x.note }; }), function (saved) {
        if (!saved) return; list = list.filter(function (x) { return ok.indexOf(x) < 0; }); if (!list.length) { d.close(); return; } render(); recalc();
      });
    }
    var approveAll = btn('', 'app-dialog-confirm', function () { approve(list.filter(function (x) { return x.on; })); });
    d.box.textContent = ''; d.box.appendChild(sum); d.box.appendChild(wrap); d.box.appendChild(row([btn(T('رجوع للنص', 'Back to text'), 'app-dialog-cancel', function () { stageInput(d, text); }), btn(T('إلغاء', 'Cancel'), 'app-dialog-cancel', d.close), approveAll]));
    render(); recalc();
  }

  function open() {
    var d = dialog(), go = function () { stageInput(d); };
    var consented = false; try { consented = localStorage.getItem(CONSENT) === '1'; } catch (e) {}
    if (!consented) stageConsent(d, go); else go();
  }
  window.MasroofAI = { open: open, setCtx: function (c) { for (var k in c) ctx[k] = c[k]; }, _local: localParse, _find: findNumber };
})();

(function () { var st = document.createElement('style'); st.textContent =
  '.ai-dialog .ai-item-top{display:flex!important;align-items:center;gap:5px!important}'
  + 'html body .ai-dialog .ai-item-top>input.ai-amt:not(#_):not(#__){flex:1 1 40px!important;width:40px!important;min-width:40px!important;padding-inline:6px!important}'
  + 'html body .ai-dialog .ai-item-top>.ai-pay:not(#_):not(#__){flex:0 0 74px!important;width:74px!important;min-width:0!important;font-size:11px!important;padding-inline:5px!important}'
  + 'html body .ai-dialog .ai-item-top>img.ai-receipt-thumb:not(#_):not(#__){width:36px!important;height:50px!important;flex:0 0 36px!important}'
  + 'html body .ai-dialog .ai-item-top>button:not(#_):not(#__){padding:6px 5px!important;font-size:11px!important}'
  + 'html body .ai-dialog .ai-item-top:has(>img){gap:3px!important}html body .ai-dialog .ai-item-top:has(>img)>.ai-pay:not(#_):not(#__):not(#___){flex:0 0 64px!important;width:64px!important}';
  document.head.appendChild(st); })();
