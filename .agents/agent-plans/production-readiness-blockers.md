# Plan: Production Readiness Blockers

**Status:** Draft — recommended defaults recorded; pending sign-off on vendor/commercial decisions
**Date:** 2026-11-26
**Source:** Phase 6 QA report (`phase-6-qa-release.md` §5)

---

## Summary

Nine blockers sit between the current development-ready platform and a real-money production release. They fall into four groups:

1. **Vendor-dependent** — Yellow Card, media storage/scanning, email/SMS, staging, pen test.
2. **Commercial decisions** — FX source/risk, platform fees, minimums, withdrawal approval thresholds.
3. **Engineering-only** — pre-payout approval flow, CSP, ESLint, accessibility/load tests.
4. **Operational** — staging rehearsal, allowlists, monitoring, rollback.

The recommended strategy is to build the **contract and state-machine layers first** (provider adapter interface, fee/FX config, withdrawal approval states, storage/notification adapters), so vendor credentials only replace a small adapter rather than forcing rewrites. Security and QA hardening (CSP, ESLint, axe, load tests, staging rehearsal) runs in parallel and gates the pilot.

**Recommended defaults used in this plan** (the earlier question prompt was interrupted; these are proposals, not user-confirmed):

| Decision | Recommendation |
|---|---|
| Yellow Card status | Treat sandbox as **pending**; build the contract layer + fixtures now |
| Fees/FX/minimums | Config-driven placeholders, editable without deploy |
| Storage + scan | S3-compatible storage + ClamAV worker |
| Email/SMS | Resend + Termii |
| Staging | Dedicated staging DB + host |
| Withdrawal approval | Manual finance approval for every withdrawal |
| CSP/pen test | Report-only CSP first; external pen test before GA |
| Accessibility/load | WCAG AA + p95 latency/throughput targets defined before load tests |

---

## Scope

### In scope
- Real Yellow Card on-ramp/payout/webhook adapter with contract tests.
- Provider-backed FX quotes, configurable fees/minimums, fee ledger postings.
- Withdrawal state machine with finance approval before provider payout.
- S3-compatible storage adapter, signed direct uploads, AV scan worker, scan gating.
- Email/SMS transport adapter, outbox delivery, templates, password reset/email verification, bounce handling.
- CSP report-only → enforce rollout; ESLint; staging rehearsal; axe accessibility scans; load/performance tests; pen-test remediation.
- Release allowlists, feature flags, monitoring, rollback.

### Out of scope
- Native mobile apps.
- Sponsored-placement billing/auction.
- Full KYC build-out beyond the provider's KYC flow.
- Rebuilding the marketplace ranking algorithm.
- Multi-region/high-availability infrastructure beyond what the staging rehearsal requires.

---

## Current State

| Area | Current state | Gap |
|---|---|---|
| Provider | `YellowCardProvider` throws; mock provider used by default | Real endpoints, auth, signatures, error mapping, transaction lookup |
| Provider interface | `createOnrampSession`, `createPayout`, `verifyWebhook`, `parseWebhook` | Payout idempotency, `getTransaction`, provider quote/fee response |
| FX | `FxQuote` model; `mockNgnPerUsdc()` default 1600 | Provider/market quote source, expiry lifecycle, FX-risk policy |
| Fees/minimums | `WITHDRAWAL_FEE_USDC=0`, `MIN_FUNDING_NGN=1000`, `MAX_FUNDING_NGN=10m` | Final numbers, fee engine, admin config |
| Withdrawals | `REQUESTED` then immediate provider call | Finance approval before provider, approve/reject states |
| Storage | Local `public/uploads`, buffer upload through Server Action | S3/R2 driver, signed direct upload, CDN URL |
| AV scan | `MediaAsset.scanStatus=PENDING` | Scan worker, status transitions, submission gating |
| Email/SMS | `Notification` rows only; non-in-app marked read | Transport, outbox, templates, retries, bounce webhooks |
| CSP | Baseline headers only | Nonce/hash CSP, report-only endpoint, enforce |
| Staging | Dev Aiven DB; scripts exist | Dedicated staging DB/host, anonymized data, rehearsal |
| Accessibility | Manual review; Playwright E2E | axe scans, contrast/WCAG checklist, screen reader |
| Load | None | k6/Artillery scenarios + targets |
| ESLint | Not installed | Flat config, baseline cleanup, CI script |

---

## Decision Gates

Complete these before the dependent phase starts.

1. **D-30 Yellow Card sandbox** — credentials, API docs, signature scheme, supported Polygon/USDC payout paths, KYB requirements.
2. **D-31 Fee/FX/minimum policy** — platform fee %, withdrawal fee, funding minimum, withdrawal minimum, FX source, FX-risk owner.
3. **D-32 Storage/scan vendor** — S3/R2/Cloudinary + ClamAV/VirusTotal/other.
4. **D-33 Email/SMS vendor** — Resend + Termii/Twilio, sender domain, DNS access.
5. **D-34 Staging environment** — host, DB, secrets, anonymization policy.
6. **D-35 Withdrawal approval policy** — manual all, threshold auto-approve, two-tier.
7. **D-36 CSP/pen-test scope** — report-only duration, pen-test vendor, remediation window.
8. **D-37 Load/accessibility targets** — p95 latency, throughput, concurrency, WCAG level.

Recommended defaults are in the Summary table. The plan can start Phases B–F partially before every gate is closed by building interfaces/fixtures first.

---

## Implementation Steps

### Phase A — Vendor contracts and credentials (external lead time)
1. **Yellow Card contract pack**
   - *Details*: collect base URL, auth method, quote/on-ramp/off-ramp/payout endpoints, webhook signature, event ids, chain/channel support, fee/limit responses, error codes, idempotency semantics, sandbox credentials.
   - *Dependencies*: D-30.
2. **Storage/scan contract pack**
   - *Details*: bucket policy, CORS, signed-URL TTL, CDN domain, ClamAV worker host or scan API, virus-definition update process, quarantine flow.
   - *Dependencies*: D-32.
3. **Email/SMS contract pack**
   - *Details*: sender domain, SPF/DKIM/DMARC, API keys, template IDs, bounce/complaint webhook, Nigerian SMS sender ID/delivery receipts.
   - *Dependencies*: D-33.
4. **Staging and pen-test booking**
   - *Details*: staging host/DB, anonymized dataset, provider sandbox, pen-test scope and dates.
   - *Dependencies*: D-34, D-36.
   - *Parallel with* steps 1–3.

### Phase B — Money rails
5. **Extend the provider contract**
   - *Details*: add `getTransaction`, payout idempotency key, provider fee/quote fields, typed provider error codes, webhook timestamp tolerance.
   - *Files*: `src/server/payments/types.ts`, `src/server/payments/index.ts`.
   - *Dependencies*: Phase A step 1; can start with the contract only.
6. **Implement the Yellow Card adapter**
   - *Details*: on-ramp session, payout, signature verification, event normalization, error mapping, redacted logging, `getTransaction`.
   - *Files*: `src/server/payments/yellowcard-provider.ts`, `src/server/payments/processing.ts`, `src/app/api/webhooks/[provider]/route.ts`.
   - *Dependencies*: Steps 1, 5.
7. **Provider contract tests**
   - *Details*: fixture-based tests for quote, on-ramp, payout, signature vectors, duplicate events, failed payouts, unknown event types, timeout/retry.
   - *Dependencies*: Step 6.
8. **Provider-backed FX quotes**
   - *Details*: request quote from provider/market source; persist `FxQuote` with rate, fees, expiry; consume on settlement; re-quote on expiry; show locked rate in UI.
   - *Files*: `src/lib/wallet.ts`, `src/server/actions/wallet.ts`, `src/server/data/wallet.ts`, `src/components/.../WalletClient.tsx`, `prisma/schema.prisma` (`FxQuote` already exists).
   - *Dependencies*: Step 6.
9. **Fee and minimum configuration**
   - *Details*: config table or env-backed settings for platform fee, withdrawal fee, min/max funding, min withdrawal; fee postings to `PLATFORM_FEE`; disclosure in quote/receipt.
   - *Files*: `src/lib/wallet.ts`, `src/server/actions/wallet.ts`, `src/server/ledger`, admin settings page (new).
   - *Dependencies*: D-31.
10. **Withdrawal approval state machine**
    - *Details*: add `APPROVED`/`REJECTED` (or a `PENDING_APPROVAL` status); request only holds funds and notifies finance; finance approval triggers provider payout; rejection reverses the hold; idempotent transitions.
    - *Files*: `prisma/schema.prisma` (`PayoutStatus`, `AdvertiserWithdrawal`), `src/server/actions/wallet.ts`, `src/server/actions/reconciliation.ts`, `src/app/(admin)/admin/reconciliation/ReconciliationClient.tsx`.
    - *Dependencies*: D-35; step 6 for the approval-triggered payout.
11. **Provider reconciliation job**
    - *Details*: scheduled job calls `getTransaction` for PROCESSING/stale withdrawals and on-ramps; updates ledger; raises admin queue entries.
    - *Files*: new `scripts/reconcile-payments.ts` or route; `src/server/payments/processing.ts`.
    - *Dependencies*: Steps 6, 10.

### Phase C — Durable media and scanning
12. **Storage adapter interface + S3 driver**
    - *Details*: `put`, `getSignedUploadUrl`, `getSignedDownloadUrl`, `delete`, `head`; local driver for dev; S3-compatible driver for production; env validation.
    - *Files*: `src/server/storage/index.ts` (split into adapters), `src/lib/media.ts`.
    - *Dependencies*: Phase A step 2.
13. **Signed direct-upload flow**
    - *Details*: request upload URL → client uploads directly → confirm action; keep server-action path for dev; reduce `serverActions.bodySizeLimit` after cutover.
    - *Files*: `src/server/actions/media.ts`, new upload route/action, `CampaignCreateModal.tsx`, `PortfolioMediaManager.tsx`.
    - *Dependencies*: Step 12.
14. **AV scan worker**
    - *Details*: `MediaAsset.scanStatus` transitions PENDING → CLEAN/INFECTED; scan provider call; quarantine; admin review; block campaign submission until CLEAN.
    - *Files*: new `src/server/media/scan.ts`, `scripts/scan-media.ts`, `src/server/actions/campaigns.ts`, admin media queue.
    - *Dependencies*: Step 2.
15. **Thumbnails/poster frames (optional hardening)**
    - *Details*: image thumbnails via `sharp`; video poster frames via worker/ffmpeg; store derivatives.
    - *Dependencies*: Steps 12–14.

### Phase D — Email/SMS delivery and account recovery
16. **Notification transport interface**
    - *Details*: `sendEmail`, `sendSms`; Resend + Termii adapters; template renderer; env validation; redacted logs.
    - *Files*: `src/lib/notifications.ts` (split), new `src/server/notifications/`.
    - *Dependencies*: D-33.
17. **Outbox worker**
    - *Details*: add delivery fields to `Notification` (`deliveryStatus`, `attempts`, `providerId`, `error`, `sentAt`); worker sends pending EMAIL/SMS rows with retry/backoff and idempotency.
    - *Files*: `prisma/schema.prisma`, `scripts/send-notifications.ts`, `src/lib/notifications.ts`.
    - *Dependencies*: Step 16.
18. **Templates and account flows**
    - *Details*: verification, password reset, email change, 2FA, wallet funded/withdrawn, moderation outcomes; password-reset token model + pages; resend verification.
    - *Files*: `src/server/actions/auth.ts`, `account.ts`, `src/app/(auth)/...`, `src/lib/notifications.ts`.
    - *Dependencies*: Step 17.
19. **Bounce/complaint webhooks**
    - *Details*: provider webhook route; mark notification failed/suppressed; update user email status.
    - *Dependencies*: Step 16.

### Phase E — Security, QA and staging
20. **CSP report-only**
    - *Details*: nonce/hash policy for scripts/styles, allow images/media/fonts/provider connect-src; report endpoint; collect violations; fix inline-script issues (theme init).
    - *Files*: `next.config.mjs`, `src/proxy.ts` or middleware, new report route.
    - *Dependencies*: D-36.
21. **CSP enforce + HSTS**
    - *Details*: enforce after a clean report window; add HSTS in production.
    - *Dependencies*: Step 20.
22. **ESLint baseline**
    - *Details*: install `eslint` + `eslint-config-next`; flat config; ignore build/upload/test artifacts; run and fix baseline; add `lint` script and CI.
    - *Files*: `package.json`, new `eslint.config.mjs`.
    - *Dependencies*: None.
23. **Accessibility scans**
    - *Details*: `@axe-core/playwright` on marketplace, profile, wallet, settings, campaign builder, admin queues; fix critical/serious; WCAG AA contrast both themes; screen-reader checklist.
    - *Files*: `e2e/a11y.spec.ts`, `playwright.config.ts`, token CSS.
    - *Dependencies*: D-37.
24. **Load/performance tests**
    - *Details*: k6/Artillery for marketplace listing, profile, wallet balance/transaction, webhook processing, upload confirm; define p95/throughput; fix N+1/ranking bottlenecks.
    - *Files*: new `load/` scenarios; `src/server/data/marketplace.ts` (pagination/ranking).
    - *Dependencies*: D-37.
25. **Staging rehearsal**
    - *Details*: provision staging DB/host; anonymize production-shaped data; run migrations/backfills, smokes, E2E, axe, load tests; verify provider sandbox.
    - *Files*: `scripts/backup-database.ts`, `prisma/migrations`, `playwright.config.ts`.
    - *Dependencies*: Phase A step 4.
26. **Pen-test remediation**
    - *Details*: scope auth, wallet, webhooks, upload, IDOR, XSS/CSRF, rate limits, dependency audit; fix findings; retest.
    - *Dependencies*: D-36.

### Phase F — Controlled release
27. **Feature flags and allowlists**
    - *Details*: env flags for wallet funding, withdrawals, marketplace requests, ad builder; advertiser allowlist; provider sandbox/production switch.
    - *Files*: new `src/lib/features.ts`, wallet/marketplace/builder actions.
    - *Dependencies*: Phases B–E.
28. **Monitoring and alerts**
    - *Details*: error tracking, webhook failure alerts, ledger clearing balance, pending withdrawals age, rate-limit spikes, scan failures.
    - *Dependencies*: Phase E.
29. **Staged rollout**
    - *Details*: staff → pilot advertisers → general availability; rollback plan; data backup.
    - *Dependencies*: Step 27.

---

## Relevant Files & Symbols

- `src/server/payments/types.ts` — provider contract; add `getTransaction`, idempotency, fee/quote types.
- `src/server/payments/yellowcard-provider.ts` — real adapter stub to replace.
- `src/server/payments/index.ts` — provider factory; env validation.
- `src/app/api/webhooks/[provider]/route.ts` — signature/event handling.
- `src/server/payments/processing.ts` — settlement/reversal; add provider reconciliation.
- `src/lib/wallet.ts` — `mockNgnPerUsdc`, `withdrawalFeeUsdc`, conversions.
- `src/server/actions/wallet.ts` — fund, quote, withdrawal request; move provider call behind approval.
- `src/server/actions/reconciliation.ts` — admin resolve actions; add approve/reject.
- `prisma/schema.prisma` — `FxQuote`, `AdvertiserWithdrawal`, `MediaAsset`, `Notification`, `ChannelSpec`.
- `src/server/storage/index.ts` — local driver; split into adapter interface + S3 driver.
- `src/server/actions/media.ts` — buffer upload; add signed direct upload/confirm.
- `src/server/data/channel-specs.ts` / `src/components/portal/CampaignCreateModal.tsx` — media scan gating.
- `src/lib/notifications.ts` — outbox/transport.
- `next.config.mjs`, `src/proxy.ts` — CSP/security headers.
- `playwright.config.ts`, `e2e/smoke.spec.ts` — axe/load additions.
- `package.json` — eslint, axe, load tools.

---

## Verification Plan

1. **Automated**
   - `npm run typecheck`
   - `npm test`
   - `npm run build`
   - `npm run test:e2e`
   - `npm run lint` (new)
   - Provider contract tests (fixtures/signatures/idempotency)
   - `npm run wallet:smoke`, `security:smoke`, `media:smoke`, `ledger:smoke`, `verify:phase1`
   - Staging: `npm run db:backup`, `npm run db:migrate`, `npm run verify:phase1`
   - Accessibility: axe scans pass with no critical/serious violations
   - Load: k6 thresholds pass
2. **Manual**
   - Yellow Card sandbox: all 10 tests from `phase-0/provider-evaluation.md`.
   - Fund → approve → payout → webhook reconciliation.
   - Rejected withdrawal reverses hold.
   - Infected file is quarantined and blocked from campaign submission.
   - Email/SMS delivery, bounce webhook, password reset end-to-end.
   - CSP report-only violations reviewed; enforce mode loads all pages.
   - Pen-test findings closed.
3. **Release gate**
   - Staging rehearsal complete; rollback tested; provider production credentials approved; finance sign-off.

---

## Context & Decisions Log

- **2026-11-26**: User asked what is needed to implement the nine remaining production blockers from `phase-6-qa-release.md`.
- **2026-11-26**: Earlier clarification prompt was interrupted by a server restart; the recommendations above are recorded as proposed defaults pending user sign-off.
- **2026-11-26**: No code changes made during planning.

## Key Decisions & Trade-offs

- **Contract layer before vendor credentials**: avoids rewrites; fixture tests can be written now.
- **Config-driven fees/FX/minimums**: unlocks implementation while Finance supplies final numbers; avoids hardcoded pricing.
- **Manual withdrawal approval**: highest control; slower payouts. Threshold auto-approval can be added later.
- **S3 + ClamAV**: portable and vendor-neutral; requires a scan worker/host.
- **Report-only CSP first**: avoids breaking Next/Tailwind/theme inline scripts; enforce after a clean window.
- **Dedicated staging**: necessary to catch migration and provider sandbox issues before production.

## Risks

| Risk | Mitigation |
|---|---|
| Yellow Card does not support external Polygon payouts for Nigerian entities | Contract pack + sandbox tests before adapter build |
| Fee/FX decisions arrive late | Config-driven placeholders; Phase B can proceed on interfaces |
| S3/ClamAV worker hosting unavailable | Cloudinary/VirusTotal fallback documented |
| CSP breaks inline theme/Next scripts | Report-only, nonce/hash, violation endpoint |
| Staging data contains PII | Anonymization script + access controls |
| Load tests expose ranking N+1 | SQL/materialized ranking as part of step 24 |
| Pen-test remediation extends timeline | Reserve buffer before GA |

## Effort Estimate (indicative)

| Phase | Effort |
|---|---|
| Phase A — vendor contracts | 2–4 weeks external lead time |
| Phase B — money rails | 4–6 weeks |
| Phase C — storage/scan | 2–3 weeks |
| Phase D — email/SMS | 2–3 weeks |
| Phase E — security/QA/staging | 3–5 weeks |
| Phase F — release | 1–2 weeks |
| **Total** | **~14–23 engineering weeks + vendor lead time** |
