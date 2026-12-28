# Plan: Logo Link Previews, Unified Job Cards & Sharing, Radio State Segmentation

**Status**: Done

## Summary
Four related updates:

1. **WhatsApp/social link previews use `logo.png`**: make `/logo.png` the Open Graph/Twitter preview image for the site, legal pages, and job share links. Remove the generated `opengraph-image.tsx` routes that currently override the logo with other generated cards. Job share links keep their job title + Remote/On-site description text metadata.
2. **Share buttons for all roles**: boosters and admins get a **Share job** button (same behavior as the advertiser/client Share button) using `/jobs/[id]`, with native share/clipboard fallback.
3. **Unified job cards + clickable job viewing**: render jobs consistently as cards across admin, client, and booster views. Every job card (admin-created or client-created jobs included) is clickable to view the job; admin/client cards open the public `/jobs/[id]` view, booster cards open `/booster/jobs/[id]`; interactive controls/forms remain clickable without triggering card navigation.
4. **Radio stations segmented by state**: add `state` to `RadioStation` + admin station form/list. Client `/portal/channels/fm-radio` groups/filters station cards by state (e.g. Cool FM in Rivers State vs Lagos State). Each station (brand + state/city) has its own station record and independent rate matrix; clicking a station still opens its category cards, and clicking a category still opens its booking page. Existing stations are backfilled to Rivers State.

## Scope
- **In-Scope**:
  - Remove generated OG image routes and set `/logo.png` as default preview image in root layout metadata; update legal page and `/jobs/[id]` metadata to include `/logo.png` images; keep job title/Remote condition in `og:title`/`og:description`.
  - Shared `BoosterJobShareButton` component used by client `/portal/booster-jobs`, booster `/booster/jobs`, booster job detail header, and admin `/admin/boosters/jobs`.
  - Shared card presentation across client/admin/booster job lists with clickable overlay and role-specific actions/panels preserved.
  - Admin/client card click → public `/jobs/[id]`; booster card click → `/booster/jobs/[id]`.
  - `RadioStation.state` nullable column, validation, admin form/table, seed backfill, portal state filter/grouping, card/header display.
  - Unique station identity includes state (`@@unique([name, frequency, city, state])`) and independent rates remain per `stationId`.
- **Out-of-Scope**:
  - Changing radio pricing/rate matrix logic or adding new rate fields.
  - Inventing/seeding additional state stations (Lagos/Abuja sample stations) — admin registers them via `/admin/radio`; only existing seed stations are backfilled to Rivers State.
  - New admin job detail route; admin/client job viewing uses existing public `/jobs/[id]` page (booster uses existing `/booster/jobs/[id]`).
  - Removing or changing existing job workflows (create, publish, applications, assign, deliverables, disputes, ratings).
  - Changing logo asset itself or adding image processing.
  - Removing auth from `/booster/jobs/[id]` or allowing unauthenticated applications.

## Implementation Steps

### Phase 1: Link Previews Always Show `logo.png`
1. **Set `logo.png` as global Open Graph/Twitter image and remove generated OG image overrides**
   - *Files*: `src/app/layout.tsx`, `src/app/opengraph-image.tsx` (delete), `src/app/legal/[slug]/page.tsx`
   - *Details*:
     - In root `metadata` add:
       - `openGraph.images: [{ url: "/logo.png", alt: "Advers", width: 1200, height: 630 }]` (use actual/appropriate dimensions; `metadataBase` already resolves `/logo.png` to `https://advers.com.ng/logo.png`).
       - `twitter.images: ["/logo.png"]` (keep `summary_large_image` or use `summary` if square logo preview is preferred).
     - Delete `src/app/opengraph-image.tsx` (file-based metadata takes precedence and currently produces the non-logo card).
     - In `src/app/legal/[slug]/page.tsx` add `images: [{ url: "/logo.png", alt: "Advers" }]` and Twitter image if `openGraph`/`twitter` metadata is defined there (child metadata can replace inherited `openGraph`).
     - Audit other `generateMetadata` functions with explicit `openGraph`/`twitter` objects via grep to add the logo image where missing.
   - *Dependencies*: None.

2. **Use `logo.png` on job share previews while keeping job title/Remote condition text**
   - *Files*: `src/app/jobs/[id]/page.tsx`, `src/app/jobs/[id]/opengraph-image.tsx` (delete)
   - *Details*:
     - Delete `src/app/jobs/[id]/opengraph-image.tsx` (dynamic preview card route) so no file-based `og:image` overrides the logo.
     - In `generateMetadata` keep `title: job.title`, `description: boosterJobMetaDescription(job)` (includes category, Remote/On-site location, budget/payment model, deadline, description snippet), `openGraph.title`, `twitter` title/description, but change `images` to `[{ url: "/logo.png", width: 1200, height: 630, alt: "Advers" }]` / `["/logo.png"]`.
     - Keep `src/lib/booster-job-share.ts` helpers unchanged.
   - *Dependencies*: Parallel with Step 1.

### Phase 2: Shared Share Button + Unified Job Cards Across Roles
3. **Create reusable client share button component**
   - *Files*: new `src/components/booster/BoosterJobShareButton.tsx`
   - *Details*:
     - Client component (`"use client"`), props `job` (minimal share info: id/title/description/categoryLabel/isRemote/location/budget/paymentModelLabel/deadline), optional `className`, `label`, `onNotice`, `onError`.
     - Reuse `boosterJobSharePath` and `boosterJobShareText` from `src/lib/booster-job-share.ts`.
     - Build `${window.location.origin}/jobs/[id]`; use `navigator.share` when available, otherwise clipboard copy with success notice `"Job link copied. Paste it anywhere to share."`; clipboard failure falls back to `window.prompt`; ignore `AbortError`.
     - Render consistent button with `Share2` icon and `Share job` label, `type="button"`, `onClick` should `stopPropagation` (safe inside clickable cards).
   - *Dependencies*: None.

4. **Create shared clickable job card component/layout**
   - *Files*: new `src/components/booster/BoosterJobCard.tsx` (or shared card shell), update `src/app/(portal)/portal/booster-jobs/AdvertiserBoosterJobsClient.tsx`, `src/app/booster/jobs/JobsClient.tsx`, `src/app/(admin)/admin/boosters/jobs/AdminBoosterJobsClient.tsx`
   - *Details*:
     - Shared card shell renders:
       - `article`/`div` with `relative card bg-[var(--portal-surface)] / bg-base-200 border rounded-3xl p-5 shadow-xs space-y-3`.
       - Full-card overlay `<Link href={href} className="absolute inset-0 z-0" aria-label={`View ${job.title}`} />` so clicking anywhere on card opens job detail.
       - Content (badges, title, job number, budget/payment model, description, remote/location, deadline, client/business, skills) sits above overlay (`pointer-events-none` where appropriate) and interactive/action regions wrapped with `relative z-10` so buttons/forms/links work without navigating.
       - Optional `extraBadges`, `children` (role-specific panels), `actions` (footer buttons) props.
     - **Client `/portal/booster-jobs`**:
       - Use shared card with `href={`/jobs/${job.id}`}` (or `boosterJobSharePath(job.id)`).
       - Footer/actions: `BoosterJobShareButton` + existing Cancel button; existing rating/dispute panels remain in `children` with `relative z-10`.
       - Cards in responsive 2-column grid (`grid-cols-1 lg:grid-cols-2 gap-4`).
     - **Booster `/booster/jobs`**:
       - Use shared card with `href={`/booster/jobs/${job.id}`}`; replace outer `<Link>` wrapper to avoid nested interactive elements.
       - Footer/actions: `BoosterJobShareButton` + existing Applied badge and "View & apply" link (`relative z-10`).
       - Keep search/filter UI and 2-column card grid.
       - Also add `BoosterJobShareButton` to `src/app/booster/jobs/[id]/JobDetailClient.tsx` header so boosters can share from detail page.
     - **Admin `/admin/boosters/jobs`**:
       - Use shared card (same visual summary/card language) with `href={`/jobs/${job.id}`}` so admin can click created jobs to view.
       - Keep applications/deliverables panels as card `children` (`relative z-10`); keep Assign/Review/Publish/Close buttons interactive; add `BoosterJobShareButton` to each card action header/footer.
       - Arrange admin cards in responsive card grid (`grid-cols-1 xl:grid-cols-2 gap-4`) rather than one long single-column list; management panels fit within cards.
     - Admin-created and client-created jobs both link to the existing public `/jobs/[id]` view (which renders full job info for any job id).
   - *Dependencies*: Depends on Step 3.

### Phase 3: Radio Stations Segmented by State
5. **Add `state` to RadioStation schema/validation/data**
   - *Files*: `prisma/schema.prisma`, `src/lib/validations/radio.ts`, `src/server/data/radio.ts`
   - *Details*:
     - Add `state String? @db.VarChar(100)` to `RadioStation`; update `@@unique([name, frequency, city, state])` (run `npx prisma db push`).
     - Add `state: z.string().trim().max(100).nullable().optional()` to `radioStationSchema`.
     - Expose `state` in:
       - `RadioStationCardView` + `getRadioStationsForClient`.
       - `RadioClientStationDetail.station` + `getRadioStationCatalogForClient`.
       - `AdminRadioStationView` + `getAdminRadioData`.
   - *Dependencies*: None.

6. **Admin station registration/edit state field**
   - *Files*: `src/server/actions/radio-admin.ts`, `src/app/(admin)/admin/radio/RadioAdminClient.tsx`
   - *Details*:
     - `saveRadioStationAction` payload includes `state: data.state?.trim() ? data.state.trim() : null`.
     - `EMPTY_STATION` add `state: ""`; station form add State input (placeholder e.g. `Rivers State`) next to City; edit station populates `state: station.state || ""`; stations table shows State column (or City, State).
   - *Dependencies*: Depends on Step 5.

7. **Seed backfill state for existing stations**
   - *Files*: `scripts/seed-radio-adverts.ts`
   - *Details*:
     - Add `state: "Rivers State"` to the four existing Port Harcourt station seed entries.
     - When existing station is found and `state` is null/empty, update it with seed state (`prisma.radioStation.update({ where: { id: record.id }, data: { state: station.state } })`); do not overwrite an admin-set state.
     - Create new seeded stations with `state`.
   - *Dependencies*: Depends on Step 5.

8. **Portal FM radio station cards grouped/filtered by state**
   - *Files*: `src/app/(portal)/portal/channels/[slug]/RadioStationsClient.tsx`, `src/app/(portal)/portal/channels/[slug]/[partnerId]/RadioStationCategoriesClient.tsx`, `src/app/(portal)/portal/channels/[slug]/[partnerId]/RadioStationBookingClient.tsx`
   - *Details*:
     - `RadioStationsClient`:
       - Add state filter dropdown (All states + unique sorted states from `stations[].state`, fallback "Other/Unspecified" when null) alongside search.
       - Extend search to match `station.state`.
       - Group filtered stations into sections by state (sorted); show state heading + station cards in each group. Each card keeps logo/fallback, name, frequency, city + state, reach note, categories count, and link to `/portal/channels/${channel.slug}/${station.id}`.
       - Keep category count and empty-state behavior.
     - `RadioStationCategoriesClient` and `RadioStationBookingClient`: header shows `${city}, ${state}` when available (fallback current city-only display).
     - Existing click flow preserved: station card → `/portal/channels/fm-radio/[stationId]` category cards → category card → `/portal/channels/fm-radio/[stationId]/[categoryCode]` booking page. Each station record has its own rates via `stationId`, so state/city variants price independently with no pricing engine changes.
   - *Dependencies*: Depends on Steps 5–7.

### Phase 4: Verification
9. **Run automated checks**
   - *Details*:
     - `npx prisma generate`
     - `npx prisma db push` / migration for nullable `radio_stations.state` and updated unique index
     - `npx tsc --noEmit`
     - `npm test`
     - `npm run build` (stop dev server if Prisma DLL lock)
   - *Dependencies*: Depends on Steps 1–8.

10. **Manual verification**
    - *Details*:
      - Link previews: open `/` and `/jobs/[id]` page source and verify `og:image` and `twitter:image` are `/logo.png` (absolute in prod); no generated `opengraph-image` route remains; WhatsApp/Telegram preview shows logo.png with job title + Remote/On-site description on job links.
      - Jobs:
        - As advertiser on `/portal/booster-jobs`: create a job → card appears as a card; clicking card opens `/jobs/[id]`; Share job copies link; Cancel/rating/dispute buttons still work without navigating.
        - As booster on `/booster/jobs`: cards show consistent card layout; clicking card opens `/booster/jobs/[id]`; Share job copies `/jobs/[id]`; share also on detail page header.
        - As admin on `/admin/boosters/jobs`: cards arranged in grid; clicking card opens `/jobs/[id]`; Share job copies link; Assign/Review/Publish/Close buttons still work; admin-created job card clickable to view.
        - Share links still show job title + Remote/On-site condition + details on public page.
      - Radio:
        - Admin `/admin/radio`: register/edit stations with State; table shows State; existing PH stations seeded/backfilled to Rivers State.
        - Portal `/portal/channels/fm-radio`: state filter and grouped state sections work; multiple Cool FM records in different states/cities show as separate cards; clicking each station opens its own category list; categories link to booking; changing station rates in admin Rate Matrix affects only that station.
    - *Dependencies*: Depends on Step 9.

## Relevant Files & Symbols
- `src/app/layout.tsx`: global `metadata` (`openGraph.images`, `twitter.images`).
- `src/app/opengraph-image.tsx` (delete): generated root OG image currently overrides logo.
- `src/app/legal/[slug]/page.tsx`: add logo image to page metadata.
- `src/app/jobs/[id]/page.tsx`: keep job title/remote summary metadata, switch images to `/logo.png`.
- `src/app/jobs/[id]/opengraph-image.tsx` (delete): dynamic job preview image route.
- `src/lib/booster-job-share.ts`: existing share helpers (`boosterJobSharePath`, `boosterJobShareText`, `boosterJobMetaDescription`).
- `src/components/booster/BoosterJobShareButton.tsx` (new): shared share/clipboard button.
- `src/components/booster/BoosterJobCard.tsx` (new): shared clickable card shell + summary layout.
- `src/app/(portal)/portal/booster-jobs/AdvertiserBoosterJobsClient.tsx`: client cards use shared card + share button; click → `/jobs/[id]`.
- `src/app/booster/jobs/JobsClient.tsx`: booster cards use shared card + share button; click → `/booster/jobs/[id]`.
- `src/app/booster/jobs/[id]/JobDetailClient.tsx`: add share button in header.
- `src/app/(admin)/admin/boosters/jobs/AdminBoosterJobsClient.tsx`: admin cards grid + share button + click → `/jobs/[id]`.
- `prisma/schema.prisma`: `RadioStation.state`, unique constraint.
- `src/lib/validations/radio.ts`: `radioStationSchema.state`.
- `src/server/actions/radio-admin.ts`: `saveRadioStationAction` state.
- `src/server/data/radio.ts`: station card/detail/admin state mappings.
- `src/app/(admin)/admin/radio/RadioAdminClient.tsx`: station form State field + table.
- `scripts/seed-radio-adverts.ts`: station seed state + backfill.
- `src/app/(portal)/portal/channels/[slug]/RadioStationsClient.tsx`: state filter + grouped station cards.
- `src/app/(portal)/portal/channels/[slug]/[partnerId]/RadioStationCategoriesClient.tsx`: city/state header.
- `src/app/(portal)/portal/channels/[slug]/[partnerId]/RadioStationBookingClient.tsx`: city/state header.

## Verification Plan
1. **Automated Tests**:
   - `npx prisma generate`
   - `npm test`
   - `npx tsc --noEmit`
   - `npm run build`
2. **Manual Verification**:
   - All shared URLs produce `logo.png` preview image; job previews include title/remote condition text.
   - Client/admin/booster job cards are consistent, clickable to view jobs, and all have Share job; role actions still work.
   - Radio stations segmented/groupped by state; same brand in different states has separate cards/rates; station → category → booking navigation works.
   - `prisma db push` adds nullable state and updates unique constraint without losing existing data.

## Context & Decisions Log
- **2026-12-28**: User requirements (verbatim):
  - "when sending the application url to a friend on a platform like whatsap, it should display the logo.png angn not something else"
  - "a booster should be able to share a job, admin too shoul be able to see a share. also arrange the jobs accross admin , client and booster in a card"
  - "any user that create a job ether admin or client they sould be a ble to clik the card and view the job"
  - "the radio stations should be segmented into diffrent states for instace Cool FM, ther\e is cool fm in portharcourt, lagos etc. The reason is because each states have diffrent rate for the each category items so that means at the clent side for instance when a user clicks on FM and then the card list of the radio station of it's kind when any of it is cliked it opens another page listing out all the category for that radio station and when"
- **2026-12-28**: User clarification answer (verbatim option chosen): "All URLs use logo.png (Recommended)" — use `/logo.png` for site root, legal pages, and `/jobs/[id]` share links; remove generated OG image routes; job preview text still includes title + Remote/On-site info.
- **2026-12-28**: User clarification answer (verbatim option chosen): "State field + state-grouped cards (Recommended)" — add `state` to RadioStation/admin; same brand in different states is a separate station record with own rates; portal FM radio page groups/filters station cards by state; station → category → booking flow remains; existing stations backfilled to Rivers State; no invented seed stations.

## Key Decisions & Trade-offs
- **Preview image**: file-based `opengraph-image.tsx` overrides metadata images in Next.js, so generated files are removed/deleted to guarantee `logo.png` is the preview image; job title/remote info remains in metadata text.
- **Job card sharing/viewing**: shared clickable card shell standardizes layout across admin/client/booster, with overlay link + `relative z-10` interactive regions to preserve existing buttons/forms. Admin/client open public `/jobs/[id]`; boosters open protected `/booster/jobs/[id]`.
- **Radio state segmentation**: explicit `state` field plus independent `RadioStation` records ensures per-state rates work with existing `AdRate.stationId` rate matrix without changing pricing code; `city` stays for city display/search, `state` drives grouping/filtering.
- **Backfill**: existing seeded PH stations get `state: "Rivers State"` on re-seeding only when empty; admin-entered state values are preserved.
