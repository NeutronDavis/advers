# Plan: Admin Campaign Controls, Paystack Checkout, Wallet UI Removal & Centralized Channels/Rates

**Status**: Completed (Paystack live activation pending credentials)

## Summary
Implement the follow-up requirements from `doc/ADVERS_Technical_Team_Development_Instructions.docx` (section 1 Advertiser Dashboard explicitly ignored), incorporating the agreed decisions:

1. **Admin campaign notifications + actions**:
   - Notify admins when an advertiser submits a campaign or radio booking.
   - Add **Approve** (before payment), **Suspend** (temporary stop), **Archive** (soft delete), and keep **Reject**.
   - Approve creates an invoice and moves the campaign to `AWAITING_PAYMENT`; the advertiser can then click the campaign and pay.
2. **Paystack-ready campaign payment**:
   - Keep campaign payment at the campaign detail level; initialize a Paystack transaction when the advertiser clicks Pay.
   - Since Paystack credentials are not available yet, implement the integration behind `PAYSTACK_SECRET_KEY`/env config with a graceful “payment gateway not configured yet” response; no real charge/mark-paid happens until credentials are added.
3. **Remove client wallet/payment UI** (but **keep AdBooster Earnings & Withdrawals**):
   - Delete client `/portal/wallet`, `/portal/billing`, wallet checkout/statement routes, wallet nav/button/links, and clean up client-facing wallet copy; keep campaign invoice payment card (Paystack).
   - Keep AdBooster `/booster/earnings`, withdrawals, and payment details intact.
4. **Centralized admin Channels & Rates module** (`/admin/channels`):
   - Build a unified admin area for channel registration/placements, upload specs, availability, and rate management across channels.
   - Billboards (LED digital and static) gain explicit fields: **billboard company name**, **location**, and **board dimension** when adding/managing a billboard in the selected billboard channel.
   - Keep existing channel-specific billing units for now (**defer per-24-hour normalization** per user decision); update existing `ratePerUnit`/`unitType` and show latest rates to advertisers before submission.
5. **Deferred**: section 1 Advertiser Dashboard requirements (campaign image upload/landscape, business URL, start/end date field changes, per-24h cost model). Not part of this plan.

## Scope
- **In-Scope**:
  - `Campaign.archivedAt` field + archive filters; admin actions/notifications; campaign approval before payment.
  - Admin alert notifications on campaign/radio-booking submission, surfaced in admin inbox/alerts.
  - Paystack payment adapter/initialization/webhook/callback flow ready for credentials; graceful unconfigured state.
  - Client wallet/payment route/nav/button removal (except campaign invoice payment card).
  - New `/admin/channels` module (navigation + route + client UI) for MediaInventory/MediaSlot/ChannelSpec management across channels; radio links/embeds existing `/admin/radio`.
  - `MediaInventory.dimension` field and billboard form/display fields: company name, location, dimension.
  - Advertiser rate visibility from admin-managed rates before campaign submission.
  - Tests + typecheck + build.
- **Out-of-Scope**:
  - Section 1 Advertiser Dashboard changes.
  - Per-24-hour rate normalization across all channels (explicitly deferred).
  - Removing AdBooster Earnings/Withdrawals, withdrawal actions, or booster payment details.
  - Removing internal admin finance/reconciliation wallet management or database wallet/payment tables (keep legacy/admin backend).
  - Full Paystack live activation (blocked on account/credentials; code ready with env vars).
  - Rebuilding AdBooster job/influencer marketplace pricing engines into 24h rates; existing job budgets/packages remain.
  - Hard deletion of campaigns (soft archive only).

## Implementation Steps

### Phase 1: Schema & Shared Campaign Lifecycle
1. **Add archive field and campaign lifecycle support**
   - *Files*: `prisma/schema.prisma`, `src/lib/campaign-status.ts`
   - *Details*:
     - Add `archivedAt DateTime? @map("archived_at")` to `Campaign` (nullable; soft archive).
     - Update status transitions:
       - Allow admin approval path (`SUBMITTED`/`UNDER_REVIEW`/`QUOTE_REQUIRED`/`AWAITING_APPROVAL` -> `AWAITING_PAYMENT` as needed for new approve action; verify `canTransitionCampaign` usage).
       - Allow `CONFIRMED -> ON_HOLD` and `ON_HOLD -> CONFIRMED` (in addition to existing `IN_PROGRESS <-> ON_HOLD`), so active campaigns can be suspended and resumed.
     - Keep `AWAITING_PAYMENT -> CONFIRMED` on payment success.
   - *Dependencies*: None.

2. **Add admin/creation notifications on submission**
   - *Files*: `src/server/actions/campaigns.ts`, `src/server/actions/radio-bookings.ts`, `src/server/actions/campaign-commerce.ts` (if draft submit does not already call actions), `src/lib/notifications.ts`
   - *Details*:
     - Helper to notify all `ADMIN` users (and optionally STAFF? doc says admin; choose ADMIN users) with `Notification` rows: event `CAMPAIGN_SUBMITTED` / `RADIO_BOOKING_SUBMITTED`, title `New campaign submitted`, body with campaign name/advertiser/channel, link `/admin/moderation/${campaign.id}`.
     - Call on `createCampaignAction`, `submitCampaignDraftAction`, and `createRadioBookingAction` (after transaction commits); avoid duplicate on unrelated quote/payment updates.
     - Surface admin notifications: pass unread admin notification count/data into `/admin/inbox` (new **Placement Alerts** tab/section listing `Notification` rows for current user with links to `/admin/moderation/[id]`, mark-read action optional) and/or AdminShell alert badge.
   - *Dependencies*: Parallel with Step 1.

3. **Add admin campaign management actions**
   - *Files*: `src/server/actions/admin-campaigns.ts` (or new `admin-campaign-management.ts`), `src/app/(admin)/admin/moderation/[id]/ModerationActions.tsx`, `src/app/(admin)/admin/moderation/[id]/page.tsx`, `src/app/(admin)/admin/moderation/ModerationClient.tsx`, `src/server/data/admin-moderation.ts`
   - *Details*:
     - **Approve** (`approveCampaignAction(campaignId, options?)`):
       - Authorize staff/admin; reject if archived/terminal; allow from submitted/under-review/quote-required/awaiting-approval states.
       - Determine amount: latest quote amount if a quote exists, else `campaign.budget`; create a `PENDING` invoice (`serviceType: "CAMPAIGN"`, due date +3 days) if no open invoice exists; set campaign status `AWAITING_PAYMENT`; create status event + audit/activity logs; notify advertiser with link to `/portal/campaigns/${id}`.
       - For radio bookings: existing `approveRadioBookingAction` already creates invoice/payment path; keep radio approve flow, and hide/route campaign Approve for radio bookings to avoid duplicate invoices.
     - **Suspend** (`suspendCampaignAction(campaignId, reason?)`):
       - Allowed from active `CONFIRMED`/`IN_PROGRESS`; set status `ON_HOLD`, record status event (`fromStatus` preserved), audit/activity log, notify advertiser.
       - Add **Resume** action (`resumeCampaignAction`) restoring `CONFIRMED` if `startDate` is in future else `IN_PROGRESS` (or `previousStatus` tracked via event/status; simplest based on dates).
     - **Archive (soft delete)** (`archiveCampaignAction(campaignId, reason?)`):
       - Set `archivedAt = new Date()` (do not hard delete); keep financial/audit records intact; audit log; notification to advertiser.
       - Exclude archived campaigns from default admin moderation lists, portal campaign lists/dashboard/reports and channel booking queries where appropriate; add an `Archived` filter/tab in moderation or show archived banner on detail route when `archivedAt` set (detail remains accessible).
     - **Reject**: keep existing `rejectCampaignAction`; expose from detail actions.
     - Update `ModerationActions.tsx` with Approve/Suspend/Resume/Archive/Reject controls and conditional visibility; refresh page after success.
     - Update `getAdminCampaignModerationDetail` / `getAdminCampaignModerationData` and portal campaign data queries to include/exclude archived appropriately.
   - *Dependencies*: Depends on Step 1–2.

### Phase 2: Paystack-Ready Campaign Payment
4. **Add Paystack provider + payment initialization/callback/webhook**
   - *Files*: new `src/server/payments/paystack.ts`, `src/server/payments/index.ts`, `src/server/actions/campaign-commerce.ts`, `src/app/api/webhooks/paystack/route.ts` (or existing webhook route), `src/app/api/payments/paystack/callback/route.ts` (or portal callback route), `.env.example`
   - *Details*:
     - Env vars: `PAYSTACK_SECRET_KEY`, `PAYSTACK_PUBLIC_KEY`, `PAYSTACK_CALLBACK_URL` (optional, default `${NEXTAUTH_URL}/api/payments/paystack/callback`), `PAYMENT_PROVIDER="paystack"` when ready; add placeholders to `.env.example`.
     - `paystack.ts`:
       - `initializeTransaction({ email, amountMinor/amountKobo, reference, callbackUrl, metadata })` -> POST `https://api.paystack.co/transaction/initialize` with `Authorization: Bearer PAYSTACK_SECRET_KEY`; return `authorization_url`/`access_code`.
       - `verifyTransaction(reference)` -> GET `https://api.paystack.co/transaction/verify/${reference}`.
       - `verifyWebhookSignature(rawBody, signatureHeader)` -> HMAC SHA512 with secret timing-safe compare (`x-paystack-signature`).
       - Throw clear `PaystackNotConfiguredError` when secret missing.
     - Replace direct mock `payCampaignInvoiceAction` with `initializeCampaignPaymentAction(invoiceId)`:
       - Verify session owns invoice/campaign; invoice must be `PENDING`/`OVERDUE`; campaign must be `AWAITING_PAYMENT`.
       - If Paystack not configured: return `{ success: false, error: "Paystack payment is not configured yet. Please try again later." }` (no invoice/campaign changes).
       - If configured: generate/store pending `Payment` row with reference `CAMP-${invoice.id}-${timestamp}` or stable invoice reference, `paymentMethod: "PAYSTACK"`, `status: "PENDING"`; call initialize; return `authorizationUrl` to client.
       - Shared `completeCampaignInvoicePayment({ invoiceId, reference, providerReference, metadata })` transaction (reused by callback + webhook, idempotent): create/update `Payment` SUCCESS, mark `Invoice PAID/paidAt`, campaign `CONFIRMED`, radio booking PAID if linked, status event, `LedgerEntry` HELD, activity log, notify advertiser.
     - Callback route verifies reference and calls shared completion, redirects to `/portal/campaigns/[id]?payment=success` (or `?payment=failed`); webhook route verifies signature, handles `charge.success`, calls shared completion; both idempotent.
     - Keep `PaymentProvider`/mock wallet provider intact for legacy/admin/onramp references; campaign payments use Paystack module. Remove mock immediate-paid behavior from campaign payment action so it never marks paid without gateway.
   - *Dependencies*: Depends on Step 3 (approval creates invoice).

5. **Update campaign payment UI**
   - *Files*: `src/app/(portal)/portal/campaigns/[id]/CampaignDetailClient.tsx`
   - *Details*:
     - Replace `payCampaignInvoiceAction` call with `initializeCampaignPaymentAction`; button label `Pay with Paystack` (or show pending/unavailable note when Paystack env not configured).
     - On success with `authorizationUrl`, redirect browser to Paystack checkout (`window.location.href`); on failure show clear error message.
     - Show payment status from invoice/payment; radio booking payment remains same card, now Paystack-backed.
   - *Dependencies*: Depends on Step 4.

### Phase 3: Remove Client Wallet/Payment UI (Keep AdBooster Earnings)
6. **Remove client wallet/billing pages and navigation**
   - *Files*: delete `src/app/(portal)/portal/wallet/` (page, WalletClient, checkout, statement), delete `src/app/(portal)/portal/billing/page.tsx`, update `src/app/(portal)/PortalShell.tsx`, `src/app/(portal)/portal/settings/SettingsClient.tsx`, support/settings/security copy references.
   - *Details*:
     - Remove `Wallet & payments` from `PortalShell` `manageNav` and `Wallet` icon import if unused.
     - Remove wallet/billing links from settings cards and any client-facing buttons/links (`AccountSummaryCards` is no longer rendered on dashboard but remove/stop exporting/using wallet link; audit `src/components/portal/overview/AccountSummaryCards.tsx`).
     - Update support FAQ/notification/2FA copy that references wallet/withdrawals to generic refund/security wording.
     - Remove/redirect legacy `/portal/wallet` and `/portal/billing` references to `/portal/dashboard` or 404; clean `payment processing` notifications that link to `/portal/wallet` to link to `/portal/campaigns` or remove.
     - Do **not** touch `/booster/earnings`, `BoosterShell` Earnings nav, `BoosterEarningsClient`, withdrawal actions, or booster payment details (explicit decision #4).
     - Keep admin `/admin/finance`, `/admin/reconciliation`, wallet/payment database tables/models and server actions for internal/finance/legacy use; only client/AdBooster-facing wallet/payment nav/pages/buttons are removed.
   - *Dependencies*: Depends on Step 5 (campaign payment UI moved to Paystack remains in campaign detail).

### Phase 4: Centralized Admin Channels & Rates + Billboard Fields
7. **Add billboard dimension field + channel schema/validation**
   - *Files*: `prisma/schema.prisma`, `src/lib/validations/channels.ts` (new or existing validation), `src/server/data/channels.ts`
   - *Details*:
     - Add `dimension String? @db.VarChar(100) @map("dimension")` to `MediaInventory` (used for billboard board dimension e.g. `14m x 8m`).
     - Keep `MediaInventory.vendorName` as the **billboard/media company name** (admin label "Billboard company name" for billboards; "Company / vendor name" otherwise), `locationDetails`/`city`/`state` as location, `screenSpecs`/`loopCapacity`/`availableSlots`/`ratePerUnit`/`unitType`/`status` as specs/rate/availability.
     - Add dimension to `MediaPartnerView`/channel data mapping and seed billboard dimensions (e.g. `18m x 6m`, `12m x 4m`, `14m x 8m`, `12m x 6m`).
     - Add validation schema for channel placement fields including billboard company name (`vendorName`), location (`locationDetails`, `city`, `state`), `dimension`, rate (`ratePerUnit` >= 0), unitType, capacity, status.
   - *Dependencies*: None.

8. **Create `/admin/channels` centralized admin module**
   - *Files*: new `src/server/data/admin-channels.ts`, new `src/server/actions/admin-channels.ts`, new `src/app/(admin)/admin/channels/page.tsx` + client component(s), update `src/app/(admin)/AdminShell.tsx` nav (`Channels & Rates` link `/admin/channels`; do not restore removed Channel Specs page).
   - *Details*:
     - AdminShell add a new **Channels & Rates** nav item (with existing icon e.g. `SlidersHorizontal`/`Layers`); keep removed modules removed.
     - `getAdminChannelsData()` returns:
       - Channel catalog (`CHANNEL_CATALOG` / `ChannelType`).
       - All `MediaInventory` rows with channel, company/vendor, location (details/city/state), dimension, specs, ratePerUnit/unitType, availableSlots/status.
       - `MediaSlot` rows.
       - `ChannelSpec` rows with fallback defaults from `DEFAULT_CHANNEL_SPECS` so admin can view/edit upload requirements per channel.
       - Radio summary/counts for FM_RADIO link to existing `/admin/radio`.
     - Server actions (admin/staff auth + audit logs + revalidate `/admin/channels`, `/portal/channels`, `/portal/explore`, `/portal/dashboard`, relevant channel pages):
       - `saveChannelInventoryAction`: create/update placement; fields vary by selected channel; for `DIGITAL_BILLBOARD`/`STATIC_BILLBOARD` require/display **Billboard company name**, **Location**, **Board dimension**; other channels show company name/location/specs/rate fields as applicable.
       - `archiveOrDeleteChannelInventoryAction`: delete/disable placement (guard if campaigns reference it; use status INACTIVE/deactivate).
       - `saveChannelSlotAction` / `deleteChannelSlotAction`: manage placement slots/availability/rate.
       - `saveChannelSpecAction` / `deleteChannelSpecAction`: manage upload/creative requirements per channel (fieldKey, label, inputType, required, mediaKind, accept, maxBytes, dimensions/duration, help, sort).
       - `updateChannelRateAction`: update `MediaInventory.ratePerUnit` / `unitType` and/or `MediaSlot.rate` (admin price management); immediate revalidation. Per-24h normalization deferred: keep existing `unitType` values (per_day = 24h where used, per_spot_30s, per_issue, per_episode, etc.).
     - Admin UI `/admin/channels`:
       - Channel tabs/cards for Digital Billboards, Static Billboards, FM Radio (link/manage existing `/admin/radio` station/category/rate matrix), Television, Newspapers, Podcasts, AdBoosters, Influencers.
       - For billboard channels: placement cards/table + Add/Edit Billboard form with fields: **Billboard company name**, **Location** (details/city/state), **Board dimension**, channel type (LED/static from tab), specs/loop capacity, rate + billing unit, available slots, status; image/creative upload requirements section from `ChannelSpec`.
       - For TV/Newspaper/Podcast: placement form with company name, location, specs, rate/unit, availability, upload specs.
       - For AdBoosters/Influencers: channel registration/upload specs management + link to existing admin Booster Jobs / Influencer Hub for operational pricing/budgets; do not invent a 24h rate model.
       - Rate/availability updates must feed advertiser-facing channel data immediately.
   - *Dependencies*: Depends on Step 7.

9. **Expose latest admin-managed rates to advertisers before submission**
   - *Files*: `src/server/data/channels.ts`, `src/app/(portal)/portal/channels/[slug]/ChannelPartnersClient.tsx`, `src/app/(portal)/portal/channels/[slug]/[partnerId]/PartnerDetailClient.tsx`, `src/components/portal/CampaignCreateModal.tsx`, `src/context/CampaignContext.tsx` (or modal data fetch), `src/server/actions/campaigns.ts`
   - *Details*:
     - Channel partner cards/detail already display `ratePerUnit`/`unitType`; add `dimension` display for billboards and ensure all data is server-fetched (no stale caching) after admin rate updates.
     - Campaign creation modal: when a channel/placement/inventory/slot is selected, fetch/show the latest applicable rate from server (`ratePerUnit` + `unitType`, slot rate if selected) in a read-only **Rate** summary/line before submission; do not require section 1 fields (image/business URL/etc. remain out of scope).
     - Add server helper/action to load current inventory/slot rates by channel (avoid trusting client prices); on campaign submit store the applicable rate snapshot/derived budget or validate; if existing budget input remains, show estimated/current rate alongside it. Revalidate modal data after admin changes.
     - Revalidate portal paths from admin channels actions.
   - *Dependencies*: Depends on Step 8.

### Phase 5: Verification
10. **Automated checks**
    - *Details*:
      - `npx prisma generate && npx prisma db push` (adds `Campaign.archivedAt`, `MediaInventory.dimension`)
      - `npx tsc --noEmit`
      - `npm test` (add unit tests for archive/status transitions and rate/channel validation where practical)
      - `npm run build`
    - *Dependencies*: Depends on Steps 1–9.

11. **Manual verification**
    - *Details*:
      - **Notifications/actions**: submit a campaign/radio booking → admin receives alert/inbox item linking to moderation detail; admin Approve creates invoice and moves campaign to AWAITING_PAYMENT; Suspend/Resume works for active campaign; Archive (soft) hides from default lists but preserves DB/financial/audit records; Reject works.
      - **Paystack**: without `PAYSTACK_SECRET_KEY`, clicking Pay shows clear gateway-not-configured message and does not mark invoice paid; with test keys (when available), initializes checkout, callback/webhook marks invoice PAID/campaign CONFIRMED/radio PAID exactly once.
      - **Wallet removal**: client sidebar/settings has no Wallet & payments link or wallet pages/routes; `/portal/wallet` and `/portal/billing` no longer reachable; campaign detail still has invoice + Pay with Paystack button; AdBooster Earnings & Withdrawals navigation/page/withdrawal flow remains intact.
      - **Channels & Rates**: `/admin/channels` accessible from sidebar; add/edit Digital LED and Static Billboard with company name, location, dimension, rate/unit, slots, upload specs; values display on portal channel/partner pages and campaign create rate preview; update rate in admin reflects on advertiser pages/modal after revalidation; TV/Newspaper/Podcast placement management works; FM radio links/manages `/admin/radio`; AdBoosters/Influencers channel specs/links present; removed modules remain absent.
    - *Dependencies*: Depends on Step 10.

## Relevant Files & Symbols
- `prisma/schema.prisma`: `Campaign.archivedAt`, `MediaInventory.dimension`, relations used by archive/delete checks.
- `src/lib/campaign-status.ts`: status transitions/labels (`ON_HOLD` suspend/resume).
- `src/server/actions/campaigns.ts`: notify admins on create/submit; archived filters; rate snapshot/validation.
- `src/server/actions/radio-bookings.ts`: notify admins on radio booking creation.
- `src/server/actions/admin-campaigns.ts`: approve/suspend/resume/archive/reject actions + audit/status events/notifications.
- `src/app/(admin)/admin/moderation/[id]/ModerationActions.tsx`, `src/app/(admin)/admin/moderation/[id]/page.tsx`, `src/server/data/admin-moderation.ts`, `src/app/(admin)/admin/moderation/ModerationClient.tsx`: actions UI + archived handling.
- `src/app/(admin)/admin/inbox/page.tsx` + `InboxClient.tsx` / `src/lib/notifications.ts`: admin placement alert notifications (or AdminShell alert badge).
- `src/server/payments/paystack.ts` (new), `src/server/payments/index.ts`, `src/server/actions/campaign-commerce.ts`, new Paystack callback/webhook routes, `.env.example`: Paystack initialization/verification/webhook + shared payment completion.
- `src/app/(portal)/portal/campaigns/[id]/CampaignDetailClient.tsx`: Pay with Paystack + status UI.
- Delete: `src/app/(portal)/portal/wallet/`, `src/app/(portal)/portal/billing/page.tsx`; update `src/app/(portal)/PortalShell.tsx`, `src/app/(portal)/portal/settings/SettingsClient.tsx`, support/security/notification copy.
- `src/app/booster/BoosterShell.tsx`, `src/app/booster/earnings/*`, `src/server/actions/finance.ts`: keep AdBooster Earnings/Withdrawals unchanged.
- `src/server/data/admin-channels.ts` (new), `src/server/actions/admin-channels.ts` (new), `src/app/(admin)/admin/channels/page.tsx` + client components (new), `src/app/(admin)/AdminShell.tsx` (new nav item).
- `src/lib/validations/channels.ts` (new/update), `src/server/data/channels.ts`, `src/app/(portal)/portal/channels/[slug]/ChannelPartnersClient.tsx`, `.../[partnerId]/PartnerDetailClient.tsx`, `src/components/portal/CampaignCreateModal.tsx`: billboard dimension/company/location display + rate visibility.
- `scripts/seed.ts` or seed files: add billboard dimensions to seeded MediaInventory rows if appropriate.
- `src/lib/__tests__/`: add status/transition and channel validation tests.

## Verification Plan
1. **Automated Tests**:
   - `npx prisma generate`
   - `npx prisma db push`
   - `npx tsc --noEmit`
   - `npm test`
   - `npm run build`
2. **Manual Verification**:
   - Admin submit notifications appear and link to moderation detail.
   - Approve-before-payment invoice + Pay button/Paystack unconfigured/config path works; suspend/archive/reject/resume transitions + audit/notifications work.
   - Client wallet/billing pages/nav gone; AdBooster earnings/withdrawals preserved; campaign payment remains.
   - `/admin/channels` CRUD for billboards (company/location/dimension/rate), TV/press/podcast, upload specs, radio link, AdBooster/Influencer links; rates reflect on advertiser pages/form before submit.

## Context & Decisions Log
- **2026-12-30**: User instructed: read `doc/ADVERS_Technical_Team_Development_Instructions.docx`; ignore only **1. Advertiser Dashboard**.
- **2026-12-30**: User answers to planning questions (verbatim):
  1. "Admin approve before payment"
  2. "Campaign delete should be soft archive"
  3. "ignore this for now" (per-24-hour pricing normalization deferred; keep existing channel-specific units)
  4. "Dont remove the Ernings & Withdrawals for the AdBooster"
  5. "when the campaign is approved by the admin, the client can click on the campaign and make payment, a paystack payment gatway will be initialized, but currently we dont have paystack account yet so we will wait"
  6. "yes, introduce them" (introduce consolidated admin Channels & Rates module)
- **2026-12-30**: User update (verbatim): "when adding a billboard into the selected billbord chanael either static or led billboard, they shuld be a billboard company name , location, dimention of the bord"
- **2026-12-30**: Decision: use existing `CampaignStatus.ON_HOLD` for Suspend with Resume action; use `Campaign.archivedAt` soft archive instead of hard deletion; keep existing MediaInventory `vendorName` as company name and add explicit `dimension`.
- **2026-12-30**: Decision: do not restore removed Channel Specs/old Inventory Directory pages; create a new consolidated `/admin/channels` module with channel-specific forms plus upload specs and rates; radio deep management stays at existing `/admin/radio` linked from the hub.
- **2026-12-30**: Decision: Paystack adapter is built/integrated behind env vars now; without credentials it returns a friendly unconfigured error and never marks invoices paid, while existing mock wallet provider remains for legacy/admin internal flows.

## Key Decisions & Trade-offs
- **Approve before payment**: admin Approve sets campaign to `AWAITING_PAYMENT` and creates invoice using latest quote amount (fallback campaign budget); client pays from campaign detail via Paystack; no auto-activation without payment.
- **Soft archive**: preserves invoices/quotes/ledgers/media/audit history; default lists exclude archived; archived detail remains viewable with banner.
- **Wallet removal boundary**: remove client wallet/billing/checkout routes/nav/buttons, but preserve campaign payment card and AdBooster Earnings/Withdrawals/backend finance as explicitly requested.
- **Deferred pricing normalization**: keep existing `unitType` model (`per_day` etc.) and admin-editable `ratePerUnit`/slot rates; billboard default rate label can be per 24h (`per_day`).
- **Channel architecture**: new hub handles non-radio inventory/slots/upload specs/rates centrally; radio continues to leverage mature station/category/slot/rate matrix; AdBooster/Influencer operational workflows remain separate but discoverable through hub.
