# Plan: Admin Module Cleanup, Moderation Cards/Detail Page & Cloudinary Media Cleanup

**Status**: Done

## Summary
Four admin-side changes:

1. **Remove five modules from the admin side**: Channel Specs, Trust & Disputes, Proof of Performance, AdBooster Network, Marketplace Moderation — remove sidebar/mobile dock entries, admin dashboard quick-link cards, and their admin route pages (underlying server actions/data used by other features stay intact).
2. **Fix `/admin/moderation`**:
   - Make **All Campaigns** the first tab and default active tab.
   - Show all campaigns in clickable cards; clicking a campaign card opens a new admin detail page showing full campaign details and uploaded/creative media.
   - Remove the hardcoded `3 New` badge from **Campaign Moderation** in the sidebar (and hardcoded mobile dock `3` badge for consistency).
3. **Add campaign media cleanup to `/admin/inventory`**: show Cloudinary-uploaded media belonging to **REJECTED** and **COMPLETED** campaigns so admins can preview/inspect and delete files from Cloudinary for storage management. Keep the existing Inventory Directory available alongside the new Campaign Media view.
4. **Cloudinary deletion**: admin delete action destroys the asset in Cloudinary and cleans up DB references (MediaAsset/CampaignMediaAsset/RadioBooking.mediaAssetId/Campaign.creativeAssetUrl) with an audit log and clear success/error feedback.

## Scope
- **In-Scope**:
  - AdminShell navigation/mobile dock cleanup and removal of hardcoded moderation badge.
  - Remove admin route pages for `/admin/channel-specs`, `/admin/trust`, `/admin/pop`, `/admin/adboosters`, `/admin/marketplace` (navigation + routes removed; shared backend actions/data remain if used by other areas).
  - Remove admin dashboard quick links to `/admin/pop` and `/admin/adboosters`; adjust quick-link grid.
  - `/admin/moderation`: tabs reordered with All Campaigns first; cards clickable to `/admin/moderation/[id]`; existing moderation actions still usable.
  - New admin moderation campaign detail page: campaign info + media gallery (CampaignMediaAsset assets + RadioBooking media + creativeAssetUrl/type).
  - `/admin/inventory`: new Campaign Media tab/section listing Cloudinary assets from `CampaignStatus.REJECTED` and `CampaignStatus.COMPLETED` campaigns; search/filter; preview; delete from Cloudinary; storage metadata.
  - Strict Cloudinary deletion helper + admin action; DB cleanup and audit log.
  - Update tests/verification.
- **Out-of-Scope**:
  - Deleting shared server data/actions for removed modules if used by other features (finance disputes, booster profiles, channel validation/config, etc.).
  - Removing the static physical Inventory Directory entries; keep them as secondary tab (out of scope to wire to DB inventory).
  - Deleting media from campaigns in other statuses (DRAFT, SUBMITTED, UNDER_REVIEW, ACTIVE, IN_PROGRESS, CANCELLED, etc.) — only REJECTED and COMPLETED as requested.
  - Bulk delete/multi-select cleanup (single-asset delete with confirmation; can extend later).
  - Changing moderation/workflow actions (quote, reject, revision, radio approve/reject) other than reordering/card navigation and detail viewing.
  - Database schema changes (none required).

## Implementation Steps

### Phase 1: Remove Admin Modules
1. **Clean AdminShell navigation and hardcoded badges**
   - *Files*: `src/app/(admin)/AdminShell.tsx`
   - *Details*:
     - Remove from `navigation`:
       - `{ name: "Channel Specs", href: "/admin/channel-specs", ... }`
       - `{ name: "Trust & Disputes", href: "/admin/trust", ... }`
       - `{ name: "Proof of Performance", href: "/admin/pop", ... }`
       - `{ name: "AdBoosters Network", href: "/admin/adboosters", ... }`
       - `{ name: "Marketplace Moderation", href: "/admin/marketplace", ... }`
     - Remove `badge: "3 New"` from the **Campaign Moderation** item.
     - Remove hardcoded moderation `badge: 3` in `mobileDockTabs` (keep Inbox dynamic count badge).
     - Clean now-unused icon imports (`SlidersHorizontal` still used for mobile menu button; remove `ShieldAlert`, `FileCheck`, `Sparkles`, `Flag` if unused).
   - *Dependencies*: None.

2. **Remove admin dashboard quick links and module route pages**
   - *Files*: `src/app/(admin)/admin/page.tsx`, delete route folders:
     - `src/app/(admin)/admin/channel-specs/`
     - `src/app/(admin)/admin/trust/`
     - `src/app/(admin)/admin/pop/`
     - `src/app/(admin)/admin/adboosters/`
     - `src/app/(admin)/admin/marketplace/`
   - *Details*:
     - In `/admin` Operations Cockpit Quick links remove `Proof of performance` (`/admin/pop`) and `AdBoosters network` (`/admin/adboosters`) cards; keep Campaign moderation and Finance & escrow; adjust grid classes (`sm:grid-cols-2` / `xl:grid-cols-2`).
     - Clean unused icon imports (`FileCheck`, `Sparkles`) if no longer used.
     - Delete the five admin route directories so old admin URLs are no longer served; do **not** delete shared server actions/data/lib files still used by other parts of the app (`src/lib/channel-specs.ts`, `admin-campaigns`, finance/booster data, etc.).
   - *Dependencies*: Parallel with Step 1.

### Phase 2: Moderation Tabs, Cards & Campaign Detail Page
3. **Reorder moderation tabs and make All Campaigns first/default**
   - *Files*: `src/app/(admin)/admin/moderation/ModerationClient.tsx`
   - *Details*:
     - Change `activeTab` default state from `"PENDING"` to `"ALL"`.
     - Reorder `tabs` array so `{ key: "ALL", label: "All Campaigns", statuses: [] }` is first, followed by Pending review, Quote required, Awaiting advertiser / payment.
     - Ensure counts/filtering still handle ALL correctly; header badge still shows pending review count.
   - *Dependencies*: None.

4. **Make moderation cards clickable to campaign detail**
   - *Files*: `src/app/(admin)/admin/moderation/ModerationClient.tsx`
   - *Details*:
     - Wrap each campaign card in `relative` positioning with a full-card overlay `<Link href={`/admin/moderation/${campaign.id}`} className="absolute inset-0 z-[1]" aria-label={`View campaign ${campaign.name}`} />` (or equivalent click handler); put existing interactive/action controls/content sections that contain buttons/forms/links inside `relative z-10` wrappers so quote/reject/revision/radio approve/reject buttons remain clickable without navigating.
     - Cards keep summary labels/status/budget/channel/creative info; clicking non-interactive card area opens `/admin/moderation/[id]`.
     - Cards remain cards in list (keep responsive layout; can keep full-width cards due inline quote/reject forms).
   - *Dependencies*: Depends on Step 3.

5. **Create admin campaign detail data helper and page**
   - *Files*: new `src/server/data/admin-moderation.ts` (or add function to existing data module), new `src/app/(admin)/admin/moderation/[id]/page.tsx`
   - *Details*:
     - `getAdminCampaignModerationDetail(id)` (`requireStaff` called in page, or helper assumes id):
       - Query `prisma.campaign.findUnique({ where: { id } })` include:
         - `client`, `businessProfile`, `inventory`
         - `mediaAssets: { include: { asset: true }, orderBy: { sortOrder: "asc" } }`
         - `radioBooking` with `station`, `category`, `option`, `timeSlot`, `mediaAsset`
         - `quotes` (latest/all), `invoices`, `statusEvents` (with actor)
       - Return typed view with campaign core fields (campaignNumber, name, status/statusLabel, channel, objective, targetLocation, budget, currency, duration, startDate/endDate, productService, targetAudience, contactName/Email/Phone, notes, creativeAssetUrl, creativeAssetType, createdAt), client/business/inventory names, quote/invoice summaries, status events, radio booking details, and media list (`id`, `kind`, `mime`, `url`, `storageKey`, `bytes`, `width`, `height`, `durationSec`, `fieldKey`, `createdAt`, `source` = campaign link vs radio booking).
     - Page `src/app/(admin)/admin/moderation/[id]/page.tsx` (server component, `export const dynamic = "force-dynamic"`; `requireStaff()`; async params `Promise<{ id: string }>`):
       - `notFound()` if missing.
       - Back link to `/admin/moderation`.
       - Header: campaign name, campaign number, status badge, channel, budget, submitted date, advertiser/business.
       - Details grid/sections: objective, target location, duration/schedule, product/service, target audience, contact name/email/phone, notes, inventory name/city.
       - Media section:
         - If `creativeAssetUrl` exists and not already in media list, show a creative link/card.
         - For each media asset: preview by kind — `IMAGE` `<img>`, `VIDEO` `<video controls>`, `AUDIO` `<audio controls>`, `DOCUMENT` link/icon; show mime, bytes, dimensions/duration, field key/source, and "Open / download" link to Cloudinary URL.
         - For radio booking mediaAsset show preview/audio + station/booking details.
       - Quote/invoice/status history summary cards (read-only).
       - Keep action controls on moderation list; detail page is view-focused (optionally include a link back to moderation).
   - *Dependencies*: Depends on Step 4.

### Phase 3: Campaign Media Cleanup in Media Inventory
6. **Add strict Cloudinary delete support**
   - *Files*: `src/server/storage/index.ts`
   - *Details*:
     - Add helper e.g. `deleteStoredFile(storageKey): Promise<{ success: boolean; error?: string }>` (or extend `deleteUploadedFile` to return status) that:
       - For Cloudinary keys (`resourceType/publicId`): configure Cloudinary, call `cloudinary.uploader.destroy(publicId, { resource_type, invalidate: true })`, treat `result: "ok"` / `"not found"` as success; return error message on failure/not configured.
       - For legacy local keys (`uploads/...`): keep best-effort unlink behavior and return success.
     - Keep existing `deleteUploadedFile` behavior for upload failure cleanup callers.
   - *Dependencies*: None.

7. **Add archived campaign media data helper**
   - *Files*: new `src/server/data/admin-media.ts` (or add to existing admin data)
   - *Details*:
     - `getCampaignMediaForCleanup()`:
       - Query `prisma.campaign.findMany({ where: { status: { in: ["REJECTED", "COMPLETED"] } }, include: { mediaAssets: { include: { asset: true } }, radioBooking: { include: { mediaAsset: true, station: { select: { name: true, city: true, state: true } } } }, client: { select: { name: true } }, user: { select: { name: true, email: true } }, businessProfile: { select: { name: true } } }, orderBy: { updatedAt: "desc" } })`.
       - Flatten/dedupe assets by asset id; include campaign id/name/campaignNumber/status/statusLabel/channel/business/client names; asset id/kind/mime/url/storageKey/bytes/width/height/durationSec/createdAt; source (`Campaign media`, `Radio booking media`), fieldKey.
       - Filter out non-Cloudinary assets? Requirement Cloudinary media: include assets whose `url` includes `res.cloudinary.com` or storageKey resource type prefix; legacy local assets may still be shown/labelled or skipped — plan: only list Cloudinary-backed assets (`parseCloudinaryStorageKey(asset.storageKey) !== null` or URL host res.cloudinary.com) since deletion manages Cloudinary storage; show count/total bytes.
       - Return summary totals (asset count, total bytes) + item list.
   - *Dependencies*: Depends on Step 6.

8. **Add admin delete media server action**
   - *Files*: new `src/server/actions/admin-media.ts`
   - *Details*:
     - `deleteCampaignMediaAssetAction(assetId: string)`:
       - Authorize admin/staff session (`requireStaff` or session role check; consistent with `/admin` access).
       - Validate asset id; find MediaAsset with campaignLinks.campaign statuses and radioBookings.campaign statuses; only allow deleting assets belonging to `REJECTED` or `COMPLETED` campaigns (server-side enforcement, not just UI).
       - Call strict Cloudinary deletion `deleteStoredFile(asset.storageKey)`; if failure return `{ success: false, error }` and do not alter DB.
       - On success in transaction:
         - Clear `Campaign.creativeAssetUrl` / `creativeAssetType` to `null` where `creativeAssetUrl === asset.url` (so campaign doesn't keep dead link).
         - Delete `MediaAsset` row (cascades `CampaignMediaAsset`; `RadioBooking.mediaAssetId`/`PortfolioItem.mediaAssetId` onDelete SetNull).
         - Create `AuditLog` action `CAMPAIGN_MEDIA_DELETED` with admin id, target type MediaAsset, target id, details including campaign(s)/url/size.
       - Revalidate `/admin/inventory`, `/admin/moderation`, `/portal/campaigns` and related campaign detail paths.
       - Return `{ success: true }` or clear error.
   - *Dependencies*: Depends on Steps 6–7.

9. **Refactor `/admin/inventory` into server page + client tabs with Campaign Media manager**
   - *Files*: `src/app/(admin)/admin/inventory/page.tsx` (convert server component), new `src/app/(admin)/admin/inventory/InventoryClient.tsx` (or `CampaignMediaManager.tsx` + directory component)
   - *Details*:
     - Server `page.tsx`: `requireStaff()`; fetch `getCampaignMediaForCleanup()`; render client component with data.
     - Client component:
       - Header: "Media Inventory" / "Media Storage & Inventory".
       - Tabs: **Campaign Media** (default) and **Inventory Directory** (preserve existing static inventory table/list as second tab).
       - Campaign Media tab:
         - Summary badges: total Cloudinary assets, total storage size, counts rejected vs completed.
         - Filters/search: search by campaign name/number/client/file id/field key; status filter All / Rejected / Completed; media kind filter All / Image / Video / Audio / Document.
         - Asset cards/table rows: preview (`<img>`, `<video controls>`, `<audio controls>`, document icon/link), kind/mime/size/dimensions/duration, Cloudinary URL link, associated campaign name/number + status badge + channel, source (`Campaign media` / `Radio booking media`), uploaded date.
         - **Delete from Cloudinary** button per asset with confirm dialog naming campaign/file; calls `deleteCampaignMediaAssetAction(asset.id)`; loading state; on success remove item/refresh via `router.refresh()` and notice; on failure show error.
         - Empty state when no qualifying media.
       - Keep existing Inventory Directory content intact under its tab.
   - *Dependencies*: Depends on Steps 7–8.

### Phase 4: Verification
10. **Automated checks**
    - *Details*:
      - `npx tsc --noEmit`
      - `npm test`
      - `npm run build` (stop dev server if Prisma DLL lock)
      - No schema changes required (`npx prisma generate` not needed unless schema changed).
    - *Dependencies*: Depends on Steps 1–9.

11. **Manual verification**
    - *Details*:
      - Admin sidebar/mobile dock: removed five modules are gone; `/admin/channel-specs`, `/admin/trust`, `/admin/pop`, `/admin/adboosters`, `/admin/marketplace` no longer available; dashboard quick links no longer point to removed modules; `Campaign Moderation` has no `3 New`/`3` badge.
      - `/admin/moderation`: **All Campaigns** tab is first and default; all campaigns shown as cards; clicking a card opens `/admin/moderation/[id]` detail page; campaign details and all media (images/video/audio/PDF plus radio booking media) preview/open correctly; existing quote/reject/revision/radio approve/reject buttons still work and don't accidentally navigate.
      - `/admin/inventory`: Campaign Media tab (default) lists Cloudinary assets from REJECTED and COMPLETED campaigns only; search/filters work; previews render; **Delete from Cloudinary** removes asset from Cloudinary and DB (`MediaAsset`/links/campaign creative URL cleared) and audit log is created; non-eligible status campaigns don't appear and direct action rejects them; Inventory Directory tab still works.
      - Verify delete failure path (e.g. misconfigured Cloudinary env in test) returns error without DB deletion.
    - *Dependencies*: Depends on Step 10.

## Relevant Files & Symbols
- `src/app/(admin)/AdminShell.tsx`: `navigation` array, `mobileDockTabs`, badge config.
- `src/app/(admin)/admin/page.tsx`: Quick links section (`/admin/pop`, `/admin/adboosters` links).
- Delete admin route folders: `src/app/(admin)/admin/channel-specs/`, `trust/`, `pop/`, `adboosters/`, `marketplace/`.
- `src/app/(admin)/admin/moderation/ModerationClient.tsx`: `TabKey`, `activeTab`, `tabs`, campaign card rendering.
- `src/server/data/admin-moderation.ts` (new): `getAdminCampaignModerationDetail`.
- `src/app/(admin)/admin/moderation/[id]/page.tsx` (new): admin campaign detail + media gallery.
- `src/server/storage/index.ts`: strict delete helper (`deleteStoredFile`) / Cloudinary destroy behavior.
- `src/server/data/admin-media.ts` (new): `getCampaignMediaForCleanup`, media/asset view types.
- `src/server/actions/admin-media.ts` (new): `deleteCampaignMediaAssetAction`.
- `src/app/(admin)/admin/inventory/page.tsx` + new `InventoryClient.tsx`: server data fetch + tabbed Campaign Media cleanup manager + existing directory tab.
- `src/lib/campaign-status.ts`: `campaignStatusLabel`, `campaignStatusBadgeClass` for moderation/media views.
- `src/lib/booster-status.ts` / design tokens: status badge classes for templates.
- `prisma/schema.prisma`: reference `Campaign`, `CampaignMediaAsset`, `MediaAsset`, `RadioBooking`, `AuditLog`; no schema changes.
- `src/server/storage/keys.ts`: `parseCloudinaryStorageKey` for identifying Cloudinary assets.

## Verification Plan
1. **Automated Tests**:
   - `npx tsc --noEmit`
   - `npm test`
   - `npm run build`
2. **Manual Verification**:
   - Removed admin modules absent from nav/routes/dashboard; moderation badge removed.
   - Moderation All Campaigns first/default; clickable cards open campaign detail with media; existing actions work.
   - Inventory Campaign Media lists only REJECTED/COMPLETED campaign Cloudinary assets; delete removes Cloudinary file + DB links and logs audit; filters/previews work; directory tab intact.

## Context & Decisions Log
- **2026-12-28**: User requirements (verbatim):
  - "at the admin side, take off the listed modules 1. Channel Specs 2. Trust & Dispute 3. Proof of Performance 4. AdBooster Network 5. Marketplace Moderation"
  - "in the `/admin/moderation` first `All Campaign` tab should be the first secondly display all the the campaigns in a card, also they should be a view page to view the campaign details and media provided when a user clicks on the campaign card. at the side bare remove the badge `3 New` in the `Campaign Moderation` nav"
  - "In the `Media Inventory` module let the module display al the media uploaded into cloudinary form all the campaigns that wer rejected, and approved but completed campaigns so that the admin user can manage by deleting the file from cloudinary for storage management."
- **2026-12-28**: Decision: removed modules are removed from admin navigation, dashboard quick links, and admin route folders, while shared backend/server actions/data used by other features stay intact.
- **2026-12-28**: Decision: Campaign Media inventory includes media assets linked to campaigns with status `REJECTED` or `COMPLETED` (only Cloudinary-backed assets), from both `CampaignMediaAsset` links and `RadioBooking.mediaAsset`; delete requires success from Cloudinary before DB cleanup.
- **2026-12-28**: Decision: keep the existing static Inventory Directory as a secondary tab so the Media Inventory page retains its previous content while defaulting to the new Campaign Media cleanup manager.

## Key Decisions & Trade-offs
- **Module removal scope**: remove admin UI/routes only, not shared backend logic, avoiding breaking other features (finance disputes, booster/marketplace workflows, channel config used by campaign forms).
- **Moderation cards**: overlay link on cards with `relative z-10` action regions keeps existing inline moderation actions functional while making the whole card open the new detail page.
- **Media cleanup safety**: server-side status check plus strict Cloudinary delete result before DB deletion prevents divergence; delete removes `MediaAsset` and clears `Campaign.creativeAssetUrl` references, with audit logging.
- **No schema change**: existing `MediaAsset`, `CampaignMediaAsset`, `RadioBooking.mediaAssetId` relations already capture needed media data.
