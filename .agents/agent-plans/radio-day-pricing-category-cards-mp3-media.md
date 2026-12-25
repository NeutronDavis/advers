# Plan: Radio Day-Type Pricing, Category Cards & MP3 Booking Media

**Status**: Done

## Summary
Fix Live Appearance pricing so a "flat" radio category can carry separate Weekday and Weekend rates in the admin Rate Matrix, pricing engine, and client booking quote. Re-shape the FM radio portal flow so clicking a station shows all available categories as cards, and clicking a category opens a dedicated booking page for that category. Add an optional MP3-only media upload field to every radio booking, persist it on the booking, and surface it in admin bookings and campaign details.

Recommended strategy:
- Add a third `RadioPricingMode` value, `FLAT_BY_DAY`, and a nullable `dayType` column on `AdRate`. Seed `LIVE_APPEARANCE` to `FLAT_BY_DAY` and keep legacy `dayType = null` flat rates as fallback until day-specific rates are configured.
- Keep the existing station URL (`/portal/channels/fm-radio/[stationId]`) as the category-card landing page, and add a nested category booking route (`/portal/channels/fm-radio/[stationId]/[categoryCode]`).
- Store the optional MP3 on `RadioBooking.mediaAssetId` (relation to existing `MediaAsset`), upload through a dedicated MP3-validating server action, and mirror the URL into `Campaign.creativeAssetUrl` for existing campaign views.

## Scope
- **In-Scope**:
  - Admin `/admin/radio` Rate Matrix: Weekday/Weekend rows for `FLAT_BY_DAY` categories (specifically Live Appearance with 10M and 15M options).
  - Pricing/quotes/bookings: weekday vs weekend rate selection by air date for `FLAT_BY_DAY`; unchanged behavior for `TIMED` and single-price `FLAT`.
  - Portal `/portal/channels/fm-radio`: station page displays category cards; category card navigates to a category-specific booking page.
  - Optional single MP3 upload during radio booking submission, shown to admin and on the client campaign detail page.
  - Seed update for the Live Appearance category pricing mode.
- **Out-of-Scope**:
  - Changes to approval, invoicing, payment, or campaign status workflow.
  - Multiple audio files, replacing/removing audio after submission, audio trimming/transcoding/duration validation, or audio streaming infrastructure.
  - S3/Spaces migration; continue using existing local `public/uploads` storage.
  - Changes to other advertising channels or other radio categories' pricing models.

## Implementation Steps

### Phase 1: Schema, Validation & Pricing Domain

1. **Add day-type pricing and booking media fields to Prisma schema**
   - *Files*: `prisma/schema.prisma`
   - *Details*:
     - `enum RadioPricingMode`: add `FLAT_BY_DAY`.
     - `model AdRate`: add `dayType RadioDayType? @map("day_type")`; include `dayType` in the compound unique/index with `stationId`, `optionId`, `timeSlotId`, `effectiveFrom` (note MySQL NULL semantics already exist for `timeSlotId`; app-level checks remain authoritative).
     - `model RadioBooking`: add `mediaAssetId String? @map("media_asset_id")`, relation `mediaAsset MediaAsset? @relation(fields: [mediaAssetId], references: [id], onDelete: SetNull)`, and `@@index([mediaAssetId])`.
     - `model MediaAsset`: add back-relation `radioBookings RadioBooking[]`.
   - *Dependencies*: None.

2. **Extend radio validations and shared pricing helpers**
   - *Files*: `src/lib/validations/radio.ts`, `src/lib/radio-pricing.ts`
   - *Details*:
     - `radioCategorySchema.pricingMode`: allow `"TIMED" | "FLAT" | "FLAT_BY_DAY"`.
     - `rateMatrixSchema.cells`: add optional nullable `dayType: z.enum(["WEEKDAY", "WEEKEND"]).nullable().optional()`.
     - `createRadioBookingSchema`: add optional `media_asset_id: z.string().trim().min(1).optional()`.
     - In `radio-pricing.ts`:
       - Introduce shared `RadioPricingMode` type (`TIMED | FLAT | FLAT_BY_DAY`).
       - Add `dayType?: RadioDayType | null` to `RadioRateDefinition`; propagate it into `RadioQuoteResult.effectiveRate` and add optional `dayType` to quote context/result for UI display.
       - Update `selectEffectiveRadioRate` to accept optional `dayType`: for `FLAT_BY_DAY`, prefer the rate whose `dayType` matches the air date's `dayTypeForDate(airDate)`, allowing a legacy `dayType: null` row only when no day-specific row matches; for `FLAT`/`TIMED`, require `dayType: null`.
       - Keep calculation arithmetic/rounding unchanged.
   - *Dependencies*: Depends on Step 1.

3. **Update server pricing engine for `FLAT_BY_DAY`**
   - *Files*: `src/server/radio/pricing.ts`
   - *Details*:
     - Widen `RadioQuoteContext.category.pricingMode` union to include `FLAT_BY_DAY`.
     - Treat both `FLAT` and `FLAT_BY_DAY` as having no time-slot resolution; `isFlatByDay = category.pricingMode === "FLAT_BY_DAY"`.
     - For `FLAT_BY_DAY`, compute `dayTypeForDate(input.air_date)`, query rates with `timeSlotId: null` and `OR: [{ dayType }, { dayType: null }]` (legacy fallback), then pass `dayType` to `selectEffectiveRadioRate`.
     - For `FLAT`, query `timeSlotId: null, dayType: null`; for `TIMED`, keep existing slot resolution with `dayType: null`.
     - Include `dayType` in `context` and returned quote so the portal can show "Weekday rate"/"Weekend rate".
     - Update error text for flat-by-day missing-weekday/weekend rate if needed.
   - *Dependencies*: Depends on Step 2.

### Phase 2: Admin Rate Matrix & Seed

4. **Add day-type rows and validation to the admin Rate Matrix**
   - *Files*: `src/app/(admin)/admin/radio/RateMatrix.tsx`, `src/server/data/radio.ts`, `src/server/actions/radio-admin.ts`, `src/app/(admin)/admin/radio/RadioAdminClient.tsx`
   - *Details*:
     - Extend `RadioClientCategoryView`/`AdminRadioCategoryView.pricingMode` unions and `RadioClientRateView`/`AdminRadioRateView` with `dayType: "WEEKDAY" | "WEEKEND" | null`; map `rate.dayType` in `getRadioStationCatalogForClient` and `getAdminRadioData`.
     - In `RateMatrix.tsx`, define grid rows by mode:
       - `TIMED`: existing `timeSlots` rows (`timeSlotId` set, `dayType: null`).
       - `FLAT`: one `Flat (all day)` row (`timeSlotId: null`, `dayType: null`).
       - `FLAT_BY_DAY`: two rows — `Weekday (Mon–Fri)` and `Weekend (Sat–Sun)` with `timeSlotId: null`, `dayType: "WEEKDAY"` / `"WEEKEND"`.
     - Include `dayType` in cell keys, `currentActivePrice` filters, baseline/value maps, change labels, and payload cells.
     - Update `saveRadioRateMatrixAction`: validate per mode (FLAT requires null slot + null dayType; FLAT_BY_DAY requires null slot + non-null dayType; TIMED requires valid slot + null dayType); match/end-date/create active rows using `(stationId, optionId, timeSlotId, dayType, effectiveFrom)` so weekday and weekend histories are independent.
     - Add `FLAT_BY_DAY` option to the category pricing-mode dropdown in `RadioAdminClient.tsx` and update types/labels.
   - *Dependencies*: Depends on Steps 1–3.

5. **Update radio seed for Live Appearance**
   - *Files*: `scripts/seed-radio-adverts.ts`
   - *Details*:
     - Change `LIVE_APPEARANCE` category seed to `pricingMode: "FLAT_BY_DAY"` (keep 10M and 15M options).
     - Make the category upsert `update` sync `pricingMode` (and name/unitLabel/sortOrder/isActive) so re-running the seed on an existing database converts Live Appearance to `FLAT_BY_DAY`.
     - Do not invent default weekday/weekend prices; admin enters actual rates in the Rate Matrix. Existing legacy Live Appearance flat rates continue to price both days via fallback until day-specific rates are saved.
   - *Dependencies*: Parallel with Step 4.

### Phase 3: Portal Category Cards & Category Booking Page

6. **Build station category-card landing page**
   - *Files*: new `src/app/(portal)/portal/channels/[slug]/[partnerId]/RadioStationCategoriesClient.tsx`, `src/app/(portal)/portal/channels/[slug]/[partnerId]/page.tsx`, optionally helper in `src/server/data/radio.ts`
   - *Details*:
     - For `channel.channelType === "FM_RADIO"`, station page loads `getRadioStationCatalogForClient(stationId)` and renders `RadioStationCategoriesClient` (station header with name/frequency/city/reach note, back link to `/portal/channels/${channel.slug}`).
     - Render each available category as a card showing category name, unit label, option count/labels (e.g. 10 mins, 15 mins), and a concise price preview for the current date:
       - `TIMED`: "From ₦X" across active slots/options.
       - `FLAT`: single price per option.
       - `FLAT_BY_DAY`: Weekday and Weekend prices per option where configured.
     - Each card links to `/portal/channels/${channel.slug}/${station.station.id}/${category.code.toLowerCase()}`.
     - Reuse existing portal CSS variables/classes for visual consistency; non-radio channels keep `PartnerDetailClient` unchanged.
   - *Dependencies*: Depends on Step 1–3 data types.

7. **Add category-specific booking page and adapt booking form**
   - *Files*: new `src/app/(portal)/portal/channels/[slug]/[partnerId]/[category]/page.tsx`, `src/app/(portal)/portal/channels/[slug]/[partnerId]/RadioStationBookingClient.tsx`
   - *Details*:
     - New page validates authenticated user, `FM_RADIO` channel, positive station id, loads catalog, resolves `[category]` case-insensitively against `station.categories` by `code`; `notFound()` if missing/unavailable. Renders `RadioStationBookingClient` with the catalog and locked category (e.g. `categoryCode` prop).
     - Refactor `RadioStationBookingClient` so category is fixed from the route (remove the category `<select>`), show category header + "Back to categories" link.
     - Treat `FLAT_BY_DAY` like a no-slot category in slot/date logic (`isNoSlot = pricingMode === "FLAT" || pricingMode === "FLAT_BY_DAY"`); quote request sends `air_time: "00:00"`; display note that price depends on Weekday/Weekend of chosen air date; show `quote.dayType` (e.g. "Weekend rate") in quote summary.
     - Preserve all existing quantity, air date/time, alcohol, surcharges, notes, live quote, and submit behavior.
   - *Dependencies*: Depends on Step 6.

### Phase 4: Optional MP3 Booking Media

8. **Add MP3-only upload action and booking persistence**
   - *Files*: `src/lib/media.ts`, `src/server/actions/radio-bookings.ts`, `src/server/actions/radio-bookings.ts` (`createRadioBookingInput` usage), `src/app/(portal)/portal/channels/[slug]/[partnerId]/RadioStationBookingClient.tsx`
   - *Details*:
     - Add a small pure helper in `src/lib/media.ts` (e.g. `isMp3Upload(fileName, mimeType)` requiring `.mp3` extension and `audio/mpeg` MIME; optionally verify ID3/MPEG frame header after reading buffer).
     - Add `uploadRadioBookingAudioAction(formData)` (in `radio-bookings.ts` or `media.ts`) that requires an authenticated session, enforces rate limit, validates file non-empty, size `<= Number(process.env.MAX_MEDIA_BYTES ?? MAX_MEDIA_BYTES)`, MP3-only rule, stores via `saveUploadedFile`, creates `MediaAsset` with `ownerId`, `kind: "AUDIO"`, `mime: "audio/mpeg"`, `checksum`, `status: "VALIDATED"`, `scanStatus: "PENDING"`, returns `{ success, asset: { id, url, ... } }`. Reject other audio formats (WAV/OGG/MP4) with a clear message.
     - In `createRadioBookingAction`: if `data.media_asset_id` present, load asset and verify `ownerId === session.id`, `kind === "AUDIO"`, `mime === "audio/mpeg"`; reject with clear error otherwise. Inside transaction set `RadioBooking.mediaAssetId` and set campaign `creativeAssetUrl: asset.url`, `creativeAssetType: "MP3 Audio (audio/mpeg)"` (keep channelConfig quote unchanged).
     - In the booking client, add optional file input (`accept=".mp3,audio/mpeg"`), client-side type/size hint, selected filename/remove control, upload on submit before calling `createRadioBookingAction` with `media_asset_id`; keep the uploaded asset id if the booking call fails so retry does not re-upload; show errors in form error area.
   - *Dependencies*: Depends on Step 1 (schema) and Step 7 (category booking page).

9. **Surface submitted audio in admin and campaign detail views**
   - *Files*: `src/server/data/radio.ts`, `src/server/data/campaign-detail.ts`, `src/app/(admin)/admin/radio/RadioBookingsPanel.tsx`, `src/app/(portal)/portal/campaigns/[id]/CampaignDetailClient.tsx`
   - *Details*:
     - `getAdminRadioData` includes `radioBooking.mediaAsset` (`id`, `url`, `mime`, `bytes`); add to `AdminRadioBookingView` and render an `<audio controls>`/download link in `RadioBookingsPanel` when present.
     - `getCampaignDetail` includes `radioBooking.mediaAsset`; add to `CampaignDetailRadioBooking` and render audio playback/link in the radio booking card in `CampaignDetailClient`.
     - Keep existing fields/fallback when `mediaAsset` is null.
   - *Dependencies*: Depends on Step 8.

### Phase 5: Tests & Rollout

10. **Update tests and verify**
    - *Files*: `src/lib/__tests__/radio-pricing.test.ts`
    - *Details*:
      - Add unit tests for `selectEffectiveRadioRate` with `FLAT_BY_DAY`: weekday date selects weekday rate, weekend date selects weekend rate, legacy `dayType: null` fallback, effective-date history independent per day type, no cross-day leak.
      - Add quote/pricing test for `FLAT_BY_DAY` (no time slot, correct weekday/weekend unit price).
      - Add validation tests for `rateMatrixSchema` dayType cells and `radioCategorySchema` accepting `FLAT_BY_DAY`.
      - Add `isMp3Upload` tests for accepted `.mp3` + `audio/mpeg` and rejected `.wav`/wrong MIME.
    - *Dependencies*: Depends on Steps 2–9.

11. **Database/deployment rollout**
    - *Details*:
      - Run `npx prisma generate` and `npx prisma db push` (adds enum value, `AdRate.day_type`, `RadioBooking.media_asset_id`; non-destructive nullable columns).
      - Run `npm run seed:users-radio` (or upgrade seed) so `LIVE_APPEARANCE` becomes `FLAT_BY_DAY`.
      - In `/admin/radio` → Rate Matrix, select Live Appearance and set Weekday (Mon–Fri) and Weekend (Sat–Sun) prices for 10M and 15M effective from the chosen date.
      - Restart app after `npm run build`; if schema changes later, repeat `npx prisma db push`.
    - *Dependencies*: Depends on Step 10.

## Relevant Files & Symbols
- `prisma/schema.prisma`: `RadioPricingMode`, `AdRate`, `RadioBooking`, `MediaAsset`.
- `src/lib/validations/radio.ts`: `radioCategorySchema`, `rateMatrixSchema`, `createRadioBookingSchema`, `radioQuoteSchema`.
- `src/lib/radio-pricing.ts`: `RadioPricingMode` type (add), `RadioRateDefinition` (`dayType`), `selectEffectiveRadioRate`, `calculateRadioQuote`, `dayTypeForDate`.
- `src/server/radio/pricing.ts`: `priceRadioAd`, `RadioQuoteContext`, right-hand side rate query and slot logic.
- `src/server/actions/radio-admin.ts`: `saveRadioRateMatrixAction`, `saveRadioCategoryAction`, `dayBefore`, `normalizePriceString`.
- `src/server/data/radio.ts`: `RadioClientCategoryView`, `RadioClientRateView`, `AdminRadioCategoryView`, `AdminRadioRateView`, `AdminRadioBookingView`, `getRadioStationCatalogForClient`, `getAdminRadioData`.
- `src/app/(admin)/admin/radio/RateMatrix.tsx`: row generation, `cellKey`, `currentActivePrice`, matrix payload and labels.
- `src/app/(admin)/admin/radio/RadioAdminClient.tsx`: `EMPTY_CATEGORY`, category pricing mode select UI, type unions.
- `src/app/(admin)/admin/radio/RadioBookingsPanel.tsx`: render booking media.
- `scripts/seed-radio-adverts.ts`: category seed (`LIVE_APPEARANCE`), category upsert update.
- `src/app/(portal)/portal/channels/[slug]/page.tsx`: `RadioStationsClient` station list (keep link to station).
- `src/app/(portal)/portal/channels/[slug]/[partnerId]/page.tsx`: FM_RADIO station page -> new category cards view.
- `src/app/(portal)/portal/channels/[slug]/[partnerId]/RadioStationCategoriesClient.tsx` (new): category cards with price preview.
- `src/app/(portal)/portal/channels/[slug]/[partnerId]/[category]/page.tsx` (new): locked-category booking page.
- `src/app/(portal)/portal/channels/[slug]/[partnerId]/RadioStationBookingClient.tsx`: locked category form, `FLAT_BY_DAY` handling, MP3 upload UI.
- `src/app/api/radio/quote/route.ts`: uses `priceRadioAd`; verify response still includes quote data and dayType.
- `src/lib/media.ts`: add MP3 validation helper.
- `src/server/actions/radio-bookings.ts`: new `uploadRadioBookingAudioAction`, update `createRadioBookingAction`.
- `src/server/storage/index.ts`: reuse `saveUploadedFile` / `deleteUploadedFile`.
- `src/server/data/campaign-detail.ts`: include `radioBooking.mediaAsset`.
- `src/app/(portal)/portal/campaigns/[id]/CampaignDetailClient.tsx`: render radio booking audio.
- `src/lib/__tests__/radio-pricing.test.ts`: pricing/validation tests.

## Verification Plan
1. **Automated Tests**:
   - `npx prisma generate`
   - `npm test` (radio pricing/status/validation tests in `src/lib/__tests__/radio-pricing.test.ts`)
   - `npm run typecheck`
   - `npm run build`
2. **Manual Verification**:
   - Admin Rate Matrix: select Live Appearance; confirm table shows `Weekday (Mon–Fri)` and `Weekend (Sat–Sun)` rows with `10M` and `15M` columns; save distinct prices for both days; reload and confirm values persist; verify changing one day does not end-date the other day's rate; verify old rate rows retain history.
   - Portal: open `/portal/channels/fm-radio`, click a station -> see all available categories as cards (including Live Appearance with both options); click Live Appearance -> booking form is locked to that category with a back link to station categories; pick a weekday date vs weekend date on Live Appearance -> live quote uses the correct weekday/weekend price and shows the resolved day type; non-Live-Appearance categories retain existing timed/flat behavior.
   - Media: submit a radio booking without MP3 -> succeeds; submit with a valid `.mp3` -> succeeds; submit with `.wav`, `.ogg`, `.mp4`, or spoofed MIME -> rejected with clear error; verify oversized file is rejected; verify admin Bookings tab shows audio playback/download and `/portal/campaigns/[id]` shows the submitted audio; approve/pay flow remains unchanged.
   - Direct URL checks: unknown station/category or unavailable category returns 404; category route works on refresh.
   - Run seed on a clean DB (`npm run db:reset && npm run seed:users-radio`) and verify `LIVE_APPEARANCE` has `pricingMode = FLAT_BY_DAY`; then run seed again and confirm it updates existing category mode without creating duplicates.

## Context & Decisions Log
- **2026-12-25**: User requirement (verbatim): "At the admin app, the `/admin/radio` screen in the Rate Matrix tab. The Live Appearance(FLAT) category is not Flat totally, is has a price diffrent in Weekday and Weekend for it's bothe time slot"
- **2026-12-25**: User requirement (verbatim): "At the `/portal/channels/fm-radio` page are the list of the radio stations. To make things looks seamlessly siple for the users, when a radio station is clicked, it should display all the categorys in a card, and since some category have diffrent parameters this will be so nice, so doing this, when a category is cliked it should open another page showing the parameters belonging to that category for booking also note that each booking should have an optional field for media submission for the radio booking and they should be mp3 formart"
- **2026-12-25**: Decision: implement day-type pricing as a new selectable category pricing mode `FLAT_BY_DAY` (applies to Live Appearance by default, reusable for future flat categories with weekday/weekend prices) rather than overloading `TIMED` time slots.
- **2026-12-25**: Decision: keep Legacy `dayType = null` flat rates as fallback for `FLAT_BY_DAY` so existing Live Appearance prices continue to work until admin sets explicit weekday/weekend rates.
- **2026-12-25**: Decision: store one optional MP3 per booking via `RadioBooking.mediaAssetId`, upload through a dedicated validated action, and reuse existing local `public/uploads` storage.

## Key Decisions & Trade-offs
- **Pricing model**: New `FLAT_BY_DAY` mode + nullable `AdRate.dayType` keeps TIMED slot pricing untouched and avoids forcing Live Appearance through Morning/Afternoon/Evening/Night/WEEKEND slot selection during booking.
- **Rate lookup fallback**: Legacy null `dayType` fallback prevents breaking currently configured Live Appearance rates while allowing day-specific prices to take precedence once saved.
- **Portal routing**: Keep station URL as category listing and add nested `[category]` segment for booking; no modal-stacking, deep-linkable category pages, clear back navigation.
- **Media storage**: Reuse `MediaAsset` + existing local storage driver (no new bucket dependency); MP3-only validation enforced server-side, not just `accept` attribute. Single file per booking keeps scope small.
- **Campaign compatibility**: Mirroring MP3 URL into `Campaign.creativeAssetUrl` and `creativeAssetType` keeps existing campaign/detail/approval UI meaningful without redesigning campaign media handling.
