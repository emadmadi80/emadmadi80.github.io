/* MASROOF settings you may edit.
   MASROOF_VOICE_API: URL of an optional speech-to-text service that accepts
   { audioData (data URL), language } and answers { text }.
   - Leave EMPTY on GitHub Pages (static hosting, no server): the app then uses the browser's own speech
     recognition (Android / desktop) or the iPhone keyboard dictation sheet.
   - On a host that provides the service, set it, e.g. "/api/voice/transcribe". */
window.MASROOF_VOICE_API = "";

/* Merchant brand badges:
   - "initials" (default): crisp brand-colored initials (WCAG AA contrast), zero 404 image requests.
   - "auto": tries ./assets/logos/<id>.png and automatically falls back to initials if missing.
   - Or list only uploaded logo IDs in MASROOF_UPLOADED_LOGOS (e.g. ["carrefour","starbucks"]) for zero 404s. */
window.MASROOF_BRAND_LOGOS_MODE = "initials";
window.MASROOF_UPLOADED_LOGOS = [];
window.MASROOF_BUILD_ID = "v86-20261226";
window.MASROOF_APP_VERSION = "V2.26122686";
