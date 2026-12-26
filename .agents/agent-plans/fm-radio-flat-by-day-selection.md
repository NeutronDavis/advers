# Plan: FLAT_BY_DAY Weekday/Weekend Selector on Category Booking Page

**Status**: Done

## Summary
For `FLAT_BY_DAY` categories (e.g. `/portal/channels/fm-radio/1/live_appearance`), the booking page currently shows a plain notice ("This category is priced by day type (weekday or weekend)...") and silently uses the selected air date's day type to pick the rate.

Replace that notice with two selectable **Weekday (Mon–Fri)** and **Weekend (Sat–Sun)** price cards for the selected option. Each card shows the active flat price for that day type; the client chooses one, and the quote/booking uses the chosen day type's rate. Air date still controls rate effective dates.

## Scope
- **In-Scope**:
  - Show Weekday and Weekend selection cards for `FLAT_BY_DAY` categories on `RadioStationBookingClient`.
  - Display each day type's active flat price for the currently selected option/air date (respecting `effectiveFrom`/`effectiveTo`, with existing legacy `dayType: null` fallback).
  - Add optional `day_type` to radio quote/booking validation and use it in `priceRadioAd` for `FLAT_BY_DAY`.
  - Send `day_type` with live quote and booking submission; quote summary already shows resolved Weekday/Weekend rate.
- **Out-of-Scope**:
  - `TIMED` slot selection behavior (already implemented).
  - Single-price `FLAT` category behavior (unchanged).
  - Admin Rate Matrix changes.
  - Database schema/migration changes (no new columns required; existing `rateSnapshotJson`/`channelConfigJson` already capture day type/rate).
  - Air time (already removed) or auto-changing air date from day-type selection.

## Implementation Steps

### Phase 1: Validation & Pricing Domain
1. **Accept `day_type` in radio quote/booking schema**
   - *Files*: `src/lib/validations/radio.ts`
   - *Details*:
     - Add `day_type: z.enum(["WEEKDAY", "WEEKEND"]).optional()` to `radioQuoteSchema` (inherited by `createRadioBookingSchema`).
     - Keep optional at schema level so `TIMED` and single `FLAT` requests omit it; `priceRadioAd` enforces usage for `FLAT_BY_DAY`.
   - *Dependencies*: None.

2. **Use selected day type for FLAT_BY_DAY pricing**
   - *Files*: `src/server/radio/pricing.ts`
   - *Details*:
     - In `priceRadioAd`, change:
       ```ts
       const billingDayType: RadioDayType | null = isFlatByDay
         ? (input.day_type ?? dayTypeForDate(input.air_date))
         : resolvedSlot?.slot.dayType ?? null;
       ```
       (Keep `dayTypeForDate` fallback for backwards-compatible callers omitting `day_type`; the UI always sends selected day type.)
     - Rates query and `selectEffectiveRadioRate` already accept `dayType` and prefer day-specific rows over legacy `dayType: null`; keep effective-date filtering by `air_date`.
     - `context.dayType` and `quote.dayType` continue to reflect `billingDayType`, so live quote summary shows "Weekday rate" / "Weekend rate".
   - *Dependencies*: Depends on Step 1.

### Phase 2: Booking UI
3. **Add weekday/weekend selection state and price computation**
   - *Files*: `src/app/(portal)/portal/channels/[slug]/[partnerId]/RadioStationBookingClient.tsx`
   - *Details*:
     - Import `selectEffectiveRadioRate` and `RadioDayType` from `@/lib/radio-pricing` (and keep existing `formatDateOnly`/etc.).
     - Add state `const [selectedDayType, setSelectedDayType] = useState<RadioDayType | null>(null);`.
     - Add memo `dayTypeOptions` (only when `isFlatByDay && option && airDate`):
       - For `WEEKDAY` and `WEEKEND`, call `selectEffectiveRadioRate({ stationId: station.station.id, optionId: option.id, timeSlotId: null, dayType, airDate, rates: station.rates.map(rate => ({ ...rate, stationId: station.station.id, isActive: true, currency: "NGN" })) })`.
       - Return `{ dayType, label: "Weekday (Mon–Fri)" | "Weekend (Sat–Sun)", price: rate ? rate.price.toString() : null }`.
     - Add `useEffect` selection default/repair:
       - If not `isFlatByDay`, clear `selectedDayType`.
       - Keep current selection if it still has a price for the current option/airDate.
       - Else prefer day type matching `airDate` (`WEEKEND` for Sat/Sun, else `WEEKDAY`) when it has a price; otherwise first day type with a price; else `null`.
   - *Dependencies*: Parallel with Step 2.

4. **Render selectable Weekday / Weekend price cards**
   - *Files*: `src/app/(portal)/portal/channels/[slug]/[partnerId]/RadioStationBookingClient.tsx`
   - *Details*:
     - Split the current `isNoSlot` UI branch into:
       - `isFlatByDay`: section heading (e.g. "Choose weekday or weekend flat price"), helper copy explaining Weekday (Mon–Fri) and Weekend (Sat–Sun) each have their own flat price and the station confirms exact air time later; two selectable cards in a responsive grid showing label, `money(price)` or "Unavailable", selected border/gold highlight. Cards with no active price are disabled.
       - Single `FLAT`: keep existing "priced as a flat item" notice unchanged.
       - `TIMED`: existing time-slot cards unchanged.
     - Clicking a card calls `setSelectedDayType(dayType); setFormError(null);`.
     - Show selected-day summary line when selected.
   - *Dependencies*: Depends on Step 3.

5. **Send `day_type` with live quote and booking submission**
   - *Files*: `src/app/(portal)/portal/channels/[slug]/[partnerId]/RadioStationBookingClient.tsx`
   - *Details*:
     - Quote effect guard: if `isFlatByDay && !selectedDayType`, clear quote/quoteError and return.
     - Quote request body: add `day_type: isFlatByDay ? selectedDayType : undefined`; add `selectedDayType` to effect dependencies.
     - Submit validation: if `isFlatByDay && !selectedDayType`, set form error "Choose weekday or weekend pricing." and return.
     - `createRadioBookingAction({...})` payload: add `day_type: isFlatByDay ? selectedDayType : undefined`.
     - Existing quote summary row rendering `isFlatByDay && quote.dayType` continues to show `Weekday rate` / `Weekend rate`.
   - *Dependencies*: Depends on Steps 2, 4.

### Phase 3: Tests & Verification
6. **Update unit tests**
   - *Files*: `src/lib/__tests__/radio-pricing.test.ts`
   - *Details*:
     - Add validation assertions: `radioQuoteSchema` and `createRadioBookingSchema` accept `day_type: "WEEKDAY"` / `"WEEKEND"`, reject invalid values like `"FRIDAY"`, and still accept payload without `day_type`.
     - Existing `selectEffectiveRadioRate` FLAT_BY_DAY tests already cover weekday/weekend selection, legacy fallback and history; keep passing.
   - *Dependencies*: Depends on Steps 1–5.

7. **Run checks and manual verification**
   - *Details*:
     - Automated: `npm test`, `npx tsc --noEmit`, `npm run build` (ensure dev server is stopped so Prisma generate can replace the engine DLL).
     - Manual:
       - Open `/portal/channels/fm-radio/1/live_appearance` with an option that has separate weekday/weekend rates; confirm the old notice is gone and two cards show `Weekday (Mon–Fri)` and `Weekend (Sat–Sun)` with distinct prices.
       - Switch between cards; confirm live quote updates to the chosen weekday/weekend price and shows the matching "Day type" row; submit succeeds and campaign/booking details reflect chosen rate.
       - Change option (10M vs 15M); cards update to each option's weekday/weekend prices.
       - Change air date across a rate effective-date boundary; prices/availability update; date with one day type missing shows that card disabled "Unavailable".
       - Verify legacy `dayType: null` rates show as fallback on both cards; single-price `FLAT` categories keep their single-price notice; `TIMED` categories keep slot cards.
   - *Dependencies*: Depends on Step 6.

## Relevant Files & Symbols
- `src/lib/validations/radio.ts`: `radioQuoteSchema`, `createRadioBookingSchema`.
- `src/server/radio/pricing.ts`: `priceRadioAd` (`billingDayType` selection for `isFlatByDay`), `RadioPricingError`.
- `src/lib/radio-pricing.ts`: `selectEffectiveRadioRate`, `RadioDayType`, `RadioQuoteResult.dayType` (existing, reuse).
- `src/app/(portal)/portal/channels/[slug]/[partnerId]/RadioStationBookingClient.tsx`: booking form state, quote effect, submit payload, `isFlatByDay` UI branch.
- `src/lib/__tests__/radio-pricing.test.ts`: schema validation tests.
- `src/app/api/radio/quote/route.ts`: passes request body unchanged to `priceRadioAd`; no edit needed.
- `src/server/actions/radio-bookings.ts`: `createRadioBookingAction` already uses `priceRadioAd` and persists `quote`/`context.dayType`; no direct change expected.

## Verification Plan
1. **Automated Tests**:
   - `npm test`
   - `npx tsc --noEmit`
   - `npm run build`
2. **Manual Verification**:
   - FLAT_BY_DAY category page shows selectable Weekday/Weekend flat price cards with correct active prices.
   - Quote and booking use selected day type's rate; quote summary shows chosen day type.
   - Unavailable day type disabled; existing FLAT/TIMED flows unchanged.

## Context & Decisions Log
- **2026-12-26**: User requirement (verbatim): "for category with price model `FLAT_BY_DAY(seperate weekday & weekend prices, no slot)` option the options shoud show in the `/portal/channels/fm-radio/1/live_appearance` page for instace. Instead of showing `This category is priced by day type (weekday or weekend). No time slot is required; the rate for the selected air date's day type is used.`, display the weekday and weekend for selection by the client becasue each has it own flat price"
- **2026-12-26**: Decision (consistent with earlier slot-selection decision): the client's selected Weekday/Weekend option drives the FLAT_BY_DAY rate lookup; the air date continues to control effective-date rate availability. If the client selects a day type different from the air date's day, the selected day type's flat price is used.
- **2026-12-26**: Decision: no schema change; `day_type` is added as an optional quote/booking input and existing `rateSnapshotJson`/`channelConfigJson`/quote fields carry the selected day type and rate.

## Key Decisions & Trade-offs
- **Explicit selection over implicit date**: prevents confusion and lets clients compare/choose weekday vs weekend flat prices directly, matching the existing category-card preview on the station page.
- **Backward compatibility**: `day_type` optional on schema; server falls back to `dayTypeForDate(input.air_date)` if omitted by older callers.
- **Legacy fallback preserved**: `selectEffectiveRadioRate` still prefers day-specific rates and falls back to legacy `dayType: null` flat rates, so both cards show the legacy price until day-specific rates are configured (one card disabled if a day type has no rate at all).
- **No DB migration**: day type selection lives in request/pricing and existing JSON snapshots; avoids another schema push.
