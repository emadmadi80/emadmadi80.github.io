# MASROOF — GitHub Pages PWA (iPhone build, improved)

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
