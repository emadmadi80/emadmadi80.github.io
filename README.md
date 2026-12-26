# MASROOF — GitHub Pages PWA (v87-20261226 / V2.26122687)


Static PWA: upload the contents of this folder to the repository root. Do not rename files.

## Prepaid expenses = monthly allocations
`assets/recurring-engine.v5.js`: a prepaid payment is NOT an expense; it creates a schedule (total / months, rounding goes to the last month).
Due allocations (including past ones) appear on every app open and are recorded only after confirmation, on their scheduled date.
Tapping a prepaid card opens the allocation summary + history. Editing/deleting never touches confirmed expenses.

## Voice input: two modes (chosen per device)
First launch asks once; the More tab has a card to change it (`assets/voice-mode.v1.js`).
- Instant speech recognition: browser recognition, starts and stops automatically (best on Android/desktop).
- Record, then transcribe: needs `MASROOF_VOICE_API`; without it the app uses the keyboard-dictation sheet (best on iPhone).

## Voice input without a server
`assets/masroof-config.v1.js` -> `MASROOF_VOICE_API`
- empty (default, GitHub Pages): browser speech recognition on Android/desktop, keyboard-dictation sheet on iPhone.
- set to a speech-to-text endpoint (e.g. "/api/voice/transcribe") only on a host that provides it.

## Recurring expenses
`assets/recurring-engine.v5.js` schedules due dates (weekly/monthly/quarterly/half-yearly/yearly/custom), keeps a
confirmation ledger so one (recurring item + due date) is recorded once, and asks for confirmation on every app open.
The ledger is now part of JSON backups / Drive backups and is merged on restore.

## Cache
`sw.js` cache name is bumped on every release; assets carry `?v=` so phones pick up new files.

## Refinements (round 3)
- `assets/select-popover.v1.js`: compact dropdown on touch screens (half-screen size, smaller text).
- Voice entry: shop field is focused without raising the keyboard; an Undo button steps back through voice entries until a payment method is pressed.
- No text caret/selection on static text (inputs stay selectable).

## Lock screen & reminder limits
- The PIN/biometric screen is shown at launch only when the auto-lock period (Device security card) has elapsed since the last activity; a plain refresh does not lock. Last activity is stored in `masroof-last-active-v1`.
- The last-backup reminder and the due-payments popup are each shown at most 3 times per day (`masroof-reminder-count-v1`, resets daily).

## Merge note (sync)
Drive/Apps Script fixes re-applied on top of the "changes waiting" sync design:
- Drive: no silent hang or hidden pop-up; a "tap to continue" banner appears when a sync is due without a valid token; token expiry is honoured.
- Apps Script: automatic upload when changes are waiting (or nothing uploaded yet) and the chosen interval has elapsed; also on open / return to foreground / ~45 s after a change (at most every 5 min). Secret stored in localStorage; status line in the Apps Script card.
- More tab: two buttons per row in data protection, Google Drive and Apps Script cards.

## Wallet (new tab, replaces the Budgets tab; Budgets is now a card inside it)
- `assets/wallet.v1.js`: sources (cash, bank accounts, bank cards, e-wallets, other; several per type), deposits, withdrawals / balance adjustment, transfers (+ optional fee), payment-method links, monthly wallet report (PDF / Excel).
- Balances are computed, never stored: movements + expenses stamped with `walletSourceId`. Deleting an expense refunds the wallet automatically.
- Expense saved with an unlinked payment method -> dialog: link now / continue without link / cancel and re-enter.
- Prepaid payments leave the wallet once, at creation; monthly allocations never debit again. Confirmed recurring payments debit the linked source.
- Wallet data (`masroof-wallet-v1`) is included in JSON backups, Drive sync merge and Apps Script uploads; wallet changes mark the sync as dirty.
- Apps Script URL/secret are now saved as you type (they no longer disappear on refresh).
- Expenses now keep `paymentMethod` and `walletSourceId` after a reload.

## Pending refunds (deleted prepaid expenses)
Deleting a prepaid expense that was paid from a wallet source creates a *pending refund* = its unallocated balance (total minus confirmed allocations).
It is shown in the Wallet tab and does not count in balances until you accept it (editable amount, source defaults to the original one, date, note), discard it, or keep it pending.
Pending ids are tracked in `resolved` so a synced device cannot resurrect a decision already taken.

## Continuous voice entry (AI) — extra input method
Button "صوت متواصل (ذكاء اصطناعي)" in the quick-add panel (the normal voice modes are unchanged).
Speak several expenses, review/edit the extracted list, approve one by one or all. Unlinked payment methods go through the wallet link dialog once per method.
- AI: `apps-script/Code.gs` action `parseExpenses` -> Gemini. Setup: Apps Script > Project Settings > Script properties: `GEMINI_API_KEY` (from Google AI Studio), optional `GEMINI_MODEL` (comma-separated, tried in order); then Deploy > New version. Only text is sent.
- Offline / no key / error: dialog with Retry or Continue locally (rule-based parser in `assets/ai-voice.v1.js`).

## Egyptian Merchant Brand Badges (v1.2.0 — 412 brands, 15 categories)
- `assets/egypt_merchants.json`: single formatted merchant database (easy to edit on GitHub). `sw.js` uses network-first caching for it so edits appear immediately when online and remain available offline.
- `assets/merchant-badges.v1.js`: exposes `window.MasroofBrands` (zero-dependency ES5 matcher supporting Arabic/Persian digits, diacritics, Latin accents, `&` spacing, `_` bank/SMS separators, Arabic single clitics `و/ب/ل/ف/ك` + `لل`, `exclude_keywords`, and WCAG AA contrast).
- Badges appear next to expenses in: Overview recent expenses, Expenses table, Reports period list, Category details modal, Wallet movements & Wallet monthly report, and both Expense & Wallet PDF reports (pure HTML/CSS inline badges in PDFs so SVG rendering always succeeds).
- Optional logo images: upload PNG/SVG files to `assets/logos/` using the exact filenames listed in `assets/logos/PUT_LOGOS_HERE.txt`, then set `window.MASROOF_UPLOADED_LOGOS = ["carrefour", ...]` (or `window.MASROOF_BRAND_LOGOS_MODE = "auto"`) in `assets/masroof-config.v1.js`. Missing images fall back automatically to colored initials.

## UI, Dark Mode, Tables & PDF QA Fixes (2026-12-20)
- Fixed 42 broken dark-mode selector occurrences in `assets/luxury.5e0799c1.css` (`:is(#root,body) html:root[data-theme=dark]` -> `html:root[data-theme=dark] :is(#root,body)`).
- Fixed Expenses 7-column table widths, sorting header wrapping, date LTR isolation, and font sizes on desktop and mobile so shop names, notes, receipts, and payment badges do not clip.
- Fixed Reports `.period-expense-row` (switched from squeezed flex to clean responsive CSS grid) and `.detail-item` grid alignment.
- Balanced the 3 quick-add capture buttons (including AI continuous voice), stacked mobile `.entry-layout` full-width, gave `.managed-category` 2 clean rows on narrow phones (`<=520px`), balanced recurring/prepaid category selector + Add button (`13/30` + `17/30`), and removed fixed-height / `nowrap` clipping on buttons, selects, category pills, budget inputs, range tabs, stats, dialog actions, backup/Drive/Apps Script buttons, and mobile navigation.
- Hardened `assets/pdf-export.v1.js` (XML control-character sanitization, safe bottom page margin, font fallback on `.pdfpage`, global `.total td` replacement) and added `table-layout: fixed`, explicit column widths (including 19% / 17% amount column for large totals), wrapping, and RTL/LTR number isolation to both Expense and Wallet PDF reports.

## v87 Refinements & Cleanup (2026-12-26)
- Hierarchical Categories v4 (`assets/categories-db.v1.js`): 15 groups / 55 subcategories, quick-add subcategory chips, cascading dropdowns in recurring/prepaid forms, and Main vs. Subcategory toggle in Reports with Excel/PDF export.
- Quick-Add (`+`) modal drawer, Period Filter bar (Today / Month / Custom), and Recurring/Prepaid modal drawers.
- Performance & code hygiene: unified 9 separate DOM `MutationObserver` instances into a single `__masroofUIHub`, removed duplicate functions and inline `<style>` bloat from `index.html`, deduplicated legacy CSS rules, and synced all version tags to `v87-20261226 / V2.26122687`.
