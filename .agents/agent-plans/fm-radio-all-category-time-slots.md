# Plan: FM Radio All Time Slots + Remove Air Time

**Status**: Done

## Summary
The FM radio category booking page currently hides time slots whose `dayType` (WEEKDAY/WEEKEND) does not match the selected air date's day type. Because the default air date is tomorrow (a weekend when this was reported), only the `Weekend` slot was rendered even when weekday slots had active rates for the selected option (e.g. `/portal/channels/fm-radio/1/hype`).

Additionally, the Air time field is being removed entirely. The advertiser selects the **air date** and the **time slot** (Morning, Afternoon, Evening, Night, Weekend, etc.); the radio station/service provider will communicate the exact broadcast time later.

Fix:
- Show **all** time slots that have an active rate for the currently selected option on the selected air date, regardless of `slot.dayType`.
- Label each slot with its Weekday/Weekend day type and allow selecting **any** displayed slot.
- Send the selected slot (`time_slot_id`) with quote and booking requests; the server prices/books that slot directly.
- Remove `air_time` from the booking UI, request schemas, quote/booking actions, and displays. Keep the `RadioBooking.airTime` database column nullable for historical records; new bookings leave it empty.

## Scope
- **In-Scope**:
  - `TIMED` radio categories: display all time slots with an active rate for selected option/date and allow any slot selection.
  - Quote API, booking validation, and booking creation accept/require `time_slot_id` for timed categories.
  - Server pricing uses the selected slot; no slot resolution from air time/day type.
  - Remove Air time input/state/payload from `RadioStationBookingClient.tsx`.
  - Make `RadioBooking.airTime` nullable and update admin/client/moderation displays to gracefully show date-only / "Time provided by station".
  - Remove time-based alcohol-rule auto-override from pricing (cannot evaluate without air time); keep `isAlcoholic` checkbox/flag as booking metadata for station compliance.
  - UI shows Weekday/Weekend badges on every slot and reflects selected slot pricing in the live quote.
- **Out-of-Scope**:
  - `FLAT` and `FLAT_BY_DAY` category behavior (they do not use slots).
  - Admin Rate Matrix changes.
  - Removing `airTime` column from DB or deleting historical values.
  - Changing effective-date rate logic or air date selection.
  - Auto-changing air date from slot selection.
  - Introducing a "station confirms air time" workflow/status (only display wording changes).

## Implementation Steps

### Phase 1: Schema, Validation & Pricing Domain
1. **Make `RadioBooking.airTime` nullable**
   - *Files*: `prisma/schema.prisma`, migration files if using migrations
   - *Details*:
     - Change `airTime String @db.VarChar(5) @map("air_time")` to `airTime String? @db.VarChar(5) @map("air_time")`.
     - If keeping a migration history, create a migration adding `ALTER TABLE radio_bookings MODIFY air_time VARCHAR(5) NULL`; otherwise `npx prisma db push` / `npx prisma generate`.
     - Do not drop the column; old bookings keep any stored values.
   - *Dependencies*: None.

2. **Update radio request validation**
   - *Files*: `src/lib/validations/radio.ts`
   - *Details*:
     - Add `time_slot_id: z.coerce.number().int().positive("Choose a valid time slot.").optional()` to `radioQuoteSchema` (inherited by `createRadioBookingSchema`).
     - Remove `air_time` from `radioQuoteSchema` (and therefore booking creation). Keep `timeSchema` for time-slot admin validation.
     - Flat/FLAT_BY_DAY requests omit `time_slot_id`.
   - *Dependencies*: None.

3. **Price timed categories from the selected slot**
   - *Files*: `src/server/radio/pricing.ts`, `src/lib/radio-pricing.ts`
   - *Details*:
     - For `TIMED` categories:
       - Load `timeSlot` definitions; require `input.time_slot_id`; if missing or unknown throw `RadioPricingError("Choose a valid time slot.", "SLOT_UNAVAILABLE", ...)`.
       - Set `resolvedSlot = { slot: selectedSlot, alcoholOverride: false }` directly (no `resolveRadioSlot` call, no air-time parsing).
       - Stop fetching/applying `alcoholRule` in `priceRadioAd`; keep `isAlcoholic` stored on booking as metadata. `slotWasAlcoholOverride` remains false for new bookings.
       - Rates fetched by `resolvedSlot.slot.id` with `dayType: null`; effective-date filtering still uses `air_date`.
       - `quote.resolvedSlot`/`context.timeSlot` reflect the chosen slot's name/window/dayType.
     - Keep helper exports (`resolveRadioSlot`, `parseTimeMinutes`, etc.) for existing pure tests/legacy use unless removal is cleaner; no longer called by booking pricing.
   - *Dependencies*: Depends on Step 2.

### Phase 2: Portal Booking UI
4. **Show all rated slots and let any be selected**
   - *Files*: `src/app/(portal)/portal/channels/[slug]/[partnerId]/RadioStationBookingClient.tsx`
   - *Details*:
     - Remove `if (slot.dayType !== dayType) return false;` from `availableSlots`; include every `station.timeSlots` entry with an active rate for selected `option.id` effective on `airDate`.
     - Selection default: keep current `selectedSlotId` if still available; otherwise prefer first slot matching air date day type, else first displayed slot.
     - Render each slot card with a day-type badge (`Weekday` / `Weekend`) alongside name/window/tier/price.
     - Clicking any slot sets `selectedSlotId` and clears `formError`; `handleSlotSelect(slot.id)` no longer sets air time.
     - Update section helper copy: all slots with active rates are shown; selecting a slot uses that slot's rate.
   - *Dependencies*: Depends on Step 3 types.

5. **Remove Air time UI and send `time_slot_id`**
   - *Files*: `src/app/(portal)/portal/channels/[slug]/[partnerId]/RadioStationBookingClient.tsx`
   - *Details*:
     - Remove `airTime` state, the `<input type="time">` label/input, the `!airTime` quote guard, and `airTime` from quote effect dependencies.
     - Quote request body: omit `air_time`; add `time_slot_id: isNoSlot ? undefined : selectedSlot ? selectedSlot.id : undefined`; include selected slot dependency so slot changes re-quote.
     - Booking action payload: omit `air_time`; add optional `time_slot_id` for timed categories.
     - Remove/update submit-time message referencing air time; keep quote-error/form-error handling when no slot is selected.
     - Render selected slot summary without air time.
   - *Dependencies*: Depends on Steps 2–4.

### Phase 3: Booking Persistence & Display Updates
6. **Update booking creation to omit air time**
   - *Files*: `src/server/actions/radio-bookings.ts`
   - *Details*:
     - `createRadioBookingAction`: remove `air_time` usages:
       - `duration`: `${quantity} × ${option.label} · ${air_date}`
       - default notes: `Radio booking submitted for {station} on {air_date}.`
       - `channelConfigJson`: remove `airTime`
       - `RadioBooking.create`: omit `airTime` (leave null)
       - `ActivityLog` metadata: remove `airTime`
     - Keep slot id / rate snapshot / pricing logic.
   - *Dependencies*: Depends on Steps 2–3.

7. **Update admin/portal/moderation views for nullable air time**
   - *Files*: `src/server/data/radio.ts`, `src/server/data/campaign-detail.ts`, `src/app/(admin)/admin/radio/RadioBookingsPanel.tsx`, `src/app/(admin)/admin/moderation/page.tsx`, `src/app/(admin)/admin/moderation/ModerationClient.tsx`, `src/app/(portal)/portal/campaigns/[id]/CampaignDetailClient.tsx`
   - *Details*:
     - Change `airTime` view types from `string` to `string | null`; map `booking.airTime ?? null`.
     - Displays: show date only when `airTime` is null; when present show `date at time` for historical bookings. For admin booking schedule show `Air time: Provided by station` (or similar) when null.
     - Ensure moderation page mapping/client types accept null.
   - *Dependencies*: Parallel with Step 6.

### Phase 4: Tests & Verification
8. **Update and add unit tests**
   - *Files*: `src/lib/__tests__/radio-pricing.test.ts`
   - *Details*:
     - Update `radioQuoteSchema` tests: no `air_time` required; valid payload without `air_time`; accept `time_slot_id`; reject non-positive `time_slot_id`; keep negative price/bad time-slot validation tests for admin `timeSchema` paths.
     - Update `createRadioBookingSchema` test payload to omit `air_time` and include `time_slot_id` where applicable.
     - Keep existing pure `resolveRadioSlot`/alcohol tests if helpers remain; they don't affect booking flow.
   - *Dependencies*: Depends on Steps 1–7.

9. **Run checks and manual verification**
   - *Details*:
     - Automated: `npx prisma generate`, `npm test`, `npx tsc --noEmit`, `npm run build`.
     - Manual:
       - `/portal/channels/fm-radio/1/hype`: all slots with active rates for selected option display on a weekend default date (Morning, Afternoon, Evening, Night, Weekend) with Weekday/Weekend badges and prices; no Air time field present.
       - Select Morning slot on a weekend air date; quote uses Morning's rate; submit booking succeeds; booking/campaign detail shows air date and Morning slot without a time; admin Bookings shows date + "Air time: Provided by station".
       - Switch option and air date; slots update based on active rates/effective dates.
       - Verify flat/FLAT_BY_DAY categories unchanged (no slot, no air time).
       - Verify `prisma db push`/migration applies nullable `air_time` without data loss and old bookings still display their stored time.
   - *Dependencies*: Depends on Step 8.

## Relevant Files & Symbols
- `prisma/schema.prisma`: `RadioBooking.airTime` -> nullable.
- `src/lib/validations/radio.ts`: `radioQuoteSchema` (remove `air_time`, add `time_slot_id`), `createRadioBookingSchema`, `timeSchema` retained for admin.
- `src/lib/radio-pricing.ts`: `RadioTimeSlotDefinition`, `RadioQuoteResult`, `calculateRadioQuote`; existing `resolveRadioSlot` retained if tests/legacy need it.
- `src/server/radio/pricing.ts`: `priceRadioAd` timed logic uses `input.time_slot_id`, no `resolveRadioSlot`/air time/alcohol-rule lookup.
- `src/app/(portal)/portal/channels/[slug]/[partnerId]/RadioStationBookingClient.tsx`: slot list (remove dayType filter), remove airTime UI/state/payload, send `time_slot_id`, badges/helper copy.
- `src/server/actions/radio-bookings.ts`: `createRadioBookingAction` omit `air_time` (duration/notes/channelConfig/booking/activity metadata).
- `src/server/data/radio.ts`: `AdminRadioBookingView.airTime: string | null`, `getAdminRadioData` mapping.
- `src/server/data/campaign-detail.ts`: `CampaignDetailRadioBooking.airTime: string | null`, mapping.
- `src/app/(admin)/admin/radio/RadioBookingsPanel.tsx`: schedule display fallback.
- `src/app/(admin)/admin/moderation/page.tsx` + `ModerationClient.tsx`: nullable airTime type/display.
- `src/app/(portal)/portal/campaigns/[id]/CampaignDetailClient.tsx`: schedule display fallback.
- `src/lib/__tests__/radio-pricing.test.ts`: schema tests updated for removed air time and `time_slot_id`.

## Verification Plan
1. **Automated Tests**:
   - `npx prisma generate`
   - `npm test`
   - `npx tsc --noEmit`
   - `npm run build`
2. **Manual Verification**:
   - `/portal/channels/fm-radio/1/hype`: all rated slots shown regardless of air date day type; Air time input absent.
   - Quote & booking use selected slot; booking detail shows slot + date, no time; old bookings with stored time still render.
   - Flow works for timed and flat/flat-by-day categories; admin/moderation views render null air time safely.

## Context & Decisions Log
- **2026-12-26**: User report (verbatim): "i noticed that at the `/portal/channels/fm-radio/1/hype` page for instace the at the `Available time slots (only slots with an active rate for this option)` section, only the `Weekend` that is displaying, the rest is not showing. whay is it like that?"
- **2026-12-26**: User requirement (verbatim): "i will like all the time slot for the selected radio advertising category to be displayed if they have value"
- **2026-12-26**: User clarification answer (verbatim option chosen): "Show all, allow any selection" — display and allow selecting any slot regardless of air date; pricing validation is adjusted to follow the chosen slot instead of the date's day type.
- **2026-12-26**: User requirement (verbatim): "take off the Air Time, it's not needed. the service provider will provide the time a media will go on air"
- **2026-12-26**: Decision: remove `air_time` from radio quote/booking requests and UI; selected `time_slot_id` is required for TIMED categories and drives pricing; air date retained for date/effectivity; `RadioBooking.airTime` kept nullable for historical data; time-based alcohol override cannot run without air time so it is removed from new pricing (isAlcoholic flag kept as metadata).

## Key Decisions & Trade-offs
- **Selected slot vs air date day type**: selected `time_slot_id` is authoritative for timed-category rate lookup; air date only controls effective-date rate availability.
- **No Air time**: exact broadcast time is owned by the station/service provider; system records only requested air date + slot. `airTime` DB column becomes nullable rather than dropped to preserve history.
- **Alcohol rule**: because the 20:00–23:59 weekday override depends on `air_time`, new bookings no longer auto-override; `isAlcoholic` remains recorded for station compliance. Historical `slotWasAlcoholOverride` values remain readable.
- **No destructive migration**: nullable column change only; existing bookings keep their stored values.
