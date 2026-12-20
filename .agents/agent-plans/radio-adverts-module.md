# Plan: Radio Adverts Module

**Status**: Done
**Date**: 2026-12-20
**Source of truth**: `doc/radio_adverts_schema.sql` (attached SQL; adapted to MySQL/Prisma with approval)
**Reference rate card**: `doc/PH Modified Advert Rate Card January 2026.pdf`

## Summary

Build the complete Radio Adverts module for ADVERS:

1. Add MySQL/Prisma models and a migration for the 10 radio pricing tables defined in `doc/radio_adverts_schema.sql`, seeded with the SQL seed data.
2. Add a central pricing engine and validation layer (no hardcoded prices, slots, surcharges, discounts or taxes) with a quote endpoint.
3. Add an admin module (`/admin/radio`) for CRUD of stations, categories/options, time slots, station-category availability, surcharges, volume discounts, tax settings, a rate matrix that preserves rate history (end-date old rate + insert new), and radio booking approvals.
4. Replace the FM Radio client-facing channel listing/detail with the new `RadioStation` catalog and a station booking form that live-quotes and submits a radio booking.
5. Persist each client booking as an existing `Campaign` (`channel = FM_RADIO`) plus a linked `RadioBooking` detail record. The booking starts **In Review**; admin approval moves it to **Approved** and auto-creates a pending invoice for the quoted grand total, enabling the client's existing campaign payment button (mock checkout).

## Scope

- **In-Scope**:
  - Prisma schema/migration + idempotent seed data for the 10 SQL tables and the approved `RadioBooking` booking detail model/status enum.
  - Admin CRUD for radio stations, ad categories, category options, time slots, station-category availability, surcharges, volume discounts and tax settings.
  - Admin rate matrix (station + category grid; rows = time slots for `TIMED` / single flat row for `FLAT`; columns = category options) with rate-change history flow.
  - Pricing/quote engine following the user's exact calculation order and rules.
  - `POST /api/radio/quote` endpoint matching the requested input shape.
  - Client FM radio station listing + station detail/booking page with live quote, FLAT slot-picker hiding, available-slot filtering and booking submission.
  - Radio booking lifecycle: client submits → `In Review`; admin approves/rejects; approval auto-creates pending invoice → client payment button enabled → existing mock payment action confirms and marks booking paid.
  - Admin moderation/bookings visibility and audit/activity/status-event logging.
  - Unit tests for pricing, slot resolution, validation and status flow.
- **Out-of-Scope**:
  - Real payment gateway integration; reuse the existing mock campaign invoice payment flow (`payCampaignInvoiceAction`) until a gateway is selected.
  - OCR/parsing of the PDF rate card; seed data comes from the SQL file's seed section.
  - Changes to non-radio channels, MediaInventory workflows, or existing generic quote flow for non-radio campaigns.
  - Overwriting/deleting historical rate rows; rate history must be append-only via `effective_to` end-dating.
  - New public/unauthenticated quote UI.

## User Decisions (Verbatim)

- Schema approval question: **"Approve full schema plan (Recommended)"** — adapt all 10 SQL tables to MySQL Prisma models, add migration + seed data, and include the linked `RadioBooking` model needed for the client booking flow.
- Booking storage/status question: **"Campaign + RadioBooking detail + status enum (Recommended)"** — add `RadioBooking` linked 1:1 to existing `Campaign`; add `RadioBookingStatus` (`IN_REVIEW`, `APPROVED`, `AWAITING_PAYMENT`, `PAID`, `CANCELLED`, `REJECTED`) and keep Campaign status in sync.
- FM radio listing question: **"Replace with new Radio Stations (Recommended)"** — for `FM_RADIO`, load stations from `radio_stations` on `/portal/channels/fm-radio` and show the new station detail/booking page; existing seeded MediaInventory FM_RADIO placeholders remain in DB but are no longer used for FM radio.
- Admin approval & payment question: **"Auto-create pending invoice from quoted total (Recommended)"** — store quoted breakdown on booking; admin approval sets Approved/Awaiting Payment and creates a PENDING Invoice for the grand total so the client's existing campaign invoice payment action/mock checkout works.

### Original User Requirements (must remain true)

- Never hardcode prices, slots, surcharges, discounts or tax rates; read them from tables.
- Never overwrite a rate. To change a price, set `effective_to` on the old row and insert a new row with a new `effective_from`.
- Resolve time slot from air date + air time. Weekdays are Mon–Fri, weekends are Sat–Sun. Handle the Night slot crossing midnight.
- Apply the alcohol rule before normal slot resolution.
- Only show slots that have an active `ad_rates` row for the chosen station and option. Hide slot picker for `FLAT` categories.
- Price calculation order:
  1. unit price from the lookup query at the bottom of the SQL file
  2. multiply by quantity
  3. add selected surcharges (percent of subtotal)
  4. subtract volume discount matching the subtotal
  5. add VAT 7.5% and NBC levy 1.5% read from `tax_settings`
  - Currency is NGN.
- Client booking flow: selected options from the FM details page make up a campaign booking; sent to admin; booking status becomes `In Review`; admin approval changes it to `Approved`; payment button is then enabled for the client to pay for the scheduled campaign.
- Ask before changing the schema (approval obtained above).

## Implementation Steps

### Phase 1: Data Model, Migration, Seed, and Shared Pricing Foundations

1. **Add Prisma models and MySQL migration**
   - *Files*: `prisma/schema.prisma`, new migration under `prisma/migrations/<timestamp>_radio_adverts/migration.sql`, new seed script `scripts/seed-radio-adverts.ts` (and optional `seed:radio` script in `package.json`), update `prisma/seed.ts` or call the new seed script idempotently.
   - *Models* (use Prisma PascalCase models with `@@map`/`@map` preserving the SQL snake_case table/column names; keep relations and indexes):
     - `RadioStation` (`radio_stations`): `id Int @id @default(autoincrement())`, `name`, `frequency?`, `city?`, `reachNote?`, `isActive @default(true)`, `createdAt`; unique `(name, frequency, city)`; relations to stationCategories, rates, alcoholRules, bookings.
     - `AdCategory` (`ad_categories`): `id`, `code @unique`, `name`, `unitLabel?`, `pricingMode` enum/string `TIMED|FLAT`, `sortOrder`, `isActive`; relation to options/stationCategories.
     - `AdCategoryOption` (`ad_category_options`): `id`, `categoryId` FK cascade, `code`, `label`, `valueFrom?`, `valueTo?`, `sortOrder`; unique `(categoryId, code)`.
     - `TimeSlot` (`time_slots`): `id`, `code @unique`, `name`, `dayType` `WEEKDAY|WEEKEND`, `startTime`, `endTime`, `tierLabel?`, `sortOrder`.
     - `StationCategory` (`station_categories`): composite PK `(stationId, categoryId)`, `isAvailable @default(true)`, FKs cascade.
     - `AdRate` (`ad_rates`): `id`, `stationId`, `optionId`, `timeSlotId?`, `price Decimal @db.Decimal(14,2)` with nonnegative validation in app/check, `currency String @db.Char(3) @default("NGN")`, `effectiveFrom DateTime @db.Date`, `effectiveTo DateTime? @db.Date`, `isActive @default(true)`; unique `(stationId, optionId, timeSlotId, effectiveFrom)`; index matching lookup `(stationId, optionId, timeSlotId, effectiveFrom)`.
     - `AlcoholRule` (`alcohol_rules`): `id`, `stationId?` (null = all stations), `windowStart`, `windowEnd`, `chargeAsSlotId` FK time_slots.
     - `Surcharge` (`surcharges`): `id`, `code @unique`, `name`, `percent Decimal @db.Decimal(5,2)`, `isActive @default(true)`.
     - `VolumeDiscount` (`volume_discounts`): `id`, `minAmount Decimal @db.Decimal(14,2)`, `maxAmount Decimal? @db.Decimal(14,2)`, `percent Decimal @db.Decimal(5,2)`.
     - `TaxSetting` (`tax_settings`): `code String @id @db.VarChar(20)` (`VAT`, `NBC_LEVY`), `percent Decimal @db.Decimal(5,2)`.
   - **Approved booking additions**:
     - `enum RadioBookingStatus { IN_REVIEW APPROVED AWAITING_PAYMENT PAID CANCELLED REJECTED }`.
     - `RadioBooking` model (e.g. `@@map("radio_bookings")`):
       - `id String @id @default(cuid())`, `campaignId String @unique` FK `Campaign` onDelete Cascade, `stationId Int`, `categoryId Int`, `optionId Int`, `timeSlotId Int?`, `airDate DateTime @db.Date`, `airTime String @db.VarChar(5)` (`HH:MM`), `quantity Int`, `isAlcoholic Boolean @default(false)`, `status RadioBookingStatus @default(IN_REVIEW)`, `rejectionReason String? @db.Text`.
       - Snapshot pricing/reference fields so later rate changes never alter an existing booking: `unitPrice Decimal @db.Decimal(14,2)`, `subtotal Decimal @db.Decimal(14,2)`, `surchargeTotal Decimal @db.Decimal(14,2)`, `discountPercent Decimal @db.Decimal(5,2)`, `discountAmount Decimal @db.Decimal(14,2)`, `vatPercent Decimal @db.Decimal(5,2)`, `vatAmount Decimal @db.Decimal(14,2)`, `levyPercent Decimal @db.Decimal(5,2)`, `levyAmount Decimal @db.Decimal(14,2)`, `grandTotal Decimal @db.Decimal(14,2)`, `currency String @db.Char(3) @default("NGN")`, `surchargesJson String @db.Text` (selected code/name/percent/amount snapshot), `rateSnapshotJson String? @db.Text` (optional active rate row metadata), `slotWasAlcoholOverride Boolean @default(false)`, `createdAt`, `updatedAt`.
       - Relations on `Campaign`: `radioBooking RadioBooking?`; add indexes on `status`, `stationId`, `airDate` as useful.
     - Consider Prisma enum mapping for `pricingMode`/`dayType` or keep strings with Zod validation; use enums if Prisma migrate cleanly supports MySQL, otherwise keep explicit strings/checks. Time values: use MySQL `TIME(0)` in migration and Prisma `DateTime @db.Time(0)` with canonical `HH:MM` UTC helpers; if Prisma validates `@db.Time(0)` unsupported on this connector, store canonical `String @db.VarChar(5)` while keeping the same API/domain semantics and note the deviation in the migration comment. Do not silently alter SQL column semantics/names.
   - *Seed*: seed exactly the SQL seed data: 4 stations (Cool FM 95.9 PH, Wazobia FM 94.1 PH, Nigeria Info 92.3 PH, Kids FM 101.7 PH), 12 categories, all category options, 5 time slots, alcohol rule (null station → EVENING, 20:00–23:59:59), 8 surcharges, 9 volume discount brackets, VAT 7.5 and NBC_LEVY 1.5, Cool FM SPOT rates and Cool FM NEWS_MENTION flat rate 50,000. Seed must be idempotent (upsert by unique keys; never overwrite historical prices on rerun). Also seed `StationCategory` availability rows for active categories where appropriate (at minimum all seeded categories available for Cool FM so the seeded rates are reachable; follow categories active in SQL; keep `station_categories` toggle controllable by admin).
   - *MySQL null-unique caveat*: SQL unique `(station_id, option_id, time_slot_id, effective_from)` allows multiple NULL `time_slot_id` rows in MySQL. Enforce flat-rate uniqueness/overlap in application transaction validation as well as the unique constraint.
   - *Dependencies*: None.

2. **Add pricing/time-slot domain library and validation schemas**
   - *Files*: `src/lib/radio-pricing.ts` (pure helpers), `src/lib/validations/radio.ts` (Zod schemas), optional `src/lib/radio-status.ts` (labels/transitions), tests under `src/lib/__tests__/radio-pricing.test.ts`.
   - *Pure functions*:
     - `parseTimeMinutes(value: "HH:MM" | "HH:MM:SS"): number` and `formatTimeMinutes`.
     - `resolveDayType(airDate)` — Mon–Fri `WEEKDAY`, Sat–Sun `WEEKEND` using calendar date from `air_date` (ISO day 1–5 vs 6–7).
     - `resolveRadioSlot({ airDate, airTime, timeSlots, alcoholRules, stationId, isAlcoholic })`:
       - Evaluate matching alcohol rule first: station rule (`stationId` exact or null all stations), `isAlcoholic = true`, time inside inclusive `[window_start, window_end]`, weekday only (`ISODOW <= 5`, matching SQL `EXTRACT(ISODOW) <= 5`), -> return `charge_as_slot` slot with `alcoholOverride: true`.
       - Otherwise find slot matching `dayType` and time: if `start <= end` match `airTime >= start && airTime < end`; if crosses midnight (`start > end`, e.g. NIGHT 22:00–05:00) match `airTime >= start || airTime < end`. Return null/`SLOT_UNAVAILABLE` if none.
       - Handle weekend all-day slot (`00:00`–`23:59`) cleanly at minute precision.
     - `selectEffectiveRate(rates, { stationId, optionId, slotId, airDate, isFlat })`: active rows only, `effectiveFrom <= airDate`, `effectiveTo == null || effectiveTo >= airDate`, matching `timeSlotId = slotId` or `timeSlotId IS NULL` for flat; latest `effectiveFrom` wins; no row = unavailable.
     - `calculateRadioQuote(...)`: exact decimal/BigInt math (NGN 2 decimals/kobo; no floats). Order exactly per requirement:
       1. `unitPrice * quantity` → subtotal
       2. sum selected active surcharge percents: `surchargeAmount = subtotal * sumPercent / 100`; add to subtotal
       3. find volume discount where post-surcharge total matches `min <= total` and `(max == null || total <= max)`, choose highest `min_amount` if boundaries overlap; subtract `total * percent / 100`
       4. read `VAT` and `NBC_LEVY` from `tax_settings`; add each as percent of discounted total; `grandTotal = discountedTotal + vatAmount + levyAmount`
       - Rounding: round each monetary component to 2 decimal places/kobo with deterministic half-up; return all amounts as decimal strings and integer minor units for DTOs. For legacy whole-Naira columns (`Campaign.budget`, `Invoice.amount`) use rounded whole Naira (`Math.round(grandTotal)`), and preserve exact minor units in `budgetMinor`/`amountMinor` where applicable.
     - Label/transition helpers: `radioBookingStatusLabel` (`IN_REVIEW: "In Review"`, `APPROVED: "Approved"`, `PAID: "Paid"`, etc.) and allowed transitions (`IN_REVIEW -> APPROVED|REJECTED|CANCELLED`, `APPROVED -> PAID|CANCELLED`, terminal states).
   - *Validation (`src/lib/validations/radio.ts`)*:
     - `radioQuoteSchema`: `station_id` positive int, `option_id` positive int, `quantity` int 1..1000, `air_date` valid date, `air_time` `HH:MM` (required as API contract; for FLAT the UI sends `00:00`), `is_alcoholic` boolean default false, `surcharge_codes` array of strings max 20 deduped.
     - Admin CRUD schemas: nonempty names/codes/labels, price `>= 0` max 2 decimals, percent bounds (`0–100` or permissive nonnegative as appropriate; reject NaN/negative), `min_amount >= 0`, `max_amount == null || max_amount >= min_amount`, no overlap in volume discount ranges (or define deterministic tier matching), time slot dayType enum, `HH:MM` time validation, unique checks friendly errors; matrix save schema includes `station_id`, `category_id`, `effective_from`, rows/cells with `option_id`, `time_slot_id|null`, `price|null`.
     - Booking schema: selected station/category/option/time slot/air date/air time/quantity/is_alcoholic/surcharge_codes; all server-recomputed.
   - *Dependencies*: Depends on Step 1 (Prisma types).

3. **Add server pricing/catalog data layer and quote API endpoint**
   - *Files*: `src/server/radio/pricing.ts` (DB-backed quote service + availability), `src/server/radio/catalog.ts` or `src/server/data/radio.ts` (client catalog & detail data loaders), `src/app/api/radio/quote/route.ts`.
   - *Quote service*: `quoteRadioAd(input)`:
     - Load station active; category active; station-category `isAvailable = true`; option belongs to category; load category `pricingMode`; FLAT = ignore slot requirement, lookup `timeSlotId: null`; TIMED = resolve slot from air date/time + time slots + alcohol rules, require active rate row for station/option/resolved slot/effective date.
     - Load active surcharges for requested codes (reject unknown/inactive code), volume discounts, tax settings (`VAT`, `NBC_LEVY`) from DB; never hardcode.
     - Return typed quote DTO: `unitPrice`, `quantity`, `subtotal`, `resolvedSlot` (`id`, `code`, `name`, `dayType`, `startTime`, `endTime`, `alcoholOverride`), `surcharges[]`, `discount` (`percent`, `amount`, `minAmount`, `maxAmount`), `taxes[]`/`vatPercent`/`vatAmount`/`levyPercent`/`levyAmount`, `totalBeforeTax`, `grandTotal`, `currency: "NGN"`, and an echo of lookup/effective date metadata useful for UI.
     - Error codes/messages: station/category/option inactive, slot unavailable, rate unavailable on requested effective date, invalid surcharge.
   - *Availability loader*: given `stationId`, `categoryId`/`optionId`, `effectiveDate`, return only time slots that have an active `ad_rates` row for the station + option (respect station/category availability, `isActive`, effective dates), plus flat pricing data for FLAT categories. The client uses this so the slot picker only shows available slots; FLAT hides it entirely.
   - *Quote route*: `POST /api/radio/quote`; require signed-in session (`getSession`; return 401 JSON if missing), apply `enforceRateLimit` (e.g. 120/min per user), parse `radioQuoteSchema`, call `quoteRadioAd`, return `NextResponse.json({ success: true, data: quote })` or 400/404/409 with `{ success: false, error }`. Match existing route style in `src/app/api/campaigns/route.ts`.
   - *Dependencies*: Depends on Steps 1–2.

### Phase 2: Admin Radio Module (CRUD, Rate Matrix, Bookings)

4. **Admin radio server actions**
   - *Files*: `src/server/actions/radio-admin.ts` (configuration CRUD + rate matrix), `src/server/actions/radio-bookings.ts` (approve/reject/cancel sync helpers).
   - Guard: use `requireAdmin()` / admin role check for configuration mutations (stations, categories, options, time slots, station-category availability, surcharges, discounts, taxes, rate matrix); use staff/admin check consistent with `src/server/actions/admin-campaigns.ts` for booking approvals/rejections. Return typed `{ success: true } | { success: false; error }`.
   - Implement actions with Zod validation, `prisma.$transaction`, audit log (`auditLog`), activity log where relevant, `revalidatePath` for `/admin/radio`, `/portal/channels/fm-radio`, `/admin/moderation`, `/portal/campaigns` paths:
     - Station: create/update/toggle `isActive`; block hard delete if referenced by rates/bookings (deactivate instead).
     - Category + options: create/update/toggle active/sortOrder; option create/update/delete only if unreferenced by rates/bookings; validate pricingMode/unitLabel.
     - Time slots: create/update/delete if unreferenced; validate times (`HH:MM`), dayType; allow crossing-midnight windows only for NIGHT where intended.
     - Station-category availability: toggle/create upsert `(stationId, categoryId, isAvailable)`.
     - Surcharges: create/update/toggle; validate percent >= 0 / <= 100 and code unique.
     - Volume discounts: create/update/delete; validate min/max/percent and non-overlap; match rule docs.
     - Tax settings: upsert by code (`VAT`, `NBC_LEVY`, allow additional configured codes but quote reads by code from table).
     - **Rate matrix save (`saveRadioRateMatrixAction`)**:
       - Inputs: station, category, `effective_from` date (default today), cells `{ optionId, timeSlotId | null, price: string | null }`.
       - Validate price >= 0 and <= Decimal(14,2); reject overlapping effective date ranges for same station/option/timeSlot (including flat null slot) inside transaction; use row locks/transaction to avoid races; handle unique conflicts with friendly error.
       - For each cell: unchanged -> no-op; new/changed price -> find current active rate covering effective date; if changing an existing active rate, end-date it (`effectiveTo = day before effectiveFrom`; if effectiveFrom is same as existing effectiveFrom reject overlap / do not overwrite) and insert new `AdRate` row with `effectiveFrom`; if no old row, insert. Blank cell -> end-date current active row at day before `effectiveFrom` (making it unavailable from that date) without deleting history.
       - Return count and details; never update existing price columns in place.
     - Booking actions in `radio-bookings.ts` (see Steps 7–8).
   - *Dependencies*: Depends on Steps 1–3.

5. **Admin UI: `/admin/radio` module + navigation**
   - *Files*: new `src/app/(admin)/admin/radio/page.tsx` (server component, `requireAdmin` for config tabs or `requireStaff` with admin-only mutations; fetch data), `RadioAdminClient.tsx`, subcomponents `RateMatrix.tsx`, `RadioBookingsClient.tsx`; update `src/app/(admin)/AdminShell.tsx` navigation (add "Radio Adverts" item with Radio icon, href `/admin/radio`; use existing active-nav tokens); update `src/app/(admin)/admin/inventory/page.tsx` Radio Stations tab/button to link to `/admin/radio`.
   - UI: daisyUI tabs/cards/tables/forms matching existing admin patterns (see `ChannelSpecsClient.tsx`), light/dark theme tokens, no hardcoded colours:
     - **Stations**: list + create/edit modal with name, frequency, city, reachNote, active; display categories enabled count.
     - **Categories & Options**: category list + create/edit; nested option rows per category (code, label, valueFrom/valueTo, sortOrder); pricingMode (`TIMED`/`FLAT`) and unit label.
     - **Time Slots**: list/create/edit/delete with code, name, dayType, start/end, tier label, sort order.
     - **Availability**: per station, toggle categories on/off (`station_categories`).
     - **Surcharges / Volume Discounts / Taxes**: editable tables/forms with active toggles and validation messages.
     - **Rate Matrix**: station + category selectors, effective date input, grid rows = time slots (TIMED) or one "Flat (all day)" row (FLAT) and columns = options; cells show current active price or blank; blank = unavailable; on save collect changes and show a confirmation/end-date-old-rate summary when any price changes (old → new, old row effective_to date, new effective_from), then call save action; show success/error.
     - **Bookings**: list `RadioBooking` records with filters by status (`IN_REVIEW`, `APPROVED`, `PAID`, `REJECTED`, `CANCELLED`), client/campaign info, station/category/option/slot/air date/time/quantity/alcohol/surcharges and full price breakdown, invoice status, Approve / Reject actions with reason prompt. Approve/reject call actions in Step 7; approved bookings display invoice/payment info.
   - Also extend `src/app/(admin)/admin/moderation/page.tsx` to include `radioBooking` relation on campaigns and `ModerationClient.tsx` to show a radio booking summary card + Approve/Reject buttons (using booking actions) instead of generic quote flow for radio bookings. Ensure generic campaign moderation behavior for non-radio remains unchanged.
   - *Dependencies*: Depends on Steps 1, 4.

### Phase 3: Client FM Radio Catalog, Station Booking, and Booking/Payment Lifecycle

6. **Replace FM Radio client catalog and station detail pages**
   - *Files*: `src/app/(portal)/portal/channels/[slug]/page.tsx`, new `RadioStationsClient.tsx` (or branch inside existing), `src/app/(portal)/portal/channels/[slug]/[partnerId]/page.tsx`, new `RadioStationBookingClient.tsx`, client data loaders in `src/server/data/radio.ts`.
   - For `channel.channelType === "FM_RADIO"`:
     - Category page loads active `RadioStation` records (name, frequency, city, reach note, count of active categories/available options if useful) and renders station cards with search/city filter; link to `/portal/channels/fm-radio/[stationId]`.
     - Station detail route validates numeric station id, loads station + active categories enabled via `station_categories` + options + time slots with active rates + active surcharges (and tax settings info if shown), renders `RadioStationBookingClient`. Return `notFound()` for inactive/missing station. Non-FM_RADIO routes keep existing `MediaInventory` partner behavior untouched.
   - *Booking form behavior*:
     - Station header (name, frequency, city, reach note).
     - Select category (only station-enabled active categories) → option (category options) → quantity.
     - **TIMED** category: show slot picker containing only time slots with active `ad_rates` rows for station/option (from availability loader); pick air date and air time; show resolved slot and warn/disable if chosen date/time resolves to a slot without an active rate; show alcohol override note when `is_alcoholic` + weekday 20:00–23:59:59 maps to EVENING. **FLAT** category: hide slot picker entirely; show flat rate note; air date still used for effective rate lookup; form sends `00:00` as air_time (or omit time UI).
     - Alcoholic brand checkbox (`is_alcoholic`) with explanatory copy; surcharge checkboxes from active surcharges table showing name + percent (multi-select); no hardcoded percentages.
     - Live quote panel calls `POST /api/radio/quote` when inputs change (debounced; handle loading/error) and shows unit price, quantity subtotal, resolved slot (including alcohol override marker), selected surcharges (each percent/amount), matching volume discount (percent/amount/range), VAT percent/amount, NBC levy percent/amount, grand total (NGN), effective rate date. Do not calculate authoritative totals client-side.
     - Submit button calls `createRadioBookingAction`; on success navigate to `/portal/campaigns/[campaignId]`; show booking submitted and status In Review. Require authenticated client session/clientId consistent with campaign creation.
   - *Dependencies*: Depends on Steps 2–3 (quote API/catalog) and Step 1.

7. **Client booking submission + admin approval/rejection actions**
   - *Files*: `src/server/actions/radio-bookings.ts`, extend `src/lib/campaign-status.ts` and tests, update `src/server/data/campaign-detail.ts` + `src/app/(portal)/portal/campaigns/[id]/CampaignDetailClient.tsx` + `src/app/(portal)/portal/campaigns/page.tsx` as needed.
   - `createRadioBookingAction(input)`:
     - Session required + clientId required; rate limit via `enforceRateLimit` (e.g. 20/hour/user); Zod validate.
     - Recompute quote server-side from live DB tables inside transaction (`quoteRadioAd` data loads); reject unavailable slot/rate/unknown surcharge; never trust client-supplied pricing.
     - Create `Campaign`: `campaignNumber`, `name` (e.g. `Radio Booking — ${station.name} (${category.name} ${option.label})`), `channel: FM_RADIO`, `status: CampaignStatus.UNDER_REVIEW`, `objective: "Radio advertisement booking"`, `targetLocation` (station city/name/frequency), `budget: Math.round(Number(grandTotal))`, `currency: "NGN"`, `budgetMinor` (grand total kobo BigInt), `duration` (e.g. `${quantity} × ${option.label} · ${airDate} ${airTime}`), `startDate`/`endDate` = airDate date, `productService`/`targetAudience` etc from station/category as appropriate, `channelConfigJson` JSON snapshot summary, `notes` optional, `userId: session.id`, `clientId: session.clientId`.
     - Create `RadioBooking` with all selected fields, resolved time slot (nullable for FLAT), alcohol override flag, stored quote breakdown and JSON snapshots, `status: IN_REVIEW`.
     - Create `CampaignStatusEvent` (`toStatus: UNDER_REVIEW`, note "Radio booking submitted for review."), `ActivityLog` (`RADIO_BOOKING_SUBMITTED`), optionally notify admin users; revalidate portal/admin paths; return `{ success: true, campaignId }`.
   - `approveRadioBookingAction(bookingId)` (staff/admin):
     - Verify booking exists and booking status `IN_REVIEW`; campaign status allows transition to `AWAITING_PAYMENT` (extend `CAMPAIGN_TRANSITIONS.UNDER_REVIEW` to include `AWAITING_PAYMENT`; keep existing tests passing).
     - Transaction: `RadioBooking.status = APPROVED`, `approvedAt` if added; `Campaign.status = AWAITING_PAYMENT`; create PENDING `Invoice` for `campaign.clientId` with `campaignId`, `userId`, `title: "Radio booking: ..."`, `amount` rounded whole Naira, `amountMinor` exact kobo BigInt if schema supports, `serviceType: "RADIO"`, `status: "PENDING"`, due date +3 days; create `CampaignStatusEvent` (`toStatus: AWAITING_PAYMENT`, note approval); create `AuditLog` (`RADIO_BOOKING_APPROVED`) and `ActivityLog`/`Notification` to client; revalidate paths.
   - `rejectRadioBookingAction(bookingId, reason)` (staff/admin): verify `IN_REVIEW`; transaction set booking `REJECTED`, campaign `REJECTED`, status event note reason, AuditLog/ActivityLog/Notification; revalidate paths. Reject invalid/empty reason.
   - `cancelRadioBookingSync` or update existing `cancelCampaignAction` in `src/server/actions/campaign-commerce.ts`: when cancelling a campaign with linked `radioBooking`, also set booking status `CANCELLED` in the same transaction (keep non-radio behavior unchanged).
   - Ensure `createRadioBookingAction` and admin approval actions guard against double-approval/duplicate invoice (idempotent status checks; use transaction; check existing pending/paid invoice).
   - *Dependencies*: Depends on Steps 1–4.

8. **Client campaign detail/payment integration and status labels**
   - *Files*: `src/server/data/campaign-detail.ts`, `src/app/(portal)/portal/campaigns/[id]/CampaignDetailClient.tsx`, `src/app/(portal)/portal/campaigns/page.tsx` (and data loader there), `src/server/actions/campaign-commerce.ts`, `src/lib/campaign-status.ts`.
   - Extend `CampaignDetailData` to include optional `radioBooking` summary + pricing breakdown (station name/frequency/city, category/option/code/label, resolved time slot name/window, air date/time, quantity, alcoholic flag, surcharges snapshot, subtotal, discount, VAT, NBC levy, grand total, booking status, rejection reason). Load relation in `getCampaignDetail`.
   - `CampaignDetailClient`:
     - If `radioBooking` exists, render a “Radio booking details” card with all selected options and stored quote breakdown instead of generic campaign brief/quote emphasis where appropriate.
     - Display booking status label: `IN_REVIEW` → **In Review**, `APPROVED` → **Approved**, `PAID` → **Paid**, etc. (use `radioBookingStatusLabel`; keep generic campaign status labels for non-radio).
     - Payment card: when booking `APPROVED` and latest invoice `PENDING` (created by approval), show/enable the existing Pay button (`payCampaignInvoiceAction(latestInvoice.id)`, label e.g. “Pay for scheduled campaign” with existing mock checkout behavior). Do not show enabled pay button before approval/invoice exists.
     - After payment, existing `payCampaignInvoiceAction` sets campaign `CONFIRMED`; extend its transaction to update linked `RadioBooking.status = PAID` (and status event note) so client admin sees paid; keep non-radio behavior unchanged.
   - Update portal campaigns list to reflect radio booking status label/badge (`In Review`/`Approved`/`Paid`) where `radioBooking` exists; keep generic statuses unchanged.
   - *Dependencies*: Depends on Step 7.

### Phase 4: Tests, Seed Verification, and Release Checks

9. **Tests and validation**
   - *Unit tests*: `src/lib/__tests__/radio-pricing.test.ts` (or adjacent) covering:
     - weekday/weekend slot resolution; midnight-crossing NIGHT slot (e.g. 23:00 and 02:00); weekend all-day; exact boundaries.
     - alcohol override before normal resolution (weekday 20:00–23:59:59 -> EVENING, weekend not overridden, non-alcoholic unaffected).
     - FLAT categories no slot requirement / flat rate lookup; TIMED missing slot/rate rejection.
     - effective-date rate lookup & historical row selection; never overwrite behavior helper tests.
     - calculation order and exact decimal rounding including quantity, multiple surcharges, volume discount bracket including boundaries, VAT/NBC levy from supplied tax settings (tests use fixture values, not production hardcoded values).
     - Zod validation: negative prices, overlap effective dates, unavailable slots, bad time strings, unknown/inactive surcharge codes.
     - status label/transition tests for `RadioBookingStatus` and extended `CAMPAIGN_TRANSITIONS`; existing `campaign-status.test.ts` must continue passing.
   - *Prisma checks*: `npx prisma validate`, `npx prisma migrate deploy`/migration check, run seed script against dev DB (backup first if appropriate).
   - *App checks*: `npm test`, `npm run typecheck`, `npx next build` (if TS 7 native OOM occurs on constrained machines, set `GOMAXPROCS=2 GOGC=20 GOMEMLIMIT=2500MiB` as the repo's current workaround).
   - *Manual flow verification*:
     - Admin CRUD for each entity; toggle category availability; matrix save new prices and verify old row `effective_to` set + new row inserted; attempt overlapping date/negative price rejected.
     - Client login → `/portal/channels/fm-radio` shows new stations; Cool FM -> SPOT -> 30 secs shows only time slots with active rates; quote for weekday morning matches seeded rate; alcoholic weekday 20:30 resolves to EVENING rate; FLAT News Mention hides slot picker and quotes 50,000 (with configured surcharge/discount/VAT/levy math shown); unavailable slot rejected.
     - Submit booking → campaign/booking status **In Review**; admin `/admin/radio` bookings + `/admin/moderation` show details; admin approves → status **Approved**, pending invoice created; client campaign detail shows enabled **Pay** button; click pay (mock) → **Paid** / campaign confirmed; reject path shows **Rejected** with reason; cancel path updates booking cancelled.
   - *Dependencies*: Depends on all implementation steps.

## Relevant Files & Symbols

- `doc/radio_adverts_schema.sql` — authoritative table definitions, seed data, alcohol rule, lookup query (adapt SQL types to MySQL/Prisma without changing semantics).
- `prisma/schema.prisma` — add `RadioStation`, `AdCategory`, `AdCategoryOption`, `TimeSlot`, `StationCategory`, `AdRate`, `AlcoholRule`, `Surcharge`, `VolumeDiscount`, `TaxSetting`, `RadioBooking`, `RadioBookingStatus`; add `Campaign.radioBooking` relation.
- `prisma/migrations/<timestamp>_radio_adverts/migration.sql` — MySQL DDL matching models/constraints/indexes.
- `scripts/seed-radio-adverts.ts` (and `package.json` `seed:radio` script) — idempotent seed from SQL data; reuse patterns from `prisma/seed.ts`.
- `src/lib/radio-pricing.ts` — pure slot resolution, effective rate selection, quote calculation, decimal/time helpers.
- `src/lib/radio-status.ts` / `src/lib/campaign-status.ts` — booking labels/transitions; extend `CAMPAIGN_TRANSITIONS.UNDER_REVIEW` to allow `AWAITING_PAYMENT`; preserve existing tests.
- `src/lib/validations/radio.ts` — Zod schemas for quote, booking, admin CRUD, rate matrix.
- `src/server/radio/pricing.ts` — DB-backed `quoteRadioAd`, availability loader; no hardcoded rates/percentages.
- `src/server/data/radio.ts` — client/admin data loaders for stations, categories/options, time slots, surcharges, bookings/catalog.
- `src/app/api/radio/quote/route.ts` — POST quote endpoint matching `{ station_id, option_id, quantity, air_date, air_time, is_alcoholic, surcharge_codes[] }`.
- `src/server/actions/radio-admin.ts` — admin CRUD + rate matrix save/history flow, transaction validation, audit logs/revalidation.
- `src/server/actions/radio-bookings.ts` — `createRadioBookingAction`, `approveRadioBookingAction`, `rejectRadioBookingAction`; sync with `Campaign`/`Invoice`/`Payment`.
- `src/server/actions/campaign-commerce.ts` — preserve existing `payCampaignInvoiceAction`; sync linked `RadioBooking.status = PAID`; update `cancelCampaignAction` to cancel linked booking.
- `src/app/(admin)/admin/radio/page.tsx`, `RadioAdminClient.tsx`, `RateMatrix.tsx`, `RadioBookingsClient.tsx` — admin module UI/tabs.
- `src/app/(admin)/AdminShell.tsx` — add Radio Adverts navigation item; `src/app/(admin)/admin/inventory/page.tsx` — link Radio Stations to new module.
- `src/app/(admin)/admin/moderation/page.tsx`, `ModerationClient.tsx` — include/display `radioBooking` details and approve/reject actions for radio campaigns.
- `src/app/(portal)/portal/channels/[slug]/page.tsx` + `RadioStationsClient.tsx` — FM_RADIO branch uses new radio stations; other channels unchanged.
- `src/app/(portal)/portal/channels/[slug]/[partnerId]/page.tsx` + `RadioStationBookingClient.tsx` — FM_RADIO station detail, slot/option/surcharge selectors, live quote, booking submit; other channels unchanged.
- `src/app/(portal)/portal/campaigns/[id]/CampaignDetailClient.tsx` + `src/server/data/campaign-detail.ts` + `src/app/(portal)/portal/campaigns/page.tsx` — radio booking summary, In Review/Approved/Paid labels, payment button after approval.
- `src/server/actions/campaigns.ts` (reference for campaign creation/auth/rate-limit/status events patterns), `src/server/actions/admin-campaigns.ts` (reference for staff moderation/quote/audit patterns), `src/app/api/campaigns/route.ts` (reference API route style), `src/lib/money.ts` (exact money helpers).
- `src/lib/__tests__/radio-pricing.test.ts` + extend status/validation tests; existing tests in `src/lib/__tests__/`.

## Verification Plan

1. **Automated Tests**:
   - `npx prisma validate`
   - `npx prisma migrate dev --name radio_adverts` / `npx prisma migrate deploy` (verify migration applies and schema matches source intent)
   - `npx tsx scripts/seed-radio-adverts.ts` (verify idempotent exit 0 and expected row counts)
   - `npm test`
   - `npm run typecheck`
   - `npx next build`
2. **Manual Verification**:
   - Admin logs in → `/admin/radio`: create/edit station, category/option, time slot, toggle station category, edit surcharges/discounts/taxes; verify validation errors for negative price/overlap.
   - Rate matrix: enter prices for Cool FM `SPOT` across slots/options; change a price with effective date; verify old row remains with `effective_to` and new row inserted; verify blank cell removes availability without deleting history; verify negative/overlapping dates rejected.
   - Client logs in → `/portal/channels/fm-radio`: new stations listed (replaces old placeholder partners); station detail shows station metadata; TIMED category hides unavailable slots and only lists slots with active `ad_rates`; FLAT category hides slot picker; live quote matches rate card math (unit × quantity, surcharge %, volume discount %, VAT 7.5%, NBC levy 1.5% from DB); alcoholic weekday 20:00–23:59:59 uses EVENING rate; submitting creates campaign/booking with **In Review** status.
   - Admin `/admin/radio` Bookings + `/admin/moderation` see booking details; Approve creates pending invoice and changes status to **Approved**; client `/portal/campaigns/[id]` shows details and enabled Pay button only after approval; mock payment marks invoice paid, booking **Paid**, campaign confirmed.
   - Reject and cancel paths update statuses/reasons and logs; no stale/duplicate invoice or payment on repeated clicks.
   - Verify both light and dark themes use existing theme tokens (no hardcoded colours) on new admin/client screens.

## Key Decisions & Trade-offs

- **Database naming/adaptation**: Preserve SQL table/column names via Prisma `@@map`/`@map` for clarity against the source SQL, while adapting types to MySQL (`Decimal(14,2)`, `@db.Date`, time fields via `TIME(0)`/canonical helpers; fallback note if Prisma connector rejects `@db.Time(0)`). Use app-level overlap validation in addition to unique constraints because MySQL allows multiple NULLs in unique keys (flat rows).
- **Booking model**: Link `RadioBooking` 1:1 to existing `Campaign` rather than a fully separate order system. This reuses existing campaign list/detail/auth/status-events/invoice/payment/ledger plumbing and keeps the radio-specific selection/pricing snapshot strongly typed.
- **Status flow**: Booking status is the client-facing radio status (`IN_REVIEW` → `APPROVED` → `PAID`, plus `REJECTED`/`CANCELLED`); the linked Campaign status stays in sync (`UNDER_REVIEW` → `AWAITING_PAYMENT` on approval → `CONFIRMED` after payment, `REJECTED`/`CANCELLED` accordingly). Generic campaign labels remain unchanged; radio UI uses booking labels (In Review / Approved).
- **Approval payment**: Approval atomically creates a PENDING invoice for the stored quoted grand total (rounded to legacy whole-Naira columns where required, with exact minor units preserved on booking/`amountMinor` where available). The client's existing `payCampaignInvoiceAction` mock payment flow is reused and extended to mark the booking PAID.
- **Never overwrite rates**: Price changes always end-date current active rate at `effectiveFrom - 1 day` and insert a new rate row; blanks end-date availability; historical rows are retained. Effective-date defaults to today and is selectable on the matrix save.
- **Slot/rate resolution**: Follow SQL lookup order exactly: alcohol override first (only if `is_alcoholic`, station rule matches exact or null station, weekday Mon–Fri, time within inclusive window), then normal day-type/time matching including midnight-crossing Night logic; effective active rate lookup uses effective date ranges. Flat rows use `time_slot_id IS NULL` and FLAT UI hides slot picker; quote contract keeps `air_time` required (UI sends `00:00` for flat).
- **Calculation semantics**: Surcharges apply to subtotal; volume discount selects highest matching `min_amount` bracket against post-surcharge total (deterministic boundary handling); VAT and NBC levy are read from `tax_settings` and applied to discounted total; exact Decimal/kobo math avoids floating point drift.
- **Client FM Radio replacement**: `/portal/channels/fm-radio` switches to `RadioStation` records only; legacy seeded MediaInventory FM radio rows stay in DB untouched for other records but are not exposed through FM radio routes. Other channels remain unchanged.
- **Payment gateway**: Use existing mock campaign invoice payment until a real gateway is selected; do not add a new provider.

## Context & Decisions Log

- **2026-12-20**: User requested Radio Adverts module using `doc/radio_adverts_schema.sql` as source of truth, with admin station/category/option/time-slot/rate management, price quote endpoint, validation, client FM station detail booking, admin approval flow, and payment button enabled after approval. User required asking before schema changes.
- **2026-12-20**: User answered schema adaptation question: **"Approve full schema plan (Recommended)"**.
- **2026-12-20**: User answered booking persistence/status question: **"Campaign + RadioBooking detail + status enum (Recommended)"**.
- **2026-12-20**: User answered FM radio listing question: **"Replace with new Radio Stations (Recommended)"**.
- **2026-12-20**: User answered admin approval/payment question: **"Auto-create pending invoice from quoted total (Recommended)"**.
- **2026-12-20**: Current app uses MySQL/Prisma; SQL is PostgreSQL-flavored and uses `SERIAL`/`TIME`/`NUMERIC`; adapt types while preserving table/column intent; existing campaign flow uses `CampaignStatus`, `Invoice`, `Payment`, `Quote`, `CampaignStatusEvent`, `AuditLog`, `ActivityLog`, and mock invoice payment (`payCampaignInvoiceAction`).
