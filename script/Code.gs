/**
 * MASROOF — Google Apps Script background backup service
 *
 * Keep WEBHOOK_SECRET private in the Apps Script project. Do not copy it
 * into the website source. Every deviceId is bound to one Drive file and a
 * bound file is never overwritten when its envelope belongs to another device.
 */

const CONFIG = {
  WEBHOOK_SECRET: "Masroof-2026-product-key-emad@2374480",
  BACKUP_FOLDER_NAME: "MASROOF Background Sync",
  DEVICE_FILE_PREFIX: "MASROOF-",
  MAX_DEVICE_NAME_LENGTH: 60,
};

function doGet(e) {
  try {
    const secret = e && e.parameter ? String(e.parameter.secret || "") : "";
    if (secret !== CONFIG.WEBHOOK_SECRET) return jsonResponse_({ ok: false, error: "Unauthorized" });
    const deviceId = e && e.parameter ? String(e.parameter.deviceId || "").trim() : "";
    if (deviceId) validateDeviceId_(deviceId);
    const props = PropertiesService.getScriptProperties();
    const response = {
      ok: true,
      service: "masroof-background-sync",
      lastScheduledSync: props.getProperty("LAST_SCHEDULED_SYNC") || null,
      lastScheduledFileName: props.getProperty("LAST_SCHEDULED_FILE_NAME") || null,
    };
    const action = e && e.parameter ? String(e.parameter.action || "").trim() : "";
    if (deviceId) {
      const fileId = props.getProperty(devicePropertyKey_(deviceId));
      const file = fileId ? safeGetFile_(fileId) : null;
      response.deviceId = deviceId;
      response.deviceFileId = file ? file.getId() : null;
      response.deviceLastReceivedAt = props.getProperty(deviceReceivedKey_(deviceId)) || null;
      response.deviceLastScheduledSync = props.getProperty(deviceScheduledKey_(deviceId)) || null;
      response.deviceFileName = file ? file.getName() : null;
      if (action === "restore") {
        if (!file) return jsonResponse_({ ok: false, error: "No backup file found for this device" });
        const envelope = readEnvelope_(file);
        if (!envelope || envelope.deviceId !== deviceId || !envelope.payload) {
          return jsonResponse_({ ok: false, error: "Invalid backup envelope" });
        }
        response.payload = envelope.payload;
        response.receivedAt = envelope.receivedAt || null;
      }
    } else if (action === "restore") {
      return jsonResponse_({ ok: false, error: "deviceId is required for restore" });
    }
    return jsonResponse_(response);
  } catch (error) {
    return jsonResponse_({ ok: false, error: errorMessage_(error) });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    if (!e || !e.postData || !e.postData.contents) return jsonResponse_({ ok: false, error: "Missing request body" });
    const request = JSON.parse(e.postData.contents);
    if (request.secret !== CONFIG.WEBHOOK_SECRET) return jsonResponse_({ ok: false, error: "Unauthorized" });
    if (request.action === "ping") return jsonResponse_({ ok: true, service: "masroof-background-sync", checkedAt: new Date().toISOString() });
    if (request.action === "parseExpenses") return jsonResponse_(parseExpenses_(request));
    if (request.action === "parseReceipt") return jsonResponse_(parseReceipt_(request));
    if (request.action !== "backup") return jsonResponse_({ ok: false, error: "Unsupported action" });

    const payload = request.payload;
    validatePayload_(payload);
    const receivedAt = new Date().toISOString();
    const deviceId = String(payload.deviceId).trim();
    const deviceName = normalizeDeviceName_(payload.deviceName);
    lock.waitLock(20000);
    const folder = getBackupFolder_();
    const file = upsertDeviceFile_(folder, deviceId, deviceName, payload, receivedAt);
    const props = PropertiesService.getScriptProperties();
    props.setProperty(devicePropertyKey_(deviceId), file.getId());
    props.setProperty(deviceReceivedKey_(deviceId), receivedAt);
    return jsonResponse_({ ok: true, receivedAt, deviceId, deviceName, fileName: file.getName(), fileId: file.getId() });
  } catch (error) {
    return jsonResponse_({ ok: false, error: errorMessage_(error) });
  } finally {
    try { lock.releaseLock(); } catch (ignored) { /* lock was not acquired */ }
  }
}

/** Copies each known device file to a timestamped file without merging devices. */
function scheduledSync() {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const folder = getBackupFolder_();
    const propsService = PropertiesService.getScriptProperties();
    const props = propsService.getProperties();
    const now = new Date();
    const stamp = Utilities.formatDate(now, Session.getScriptTimeZone(), "yyyy-MM-dd-HH-mm-ss");
    const deviceIds = Object.keys(props)
      .filter(function (key) { return key.indexOf("DEVICE_FILE_") === 0; })
      .map(function (key) { return key.substring("DEVICE_FILE_".length); });
    let copied = 0;
    deviceIds.forEach(function (deviceId) {
      const fileId = props[devicePropertyKey_(deviceId)];
      if (!fileId) return;
      try {
        const source = DriveApp.getFileById(fileId);
        const envelope = readEnvelope_(source);
        if (!envelope || envelope.deviceId !== deviceId) return;
        const backupName = source.getName().replace(/\.json$/i, "") + "-scheduled-" + stamp + ".json";
        folder.createFile(backupName, source.getBlob().getDataAsString(), "application/json");
        props[deviceScheduledKey_(deviceId)] = now.toISOString();
        props.LAST_SCHEDULED_SYNC = now.toISOString();
        props.LAST_SCHEDULED_FILE_NAME = backupName;
        copied += 1;
      } catch (error) {
        // Keep processing other devices when one binding is unavailable.
      }
    });
    props.LAST_SCHEDULED_DEVICE_COUNT = String(copied);
    propsService.setProperties(props, true);
  } finally {
    lock.releaseLock();
  }
}

function setupEvery3Hours() { createSchedule_("hours", 3); }
function setupEvery12Hours() { createSchedule_("hours", 12); }
function setupDaily() { createSchedule_("days", 1); }

function createSchedule_(unit, amount) {
  ScriptApp.getProjectTriggers().forEach(function (trigger) {
    if (trigger.getHandlerFunction() === "scheduledSync") ScriptApp.deleteTrigger(trigger);
  });
  const builder = ScriptApp.newTrigger("scheduledSync").timeBased();
  if (unit === "hours") builder.everyHours(amount).create();
  else builder.everyDays(amount).create();
}

function getBackupFolder_() {
  const folders = DriveApp.getFoldersByName(CONFIG.BACKUP_FOLDER_NAME);
  if (folders.hasNext()) return folders.next();
  return DriveApp.createFolder(CONFIG.BACKUP_FOLDER_NAME);
}

function upsertDeviceFile_(folder, deviceId, deviceName, payload, receivedAt) {
  const props = PropertiesService.getScriptProperties();
  const boundKey = devicePropertyKey_(deviceId);
  const boundId = props.getProperty(boundKey);
  const content = JSON.stringify({ app: "masroof-background-sync", deviceId: deviceId, deviceName: deviceName || null, receivedAt: receivedAt, payload: payload }, null, 2);

  if (boundId) {
    const boundFile = safeGetFile_(boundId);
    if (boundFile) {
      const envelope = readEnvelope_(boundFile);
      if (!envelope || envelope.deviceId !== deviceId) throw new Error("Bound file belongs to another device");
      boundFile.setContent(content);
      return boundFile;
    }
    props.deleteProperty(boundKey);
  }

  const preferredName = deviceFileName_(deviceName, deviceId, false);
  const candidates = folder.getFilesByName(preferredName);
  while (candidates.hasNext()) {
    const candidate = candidates.next();
    const envelope = readEnvelope_(candidate);
    if (envelope && envelope.deviceId === deviceId) {
      candidate.setContent(content);
      props.setProperty(boundKey, candidate.getId());
      return candidate;
    }
  }

  // If another device already owns the human-readable name, create a
  // deterministic collision-safe name rather than overwriting that device.
  const collision = folder.getFilesByName(preferredName).hasNext();
  const name = deviceFileName_(deviceName, deviceId, collision);
  const file = folder.createFile(name, content, "application/json");
  props.setProperty(boundKey, file.getId());
  return file;
}

function deviceFileName_(deviceName, deviceId, collision) {
  const label = normalizeDeviceName_(deviceName) || "device";
  const base = CONFIG.DEVICE_FILE_PREFIX + label.toLowerCase().replace(/\s+/g, "-");
  if (!collision) return base + ".json";
  const shortId = deviceId.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 12).replace(/^-+|-+$/g, "") || "unknown";
  return base + "-" + shortId + ".json";
}

function normalizeDeviceName_(value) {
  return String(value || "").replace(/[^a-zA-Z0-9 _-]/g, "").trim().replace(/\s+/g, "-").slice(0, CONFIG.MAX_DEVICE_NAME_LENGTH) || "device";
}

function validateDeviceId_(deviceId) {
  if (!/^[a-zA-Z0-9][a-zA-Z0-9_-]{7,119}$/.test(deviceId)) throw new Error("Invalid device ID format");
}

function validatePayload_(payload) {
  if (!payload || typeof payload !== "object") throw new Error("Invalid payload");
  if (payload.app !== "masroof") throw new Error("Invalid app identifier");
  if (!Array.isArray(payload.expenses)) throw new Error("Expenses array is missing");
  if (!payload.deviceId || typeof payload.deviceId !== "string") throw new Error("Device ID is required");
  validateDeviceId_(String(payload.deviceId).trim());
  if (String(payload.deviceName || "").length > CONFIG.MAX_DEVICE_NAME_LENGTH) throw new Error("Device name is too long");
}

function readEnvelope_(file) {
  try {
    const value = JSON.parse(file.getBlob().getDataAsString());
    return value && value.app === "masroof-background-sync" && typeof value.deviceId === "string" ? value : null;
  } catch (error) {
    return null;
  }
}

function safeGetFile_(fileId) {
  try { return DriveApp.getFileById(fileId); } catch (error) { return null; }
}

function devicePropertyKey_(deviceId) { return "DEVICE_FILE_" + deviceId; }
function deviceReceivedKey_(deviceId) { return "DEVICE_RECEIVED_" + deviceId; }
function deviceScheduledKey_(deviceId) { return "DEVICE_SCHEDULED_" + deviceId; }
function errorMessage_(error) { return String(error && error.message ? error.message : error); }
function jsonResponse_(value) { return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON); }


/* ------------------------------------------------------------------ *
 * Continuous voice entry: turns a spoken transcript into expense items.
 * Setup (once): Project Settings > Script properties >
 *   GEMINI_API_KEY = <your key from Google AI Studio>
 *   GEMINI_MODEL   = optional, comma-separated model names tried in order
 * Then Deploy > Manage deployments > New version.
 * Only the TEXT is sent to Google; the key never leaves this script.
 * ------------------------------------------------------------------ */
function parseExpenses_(request) {
  const props = PropertiesService.getScriptProperties();
  const apiKey = props.getProperty("GEMINI_API_KEY");
  if (!apiKey) return { ok: false, code: "NO_KEY", error: "GEMINI_API_KEY is not set in Script properties" };
  const text = String(request.text || "").trim();
  if (!text) return { ok: false, code: "EMPTY", error: "Empty text" };
  if (text.length > 6000) return { ok: false, code: "TOO_LONG", error: "Text is too long (max 6000 characters)" };
  const categories = (Array.isArray(request.categories) ? request.categories : []).slice(0, 80).map(function (c) { return { code: String(c.code || "").slice(0, 12), ar: String(c.ar || "").slice(0, 40), en: String(c.en || "").slice(0, 40), subs: Array.isArray(c.subcategories) ? c.subcategories.slice(0, 12).map(function (s) { return String(s).slice(0, 45); }) : [] }; });
  const methods = (Array.isArray(request.methods) ? request.methods : []).slice(0, 12).map(function (m) { return { id: String(m.id || "").slice(0, 40), name: String(m.name || "").slice(0, 40) }; });
  const today = /^\d{4}-\d{2}-\d{2}$/.test(String(request.today || "")) ? String(request.today) : Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd");
  const prompt = [
    "You extract personal expenses from a spoken transcript. The speaker may use Egyptian Arabic, other Arabic dialects, or English, and may list several expenses one after another.",
    "Return one item for every distinct expense. Do not merge different purchases and do not invent expenses.",
    "Rules:",
    "- amount: a positive number in the currency of the speaker (convert spoken numbers, e.g. 'ميتين' = 200, 'ألف ومية' = 1100, 'خمسين جنيه' = 50). If no amount is stated use 0 and set needsReview to true.",
    "- category: choose the best matching category CODE from the list. If none fits, use the code of the 'other' category if present, else the first one, and set needsReview to true.",
    "- payment: choose the payment method ID from the list when the speaker mentions how they paid (cash, card, visa, wallet, bank transfer ...). Otherwise use an empty string.",
    "- shop: the store or place name if mentioned, otherwise an empty string.",
    "- date: YYYY-MM-DD. Today is " + today + ". Resolve 'اليوم/النهاردة/today' and 'امبارح/أمس/yesterday' relative to today. Default to today.",
    "- note: a very short extra detail if useful, otherwise an empty string.",
    "- needsReview: true when any part is a guess or missing.",
    "",
    "Categories (code = Arabic / English):",
    categories.map(function (c) { return c.code + " = " + c.ar + " / " + c.en + (c.subs && c.subs.length ? " -> [" + c.subs.join(", ") + "]" : ""); }).join("\n"),
    "",
    "Payment methods (id = name):",
    methods.map(function (m) { return m.id + " = " + m.name; }).join("\n"),
    "",
    "Transcript:",
    text,
  ].join("\n");
  const body = {
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: 0.1,
      responseMimeType: "application/json",
      responseSchema: {
        type: "OBJECT",
        properties: { items: { type: "ARRAY", items: { type: "OBJECT",
          properties: { amount: { type: "NUMBER" }, category: { type: "STRING" }, payment: { type: "STRING" }, shop: { type: "STRING" }, date: { type: "STRING" }, note: { type: "STRING" }, needsReview: { type: "BOOLEAN" } },
          required: ["amount", "category", "payment", "shop", "date", "note", "needsReview"] } } },
        required: ["items"],
      },
    },
  };
  const models = String(props.getProperty("GEMINI_MODEL") || "gemini-3.5-flash-lite,gemini-3.8-flash,gemini-3.5-flash").split(",").map(function (x) { return x.trim(); }).filter(Boolean);
  let lastError = "No model answered";
  for (let i = 0; i < models.length; i++) {
    const response = UrlFetchApp.fetch("https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(models[i]) + ":generateContent", {
      method: "post", contentType: "application/json", headers: { "x-goog-api-key": apiKey }, payload: JSON.stringify(body), muteHttpExceptions: true,
    });
    const status = response.getResponseCode();
    const raw = response.getContentText();
    if (status === 429) return { ok: false, code: "RATE_LIMIT", error: "The AI service rate limit was reached; try again in a minute" };
    if (status === 401 || status === 403) return { ok: false, code: "BAD_KEY", error: "The Gemini API key was rejected (" + status + ")" };
    if (status === 404 || status === 400) { lastError = "Model '" + models[i] + "' unavailable (" + status + ")"; continue; }
    if (status < 200 || status >= 300) { lastError = "AI service error " + status; continue; }
    try {
      const parsed = JSON.parse(raw);
      const textOut = parsed.candidates[0].content.parts.map(function (p) { return p.text || ""; }).join("");
      const items = JSON.parse(textOut).items;
      return { ok: true, model: models[i], items: sanitizeItems_(items, categories, methods, today) };
    } catch (error) { lastError = "Unreadable AI answer: " + errorMessage_(error); }
  }
  return { ok: false, code: "AI_FAILED", error: lastError };
}

function sanitizeItems_(items, categories, methods, today) {
  const codes = {}; categories.forEach(function (c) { codes[c.code] = true; });
  const ids = {}; methods.forEach(function (m) { ids[m.id] = true; });
  const fallback = codes.MX ? "MX" : (categories[0] ? categories[0].code : "");
  return (Array.isArray(items) ? items : []).slice(0, 40).map(function (it) {
    const amount = Math.round((Number(it && it.amount) || 0) * 100) / 100;
    const category = it && codes[String(it.category)] ? String(it.category) : fallback;
    return {
      amount: amount > 0 && amount < 1e9 ? amount : 0,
      category: category,
      payment: it && ids[String(it.payment)] ? String(it.payment) : "",
      shop: String(it && it.shop || "").slice(0, 80),
      date: /^\d{4}-\d{2}-\d{2}$/.test(String(it && it.date || "")) ? String(it.date) : today,
      note: String(it && it.note || "").slice(0, 120),
      needsReview: !!(it && it.needsReview) || !(amount > 0) || !(it && codes[String(it.category)]),
    };
  });
}

/* ------------------------------------------------------------------ *
 * Receipt image OCR & extraction (AI Vision):
 * Turns a receipt image (base64) into a structured expense item using
 * the exact same GEMINI_API_KEY and GEMINI_MODEL properties.
 * ------------------------------------------------------------------ */
function parseReceipt_(request) {
  const props = PropertiesService.getScriptProperties();
  const apiKey = props.getProperty("GEMINI_API_KEY");
  if (!apiKey) return { ok: false, code: "NO_KEY", error: "GEMINI_API_KEY is not set in Script properties" };

  const imageBase64 = String(request.imageBase64 || "").trim();
  const mimeType = String(request.mimeType || "image/jpeg").trim();
  if (!imageBase64) return { ok: false, code: "EMPTY", error: "Missing receipt image" };
  if (imageBase64.length > 6000000) return { ok: false, code: "TOO_LONG", error: "Receipt image is too large" };

  const categories = (Array.isArray(request.categories) ? request.categories : []).slice(0, 80).map(function (c) {
    return { code: String(c.code || "").slice(0, 12), ar: String(c.ar || "").slice(0, 40), en: String(c.en || "").slice(0, 40), subs: Array.isArray(c.subcategories) ? c.subcategories.slice(0, 12).map(function (s) { return String(s).slice(0, 45); }) : [] };
  });
  const methods = (Array.isArray(request.methods) ? request.methods : []).slice(0, 12).map(function (m) {
    return { id: String(m.id || "").slice(0, 40), name: String(m.name || "").slice(0, 40) };
  });
  const today = /^\d{4}-\d{2}-\d{2}$/.test(String(request.today || ""))
    ? String(request.today)
    : Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd");

  const prompt = [
    "You are an expert Egyptian receipt OCR and expense extractor. Read this receipt image carefully (Arabic, English, or mixed).",
    "Extract the single final purchase transaction from the receipt and return it in the items array.",
    "Rules:",
    "- amount: the FINAL total paid (الإجمالي النهائي / الصافي / Total / Grand Total). Do NOT use Subtotal (المجموع الفرعي), VAT alone, Cash tendered (المدفوع) when change exists, or Change (الباقي). Must be a positive number.",
    "- shop: the store, market, pharmacy, or restaurant name printed at the top or bottom of the receipt (clean name without phone numbers or addresses). If a well-known brand logo/name appears, write it cleanly.",
    "- category: choose the best matching main category CODE from the list below based on the store name AND the purchased items (e.g., vegetables/fruits -> FD, cafe -> FD, sweets -> FD).",
    "- subcategory: choose the most specific subcategory name from the parentheses of that category (e.g., hypermarket, cafes, sweets, restaurants, pharmacy, fuel). If unsure, use empty string.",
    "- payment: choose the payment method ID from the list if clearly shown on the receipt (e.g., Visa/Card/Mastercard/نقدي/Cash/Wallet). Otherwise use an empty string.",
    "- date: YYYY-MM-DD extracted from the receipt (convert DD/MM/YYYY or MM/DD/YYYY carefully; in Egypt DD/MM/YYYY is common unless month > 12). If missing or unreadable, default to " + today + ".",
    "- note: a very short summary of key purchased items or branch if helpful (max 60 chars), otherwise empty string.",
    "- needsReview: true if the total amount, store name, or date was blurry, missing, or guessed.",
    "",
    "Categories (code = Arabic / English):",
    categories.map(function (c) { return c.code + " = " + c.ar + " / " + c.en + (c.subs && c.subs.length ? " -> [" + c.subs.join(", ") + "]" : ""); }).join("\n"),
    "",
    "Payment methods (id = name):",
    methods.map(function (m) { return m.id + " = " + m.name; }).join("\n"),
  ].join("\n");

  const body = {
    contents: [{
      role: "user",
      parts: [
        { text: prompt },
        { inline_data: { mime_type: mimeType, data: imageBase64 } },
      ],
    }],
    generationConfig: {
      temperature: 0.1,
      responseMimeType: "application/json",
      responseSchema: {
        type: "OBJECT",
        properties: {
          items: {
            type: "ARRAY",
            items: {
              type: "OBJECT",
              properties: {
                amount: { type: "NUMBER" },
                category: { type: "STRING" },
                payment: { type: "STRING" },
                shop: { type: "STRING" },
                date: { type: "STRING" },
                note: { type: "STRING" },
                needsReview: { type: "BOOLEAN" },
              },
              required: ["amount", "category", "payment", "shop", "date", "note", "needsReview"],
            },
          },
        },
        required: ["items"],
      },
    },
  };

  const models = String(props.getProperty("GEMINI_MODEL") || "gemini-3.5-flash-lite,gemini-3.8-flash,gemini-3.5-flash").split(",").map(function (x) { return x.trim(); }).filter(Boolean);
  let lastError = "No model answered";
  for (let i = 0; i < models.length; i++) {
    const response = UrlFetchApp.fetch("https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(models[i]) + ":generateContent", {
      method: "post", contentType: "application/json", headers: { "x-goog-api-key": apiKey }, payload: JSON.stringify(body), muteHttpExceptions: true,
    });
    const status = response.getResponseCode();
    const raw = response.getContentText();
    if (status === 429) return { ok: false, code: "RATE_LIMIT", error: "The AI service rate limit was reached; try again in a minute" };
    if (status === 401 || status === 403) return { ok: false, code: "BAD_KEY", error: "The Gemini API key was rejected (" + status + ")" };
    if (status === 404 || status === 400) { lastError = "Model '" + models[i] + "' unavailable (" + status + ")"; continue; }
    if (status < 200 || status >= 300) { lastError = "AI service error " + status; continue; }
    try {
      const parsed = JSON.parse(raw);
      const textOut = parsed.candidates[0].content.parts.map(function (p) { return p.text || ""; }).join("");
      const items = JSON.parse(textOut).items;
      return { ok: true, model: models[i], items: sanitizeItems_(items, categories, methods, today) };
    } catch (error) { lastError = "Unreadable AI answer: " + errorMessage_(error); }
  }
  return { ok: false, code: "AI_FAILED", error: lastError };
}
