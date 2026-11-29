# IFT 2.0 audit and implementation plan

Baseline: production commit 074f0f8733af3b06af3546a063edd5423ae6b737, audited 29 November 2026. Feature branch: feature/ift-2-financial-intelligence.

## Verified baseline

38 existing Node tests passed locally. Existing Vercel production and prior WebKit checks are successful. Local dependency installation is blocked by the executor's directory permissions; builds and browser checks run in isolated GitHub Actions. No baseline assertion failed. No lint script exists.

The current public schema contains accounts and transactions, with per-user RLS and restrictive server PIN policies. PIN secrets and session grants are in an unexposed schema. Transfers are a single ledger row, principal loans use transfers, and receivable/payable people are aggregated in existing accounts. Savings and receivables are excluded from available funds. The PWA caches only the public shell.

Existing features retained: seven account types, branded logos, transaction edit and deletion UI, CSV export, profile/avatar, monthly/category graph, billing dates, password login, optional PIN lock, iOS-style motion and optional original success chime.

## Findings to address

- Available-fund aggregation clamps negative liquid accounts; intelligence must include overdrafts rather than overstate spendable funds.
- Transaction deletion's seven-day rule and reset password verification currently depend on the client. Add server enforcement, preserve immutable ownership/timestamps, and retain authenticated reset through a fresh-password server check.
- Refund classification, statement reconciliation, reliable-reference uniqueness, posting idempotency and future occurrence idempotency need durable support.
- There is no budget, commitment, recurring rule, savings allocation or forecast storage yet.
- The existing leaked-password-protection setting is disabled (pre-existing advisory). Configuration is unchanged. Remediation: https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection
- Passkey support is experimental and requires a newer opted-in Supabase client plus project RP/origin configuration. Those server settings cannot be managed through the available authenticated connector. Keep password and PIN working; do not simulate Face ID or use client-only credential checks.

## Architecture

Reuse the existing ledger and App shell. Add deterministic date, accounting/insight and entry-assistance modules. Add user-owned planning items, preferences and recurring occurrences with ownership plus PIN RLS. Validate account links server-side. Extend transactions additively for request identity, references and linked reversals. Confirmed posting is atomic and idempotent. Cron creates pending occurrences, never automatic cash movements.

Expose advanced tools through existing pages and bottom sheets. Home, Accounts and Activity remain the only main tabs. Use the supplied blue/white glass reference, original IFT/bank logos, compact summary and a floating navigation bar. Support dark mode, reduced motion, safe areas, accessible labels and amount masking.

## Delivery sequence

1. Audit, baseline and dedicated feature branch.
2. Calculation engine, semantic refunds, schema/RLS validation and isolated SQL tests.
3. Safe spending, insights, budgets, goals, health, forecasts and simulator.
4. Statement history, calendar, recurring confirmations, EMI and loan reminders.
5. Local SMS parsing/review, category suggestions, duplicate guard and favourites.
6. Reference UI, privacy masking, motion/sound/PIN preservation and passkey assessment.
7. Preview build, browser/security/accounting tests and reviewable release documents.

## Database and release boundary

No production balances or records are used as test fixtures. Database regression tests run in an ephemeral Postgres service with synthetic users. Preview deployments use an explicitly labelled temporary demo; new production migrations and the production merge wait for owner review, as required by the supplied brief. Keep a pinned baseline commit for rollback. Before production DDL, take and verify an owner-private ledger/schema backup; additive changes do not rewrite existing balances. Revert the release commit to roll back the UI, retaining new tables/data for recovery. Never drop user ledger data as a rollback step.

## Acceptance gate

Financial and security assertions must pass before release. Report unsupported auth configuration explicitly. Do not enable paid services, bank inbox access, AI APIs, external pushes or automatic transaction posting. Preserve CSV and PWA behavior. Migration, scheduler and authentication setup instructions accompany the preview.
