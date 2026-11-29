# IFT 2 implementation and release guide

29 November 2026. Branch: `feature/ift-2-financial-intelligence`. Production remains on the existing app while this preview is reviewed. The owner's supplied brief requires preview approval before production migration or release.

## Feature matrix

### Approved Aurora / Midnight appearance

The owner selected concept B for the day appearance and concept C for night. `aurora.css` applies cyan/periwinkle glass by day and navy/emerald glass at night across the app. The profile menu can switch appearances directly; the existing Light/Dark settings and saved preference remain available.

Home now puts the spending/income category donut and real Financial Health ring directly below available funds, followed by monthly totals and an interactive recorded Cash Flow chart. The chart uses cumulative posted income and expenses, excludes transfers and plans, and applies linked refunds consistently with the ledger. A date slider and tap selection expose actual recorded values; privacy mode removes the numerical chart. This is separate from the estimated Cash Flow Forecast tool.

The Add transaction menu is embedded in the chart header on Home so it cannot cover the graph. A direct Paste SMS shortcut opens the existing local review flow. Preview-only sample transaction dates are spread within the current month, preserving all sample balances and totals; no real ledger dates are changed. Production schema and release gating are unchanged. Unit checks include chart-to-ledger reconciliation and refund/date edge cases; the mobile browser suite checks both appearances, persistence, chart selection, privacy and Add/SMS entry points.

| Feature | Implementation | Boundary |
| --- | --- | --- |
| Liquid glass UI | Compact Home, Accounts and Activity, blue/white glass, dark mode, safe areas, original account logos | Web UI inspired by the supplied reference |
| Safe to Spend | Signed liquid balance, confirmed unpaid obligations, essential budgets and reserve breakdown | Requires reviewed planning inputs; missing information stays visible |
| Smart Insight 2 | Page-specific rules and explanations | Deterministic rules, no paid AI |
| SMS entry | Locally pasted messages, provider/keyword parsing, masked account hints and explicit review | No inbox access, bank login, payment execution or raw SMS storage |
| Category suggestions | Keywords and the current user's recorded history | User chooses the category |
| Duplicate review | Exact reference checks, same/near-date candidates, explicit repeat confirmation | Database enforces reviewed reliable references and request idempotency |
| Favourites | Create, edit, remove and review before posting | Never posts on selection alone |
| Cards | Statements, partial payments, minimums, refunds, unbilled estimates, billing dates and EMI | Statement figures need bank confirmation; no assumed interest or grace period |
| Calendar | Month, week and upcoming views, pending/completed/skipped/overdue status | Planned entries do not affect ledger balances |
| Recurring entries | Daily, weekly, monthly, yearly; pause/resume/skip; anchored month-end dates | Cron creates pending occurrences only; each actual posting needs confirmation |
| Budgets | Overall and category plans, warning thresholds, history-based suggestions | Suggestions need explicitly complete history |
| Forecast | 7/30/60/90 days, recorded schedules, expected/conservative/optimistic scenarios | Historical estimates stay separate; no fabricated history |
| Savings goals | Linked savings allocation, contribution transfers, delete reconciliation | Existing savings cannot be allocated more than once beyond the balance |
| Loan reminders | Person metadata within the existing aggregate payable/receivable accounts | Principal remains a transfer; no separate account per person |
| Financial Health | Configurable component weights and transparent missing-input states | Internal wellness indicator, not a credit score |
| Purchase simulator | Cash/card/installment scenarios using entered terms | No ledger writes |
| Privacy | Persisted amount masking, hidden chart details and masked amount inputs | Unlocking the device/browser remains the user's responsibility |
| PIN, motion and sound | Existing 15-minute idle PIN, reduced-motion fallback, original optional chime | Browser audio requires a user gesture; no copied Apple audio |
| Transaction deletion | In-app review/cancel/confirm; seven-day server rule | Linked allocations and schedules are reconciled |
| Master reset | Fresh password verified by server, keeps accounts/icons | Owner-scoped; schedules paused and planning values cleared |
| Passkeys / biometrics | Blocked pending supported authentication integration and project RP/origin setup | No simulated Face ID or client-only substitute; password and PIN continue |

## Architecture and calculation rules

`ledger.js` remains the source of actual account balances. `transaction-semantics.js` classifies income, expenses and reversals. `finance/dates.js` supplies strict ISO date handling and Asia/Dhaka business dates. `finance/engine.js` calculates intelligence in integer minor units. `finance/entry-tools.js` parses local text and suggests/reviews entries. `finance/store.js` owns planning persistence and the synthetic demo implementation. The three existing main pages expose tools through `FinanceUI.jsx` and `FinanceSheet.jsx`.

Available liquid funds include signed cash, bank and mobile-wallet balances. Credit limits, restricted savings, uncollected receivables and loan-account balances are excluded. Principal lending, borrowing, returns, repayments and internal transfers do not create income or expenses. A linked expense refund reduces expenses; an income reversal reduces income. Interest and fees are separate expenses.

Safe to Spend subtracts confirmed unpaid obligations, additional essential-budget requirements and the remaining reserve requirement from available liquid funds. Shared obligation keys apply to the same due occurrence. Already committed spending is removed from overlapping essential budgets first. Explicit emergency allocations held in excluded savings offset the reserve requirement. Negative results stay negative. Unreviewed planning does not produce an authoritative spending limit.

Confirmed card statements are reconciled against actual payments and linked refunds. Older carried balances are capped against the current remaining statement balance rather than counted twice. Unconfirmed statements remain estimates. Missing statement-period information is explained rather than guessed. Credit-card availability is excluded from assets and available liquid funds.

Financial Health defaults to cash flow 25, debt 25, savings 20, emergency reserve 15 and budget discipline 15. The debt component needs confirmed monthly debt payments; the reserve component needs essential monthly spending. Missing components are shown and the total remains incomplete. Current-month results are explicitly provisional. History-based metrics use months after the user's declared complete-history start date; income stability needs at least three complete months.

Forecasts separate confirmed schedules from historical estimates. Historical spending already represented by scheduled categories is excluded from the residual estimate. Scenario adjustments are modelling assumptions, not promised outcomes. Purchase simulation uses the same horizon and explicit fees/interest/dates; it never saves a transaction.

## Database and security

The additive migration adds per-user `ift_preferences`, `ift_items`, `ift_occurrences` and posting receipts in `ift_requests`. Transactions gain request/reference identity, reversal and planning/goal links. Each public table has owner RLS plus the existing restrictive server PIN gate. Account and planning links are validated server-side. Trusted references and `(user_id, request_id)` are uniquely enforced. A repeated request with different content is rejected.

Server triggers validate amounts, ownership, dates, refund caps, linked goals, person loan balances and immutable creation timestamps. Atomic posting functions are SECURITY INVOKER. Privileged reset and scheduler workers remain in the unexposed private schema with client execution revoked as appropriate. The reset checks the authenticated session and recent password authentication. It never deletes another user's records.

The service worker caches public application files only. It excludes Supabase requests, private records and profile images. PIN secrets/tokens and raw SMS are not embedded in the public preview. An existing leaked-password-protection advisory is documented in the audit; its project setting has not been changed.

## Local setup and checks

Use Node 22.12 or newer:

```sh
npm install
npm test
npm run dev
npm run build
```

The feature branch defaults to isolated in-memory demo data even at `/`. `?demo=1` also selects demo mode. Preview edits are temporary and reset on reload. Real-login integration tests build with `IFT_TEST_PRODUCTION=1`; this is a CI switch, not owner release approval.

Browser checks:

```sh
npm install --no-save --package-lock=false @playwright/test@1.56.1
npx playwright install --with-deps webkit chromium
IFT_TEST_PRODUCTION=1 npm run build
npx playwright test --config playwright.iphone.config.mjs
npm run build
IFT_PREVIEW_QA=1 npx playwright test --config playwright.iphone.config.mjs --project local-iPhone-390 --grep 'preview starts with'
```

For PowerShell, set a temporary environment variable using `$env:IFT_TEST_PRODUCTION='1'`, run the build, then `Remove-Item Env:IFT_TEST_PRODUCTION` before the default preview build. Apply the same pattern for `IFT_PREVIEW_QA`. Never put service-role credentials in browser environment variables.

The database workflow runs an isolated PostgreSQL 17 instance, bootstraps synthetic users, applies the actual migrations and exercises owner isolation, PIN restrictions, refunds, idempotency, schedules, savings, deletion and reset. `supabase/test-bootstrap.sql` and database test fixtures are for disposable CI databases only. Never run them on the hosted project.

## Preview and release checklist

1. Review the preview, test report and synthetic screenshots from the PR. Vercel preview protection may require the owner's Vercel login. This does not establish anonymous/public access to that preview URL.
2. Get the owner's approval required by the supplied brief before production changes.
3. Take a restorable database backup/export covering the schema, financial rows, planning data, auth configuration and storage metadata. Verify the restore in an isolated target and compare row counts and account balances. This has **not** been performed on production during preview work.
4. Confirm the hosted baseline has `schema.sql`, prior account/card upgrades and `supabase/pin-lock.sql`. Inspect schema differences before applying anything; do not rerun unrelated historical migrations blindly.
5. Run `supabase/ift2.sql`, then `supabase/ift2-schedules.sql` in the hosted SQL editor as complete scripts. These migration files are intended for a single application; do not rerun them without checking the installed state. Take errors seriously and stop the release if reconciliation fails.
6. If nightly pending generation is enabled, apply `supabase/ift2-cron.sql`. Verify one job named `ift2-pending-occurrences`, scheduled at 18:10 UTC / 00:10 Asia/Dhaka. Its worker generates pending records, never cash transactions. Verify the worker's result on an isolated account first.
7. Build the approved source on Vercel's `production` target (`VERCEL_ENV=production`), or set `IFT_PRODUCTION_RELEASE=1` for an approved external deployment. The build policy keeps preview/local/unknown targets isolated. Verify `/` opens real authentication while `?demo=1` remains isolated. Do not activate the test switch globally.
8. Verify login, PIN expiry, correct/incorrect PIN, two-user RLS, account balances before/after, partial refund, one-time occurrence confirmation, delete cancellation/confirmation, master reset with stale/fresh password, mobile reload, recovery and reconnect. Use dedicated test users for mutations.
9. Verify no financial/PII responses appear in Cache Storage. Review mobile light/dark mode, balance masking, text zoom, reduced motion, keyboard and audio/mute. WebKit emulation does not replace a final test on the owner's physical iPhone.

## Rollback

Before activation, stopping the preview has no effect on production records. If release activation fails, disable the scheduled worker using `select cron.unschedule(jobid) from cron.job where jobname='ift2-pending-occurrences';`, stop the rollout and preserve an incident backup. Avoid destructive automatic down migrations.

Once any linked refunds or planning postings exist, the old UI may classify them incorrectly. Do not blindly redeploy the old application against newly used data. Keep a maintenance/authenticated read-only view until a compatible hotfix is verified, or perform a coordinated restore of the verified pre-release database backup and matching source, explicitly accounting for intervening transactions. Never restore only part of the ledger or drop new columns while linked entries remain.

## iPhone repair notes

The first integrated UI test run passed 29 browser checks but found three repeated failures at both viewport sizes: native select labels were ambiguous and native browser deletion confirmation stalled the test. Selects now have explicit accessible labels. Deletion confirmation is rendered inside the current sheet, with both cancellation and final confirmation exercised by the browser test. The 61 local unit tests pass after the repair. See the PR's latest Actions run for final browser/database results and screenshots; do not infer successful browser validation from a successful Vercel build alone.

Passkeys reference: https://supabase.com/docs/guides/auth/passkeys . Production integration requires supported server configuration, verified relying-party origins and compatible SDK support; it remains an explicit blocker, not a completed feature.
