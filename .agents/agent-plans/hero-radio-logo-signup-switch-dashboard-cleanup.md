# Plan: Full-Height Hero, Radio Station Logos, Account-Type Signup Switch & Dashboard Cleanup

**Status**: Done

## Summary
Four independent UI/feature updates:

1. **Landing hero = one viewport height**: make the home page hero fill the remaining viewport below the sticky navbar (`100svh` minus navbar height) with vertically centered content.
2. **Radio station logo upload**: add an optional `logoUrl` to `RadioStation`, allow admins to upload/replace/remove an image logo in the station registration/edit form (stored in Cloudinary via the existing storage driver), expose it in admin + client radio views.
3. **Advertiser vs AdBooster signup switch**: add an account-type selector to `/signup` (Advertiser / AdBooster). Advertiser keeps the existing Client + User flow. AdBooster creates a booster-only User (no Client) plus a baseline active `BoosterProfile`, lands in the Booster workspace and redirects to `/booster/profile/edit` to complete the profile.
4. **Dashboard cleanup**: remove the `Campaign spend` KPI from `/portal/dashboard` desktop stats and remove the dashboard "Create Campaign" button/trigger + its form usage from the dashboard only (keep `CampaignCreateModal` and campaign creation on other pages like Explore, Campaigns, and partner detail).

## Scope
- **In-Scope**:
  - `Hero.tsx` viewport-height layout.
  - `RadioStation.logoUrl` nullable schema field + admin upload action/UI + portal logo display.
  - `/signup` Advertiser/AdBooster switch + `SignupSchema` `accountType` + booster-only branch in `signupAction` creating baseline `BoosterProfile`.
  - Desktop dashboard: remove `Campaign spend` KPI and header Create campaign button; adjust stats grid/skeleton to 3 columns.
  - Mobile dashboard: remove dashboard create-campaign trigger from Recent Campaigns empty state so no create form opens from dashboard; keep other pages' creation.
- **Out-of-Scope**:
  - Removing `CampaignCreateModal`/`CampaignContext` or campaign creation from Explore/Campaigns/partner pages (explicit user decision: dashboard only).
  - Dual-role signup (creating both Client and BoosterProfile) — chosen booster signup is booster-only; users can still create an AdBooster profile later from advertiser settings.
  - Migrating existing radio stations to have logos; logo is optional and admin-uploaded.
  - Image cropping/resizing/CDN transformations for logos (upload original; display with CSS sizing).
  - Deleting old Cloudinary logo assets when a station logo is replaced (optional cleanup can be added later).
  - Changing login page UI or auth session context rules.

## Implementation Steps

### Phase 1: Full-Viewport Hero
1. **Make Hero fill one viewport below the sticky navbar**
   - *Files*: `src/components/Hero.tsx`
   - *Details*:
     - Navbar is sticky with `h-16 sm:h-20` (4rem / 5rem). Update hero section classes to:
       - `relative w-full bg-[var(--surface-page)] border-b border-[var(--border-default)] flex items-center min-h-[calc(100svh-4rem)] sm:min-h-[calc(100svh-5rem)] py-12 sm:py-16`
     - Remove fixed `pt-16 sm:pt-24 lg:pt-28 pb-16 sm:pb-24` classes; keep inner `max-w-[1200px] mx-auto px-4 sm:px-6 w-full` and content spacing.
     - Verify on mobile/desktop that hero occupies exactly one screen (below navbar) without forcing extra content/clipping; other home sections remain below the fold.
   - *Dependencies*: None.

### Phase 2: Radio Station Logo Upload & Display
2. **Schema, validation and data mapping**
   - *Files*: `prisma/schema.prisma`, `src/lib/validations/radio.ts`, `src/server/data/radio.ts`
   - *Details*:
     - Add to `RadioStation`: `logoUrl String? @db.Text @map("logo_url")` (nullable; `db push` adds column without data loss).
     - `radioStationSchema`: add `logoUrl: z.string().trim().max(2048).nullable().optional()`.
     - Expose `logoUrl` in:
       - `RadioStationCardView` + `getRadioStationsForClient()`.
       - `RadioClientStationDetail.station` + `getRadioStationCatalogForClient()`.
       - `AdminRadioStationView` + `getAdminRadioData()`.
   - *Dependencies*: None.

3. **Admin logo upload action and station save**
   - *Files*: `src/server/actions/radio-admin.ts`
   - *Details*:
     - In `saveRadioStationAction` include `logoUrl: data.logoUrl?.trim() ? data.logoUrl.trim() : null` in the payload for create/update.
     - Add `uploadRadioStationLogoAction(formData: FormData)`:
       - Require admin session (`requireAdminSession`).
       - Validate `file instanceof File`, non-empty, size <= 5 MB (`5 * 1024 * 1024`), MIME in `image/jpeg`, `image/png`, `image/webp`.
       - Buffer -> `inspectImage(buffer)` (validates image + extracts dimensions).
       - `saveUploadedFile({ buffer, originalName: file.name, userId: session.id })` (already Cloudinary-backed).
       - Create `MediaAsset` row (owner admin, `kind: "IMAGE"`, storageKey, url, mime, bytes, width, height, checksum, `metadataSource: "SERVER"`, `scanStatus: "PENDING"`, `status: "VALIDATED"`); on DB error call `deleteUploadedFile(stored.storageKey)`.
       - Return `{ success: true; asset: { id, url, mime, bytes, width, height, durationSec } }` (same DTO shape as media upload) or clear error.
   - *Dependencies*: Depends on Step 2.

4. **Admin station form UI for logo**
   - *Files*: `src/app/(admin)/admin/radio/RadioAdminClient.tsx`
   - *Details*:
     - Add `logoUrl: ""` to `EMPTY_STATION`; when editing a station populate `logoUrl: station.logoUrl || ""`.
     - Station form: add logo preview (`<img src={stationForm.logoUrl} ...>` or placeholder icon), file input (`accept="image/jpeg,image/png,image/webp"`), uploading state/error/notice; on file selected call `uploadRadioStationLogoAction` and set `stationForm.logoUrl` to returned asset URL; provide **Remove logo** button setting `logoUrl` to `""`.
     - Include `logoUrl: stationForm.logoUrl || null` in `saveRadioStationAction` submission.
     - Stations table: show small logo thumbnail next to station name when `station.logoUrl` exists.
   - *Dependencies*: Depends on Step 3.

5. **Display station logos in portal radio views**
   - *Files*: `src/app/(portal)/portal/channels/[slug]/RadioStationsClient.tsx`, `src/app/(portal)/portal/channels/[slug]/[partnerId]/RadioStationCategoriesClient.tsx`, `src/app/(portal)/portal/channels/[slug]/[partnerId]/RadioStationBookingClient.tsx`
   - *Details*:
     - `RadioStationsClient`: in each station card header replace static text-only block with logo avatar (`<img src={station.logoUrl}` in rounded container) when present, fallback to existing Radio icon/initial styling; keep name/frequency/city/reach/category count unchanged.
     - `RadioStationCategoriesClient`: render station logo in the header square when `station.station.logoUrl` exists, else existing `<Radio />` icon.
     - `RadioStationBookingClient`: same logo/fallback in booking page header.
   - *Dependencies*: Depends on Step 2.

### Phase 3: Advertiser / AdBooster Signup Switch
6. **Validation schema for account type**
   - *Files*: `src/lib/validations/auth.ts`
   - *Details*:
     - In `SignupSchema` add `accountType: z.enum(["ADVERTISER", "BOOSTER"]).default("ADVERTISER")` (or required enum; parse input with fallback `"ADVERTISER"` for older callers).
     - Keep `AcceptInviteSchema`/`LoginSchema` unchanged.
   - *Dependencies*: None.

7. **Branch signup action by account type**
   - *Files*: `src/server/actions/auth.ts`
   - *Details*:
     - Parse `accountType: String(formData.get("accountType") || "ADVERTISER")`.
     - **ADVERTISER**: keep existing transaction unchanged (Client create + User `role: "CLIENT"`, `orgRole: "OWNER"`, `clientId`, `source: "WEBSITE"`, legal acceptances, activity log) and redirect `/portal/dashboard`.
     - **BOOSTER**:
       - Do **not** create a `Client` record.
       - Create `User` in transaction: same name/email/phone/passwordHash, `role: "CLIENT"` (Role enum has no BOOSTER value), `orgRole: "MEMBER"`, `status: "UNVERIFIED"`, `clientId: null`, `source: "BOOSTER"`, `termsAcceptedAt`/`termsVersion`/`privacyAcceptedAt`/`privacyVersion` same as advertiser.
       - Create baseline `BoosterProfile`: `userId`, `displayName: name.trim()`, `handle: null` (assigned on profile save), `categoriesJson: "[]"`, `status: "ACTIVE"` (required for `resolveSessionContext` to treat as active Booster), `verificationStatus` default UNVERIFIED. (Profile appears unverified and hidden from verified marketplace previews until completed/approved.)
       - Create `LegalAcceptance` rows (`TERMS`, `PRIVACY`, source `SIGNUP`).
       - Create `ActivityLog` with `clientId: null`, action `SIGNUP`, description `${name} created an Advers AdBooster account.`
       - Set session cookie and redirect `/booster/profile/edit` to complete profile.
     - After signup, existing `resolveSessionContext` (`!hasClient && boosterStatus === "ACTIVE"` -> `BOOSTER`) and `landingPathForAuthenticatedUser` (`!clientId && boosterProfile` -> `/booster`) route future logins correctly.
   - *Dependencies*: Depends on Step 6.

8. **Signup page Advertiser/AdBooster switch UI**
   - *Files*: `src/app/(auth)/signup/page.tsx`
   - *Details*:
     - Add `const [accountType, setAccountType] = useState<"ADVERTISER" | "BOOSTER">("ADVERTISER")` and hidden input `<input type="hidden" name="accountType" value={accountType} />` inside the form.
     - Add a two-option segmented toggle/cards above fields:
       - **Advertiser**: "Advertise my brand — create campaigns across billboards, radio, TV, press, and creators."
       - **AdBooster**: "Earn with Advers — complete marketing jobs and get paid."
     - Dynamic heading/subtitle/button copy based on selection:
       - ADVERTISER: "Create Advertiser Account" + current advertiser subcopy.
       - BOOSTER: "Join as an AdBooster" + booster earning/profile setup subcopy.
     - Preserve name/email/phone/password/terms fields and legal links; swap submit button label to e.g. "Create Advertiser Account" / "Create AdBooster Account".
   - *Dependencies*: Depends on Step 6.

### Phase 4: Dashboard Removals
9. **Remove Campaign spend KPI and Create Campaign trigger from dashboard**
   - *Files*: `src/app/(portal)/portal/dashboard/DesktopDashboard.tsx`, `src/app/(portal)/portal/dashboard/MobileOverview.tsx`, `src/components/portal/overview/RecentCampaignsList.tsx`, `src/app/(portal)/portal/dashboard/DashboardSkeleton.tsx`
   - *Details*:
     - `DesktopDashboard.tsx`:
       - Remove header `<button onClick={() => openCreateModal()}>...Create campaign...</button>`; stop destructuring `openCreateModal` from `useCampaign` (keep `campaigns`).
       - Remove `totalSpend` calculation and the `Campaign spend` KPI card.
       - Change stats grid from 4 to 3 KPIs: e.g. `grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4` (Total campaigns, Active campaigns, Pending review).
       - Remove any imports left unused by the removed button/KPI.
     - `MobileOverview.tsx`:
       - Remove `openCreateModal` from `useCampaign` if no longer used on dashboard; omit `onCreate` prop passed to `RecentCampaignsList`.
     - `RecentCampaignsList.tsx`:
       - Make `onCreate?: () => void` optional; render the empty-state "Create Campaign" button only when `onCreate` is provided. Dashboard passes none, so no dashboard create trigger/form.
     - `DashboardSkeleton.tsx`: update desktop stats skeleton grid from 4 cards to 3 cards so placeholder aligns with the 3 KPIs (mobile skeleton already reflects current mobile sections).
     - Keep `CampaignCreateModal` rendered in `PortalShell` and `CampaignContext` intact for other pages (Explore, My Campaigns, partner detail).
   - *Dependencies*: Parallel with Phases 1–3.

### Phase 5: Tests & Verification
10. **Automated checks**
    - *Details*:
      - `npx prisma generate`
      - `npm test` (add/extend a validation test for `SignupSchema` accountType if included in `src/lib/__tests__/`; existing radio validation tests still pass)
      - `npx tsc --noEmit`
      - `npm run build` (stop dev server before Prisma generate if Windows DLL lock)
    - *Dependencies*: Depends on Steps 1–9.

11. **Manual verification**
    - *Details*:
      - Home `/`: hero fills one viewport below navbar on desktop/mobile; scrolling reveals next section cleanly; no horizontal overflow.
      - Admin `/admin/radio` → Stations: create a station with logo image upload; preview shows; save; edit station shows existing logo; replace/remove works; uploaded URL is Cloudinary (`https://res.cloudinary.com/...`) stored in `radio_stations.logo_url` + `MediaAsset`; upload invalid type/oversize rejected.
      - Portal `/portal/channels/fm-radio`: station cards, `/portal/channels/fm-radio/[id]`, and category/booking pages show station logo (fallback icon when no logo).
      - `/signup`: toggle Advertiser ↔ AdBooster; Advertiser signup creates Client + User and lands `/portal/dashboard`; AdBooster signup creates User without Client + baseline active BoosterProfile, lands `/booster/profile/edit`; login later lands `/booster`; existing login/signup flows unaffected.
      - `/portal/dashboard`: desktop shows 3 KPIs (no Campaign spend) and no Create campaign button; mobile recent campaigns empty state has no Create Campaign button; no create modal opens from dashboard; campaign creation still works from `/portal/explore`, `/portal/campaigns`, and partner detail pages.
      - Run `npx prisma db push` and verify nullable `logo_url` column added with existing data intact.
    - *Dependencies*: Depends on Step 10.

## Relevant Files & Symbols
- `src/components/Hero.tsx`: hero section classes (`min-h-[calc(100svh-...)]`, flex center).
- `prisma/schema.prisma`: `RadioStation.logoUrl`.
- `src/lib/validations/radio.ts`: `radioStationSchema`.
- `src/lib/validations/auth.ts`: `SignupSchema` (`accountType`).
- `src/server/actions/auth.ts`: `signupAction`, `AuthenticatedUser`/session flow.
- `src/server/actions/radio-admin.ts`: `saveRadioStationAction`, new `uploadRadioStationLogoAction`.
- `src/server/data/radio.ts`: `RadioStationCardView`, `RadioClientStationDetail`, `AdminRadioStationView`, `getRadioStationsForClient`, `getRadioStationCatalogForClient`, `getAdminRadioData`.
- `src/app/(admin)/admin/radio/RadioAdminClient.tsx`: station form, logo upload/preview/remove, stations table.
- `src/app/(auth)/signup/page.tsx`: account-type switch UI, dynamic copy, hidden `accountType` input.
- `src/app/(portal)/portal/channels/[slug]/RadioStationsClient.tsx`: station card logo.
- `src/app/(portal)/portal/channels/[slug]/[partnerId]/RadioStationCategoriesClient.tsx`: station header logo.
- `src/app/(portal)/portal/channels/[slug]/[partnerId]/RadioStationBookingClient.tsx`: station header logo.
- `src/app/(portal)/portal/dashboard/DesktopDashboard.tsx`: remove Campaign spend KPI + header Create campaign button; 3-col stats.
- `src/app/(portal)/portal/dashboard/MobileOverview.tsx`: remove dashboard create modal trigger.
- `src/components/portal/overview/RecentCampaignsList.tsx`: optional `onCreate`.
- `src/app/(portal)/portal/dashboard/DashboardSkeleton.tsx`: 3 desktop KPI skeletons.
- `src/server/storage/index.ts` + `inspectImage`: reuse Cloudinary storage and image validation for logo upload.
- `src/lib/__tests__/`: add auth validation test if appropriate.

## Verification Plan
1. **Automated Tests**:
   - `npx prisma generate`
   - `npm test`
   - `npx tsc --noEmit`
   - `npm run build`
2. **Manual Verification**:
   - Hero is one viewport tall below sticky navbar on desktop/mobile.
   - Admin/portal station flows upload/display Cloudinary logo; DB stores URL.
   - Signup Advertiser vs AdBooster creates correct records and routes; login lands right workspace.
   - Dashboard has 3 KPIs (no Campaign spend), no Create Campaign button or form from dashboard; other pages' campaign creation still works.
   - `npx prisma db push` succeeds and preserves existing data.

## Context & Decisions Log
- **2026-12-27**: User requirements (verbatim):
  - "At the home page, make the hero 1 view hight."
  - "i want to be able to upload the image logo of a radio station during station ragistration."
  - "this application is meant for two diffrent users including the Admin. The Advertiser and the AdBoosters, so when signing up they should be able to diffrenciate the concern, sign up as an Advertiser or sign up as an Adbooster, it can be more like a switch."
  - "At the `/portal/dashboard` page, remove the `Campaign spend` KPI. Also remove the `Create Campaign` button with it's form"
- **2026-12-27**: User clarification answer (verbatim option chosen): "Dashboard only (Recommended)" — remove dashboard Create campaign button + dashboard create trigger/modal usage; keep CampaignCreateModal and creation entry points on other pages.
- **2026-12-27**: User clarification answer (verbatim option chosen): "Booster-only + baseline profile (Recommended)" — AdBooster signup creates User with no Client + baseline unverified active BoosterProfile and redirects to `/booster/profile/edit`.
- **2026-12-27**: Decision: radio station logos use existing Cloudinary storage driver (`saveUploadedFile`), store the secure URL in `RadioStation.logoUrl`, and also create a `MediaAsset` record for consistency; image-only JPEG/PNG/WebP cap 5 MB.
- **2026-12-27**: Decision: Hero height uses `min-h-[calc(100svh-4rem)] sm:min-h-[calc(100svh-5rem)]` to fit exactly below the sticky navbar (`h-16 sm:h-20`) rather than adding extra scroll height.

## Key Decisions & Trade-offs
- **Booster role representation**: no new DB enum/Role value; follows existing architecture where booster identity comes from `BoosterProfile` (active status) + absence of Client, so `resolveSessionContext` and existing booster pages work without auth/session changes.
- **Baseline booster profile**: creating `BoosterProfile` with `categoriesJson: "[]"` and `handle: null` lets booster users land in `/booster` on future logins while redirecting new signups to `/booster/profile/edit`; profile remains unverified/hidden from verified previews until completed.
- **Logo field**: nullable `logoUrl` on `RadioStation` mirrors `BoosterProfile.logoUrl` and avoids schema relation complexity; upload action tracks a `MediaAsset` row.
- **Dashboard-only removal**: keep global campaign creation feature intact for other pages as explicitly chosen; only dashboard triggers are removed.
- **No schema changes for signup/dashboard/hero**: only `RadioStation.logoUrl` requires `prisma db push`; no enum changes.
