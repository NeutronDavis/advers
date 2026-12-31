# Plan: Billboard Quantity Input Color, AdBooster Carousel Layout & ADVERS Post Request Attachments

**Status**: Completed

## Summary (TL;DR)
Three UI/functionality refinements:

1. **Billboard quantity input visibility**: change the quantity number input text color on the billboard detail booking panel (`Book this billboard`) to the Advers brand orange so it is readable against the dark panel.
2. **AdBooster dashboard ADVERS Posts layout**:
   - Match how ADVERS Posts display on the client side: use the mobile `PromoCarousel` on mobile and the desktop `AdversPostsWidget` on desktop.
   - Desktop order: **KPI cards first**, then ADVERS Posts widget.
   - Mobile order: **ADVERS Posts carousel first**, then KPI cards.
3. **ADVERS Posts request attachment**:
   - Add an optional file upload to the `Request to Advertise` modal.
   - Store attachment metadata against the Admin Inbox `Feedback` mail record.
   - Admin Inbox detail view previews the attachment (image/video/audio/PDF where supported) and provides a download/open button.

## Scope

### In Scope
- Billboard booking quantity input color fix.
- AdBooster dashboard responsive ordering of ADVERS Posts carousel vs KPI cards, using the same mobile/desktop components as the client dashboard.
- Request form attachment upload using existing Cloudinary-backed media upload flow.
- New nullable `Feedback` attachment fields in Prisma.
- Admin Inbox DTO/mapping and attachment preview/download UI.
- Verification (`prisma generate`, `db push`, `tsc`, tests, build).

### Out of Scope
- Changes to ADVERS Posts carousel content/design beyond using existing client components on the AdBooster dashboard.
- Changing billboard pricing/booking logic.
- Adding new external storage providers; reuse existing `uploadMediaAssetAction` / media storage.

## User Decisions (verbatim)
- “in `/channels/static-billboards/cmyam1nds00069x69bnhnlszu` for instance at the `Book this billboard` section, the Number of the rate fild is not visible, the client cant see it because it it whice alongside with the field background color, you can make the content of the number field to have the brand orange color”
- “the ADVERS post on the AdBooster dashboard is still displaying the big card on mobile view, use the exactly way it is display on client side, and note, the KPI should should come first on desktop mode but the onmobie the mobile advers post display first”
- “i would like the advers post request form to take file, which meand that the admin inbox will also preview and download file”

## Implementation Steps

### Phase 1: Billboard Quantity Input Color
1. **Fix number input text color**
   - File: `src/app/(portal)/portal/channels/[slug]/[partnerId]/PartnerDetailClient.tsx`
   - Locate the `#billboardQuantity` input in the `Book this billboard` sticky panel.
   - Change its text color class from `text-[var(--color-neutral-content)]` to brand orange: `text-[var(--portal-gold)]` (maps to `--advers-orange: #f26a3d`) and add `caret-[var(--portal-gold)]`.
   - Keep dark background/border and centered bold font; optionally set `focus:outline-none focus:border-[var(--portal-gold)]` for clarity.
   - Depends on: none.

### Phase 2: AdBooster Dashboard Carousel Layout
2. **Responsive client-style ADVERS Posts on `/booster`**
   - File: `src/app/booster/page.tsx`
   - Imports:
     - `PromoCarousel` from `src/components/portal/overview/PromoCarousel.tsx` (client mobile style).
     - Keep `AdversPostsWidget` from `src/components/portal/AdversPostsWidget.tsx` (desktop style).
   - **Profile dashboard view**:
     - Keep the welcome header at top.
     - After header, render:
       - Mobile-only block: `<div className="lg:hidden"><PromoCarousel posts={posts} /></div>` **before** the KPI grid.
       - KPI grid (existing `stats.map` section) — moves after mobile carousel in DOM; visible on desktop before widget.
       - Desktop-only block: `<div className="hidden lg:block"><AdversPostsWidget posts={posts} /></div>` **after** the KPI grid.
     - Resulting visual order:
       - Desktop: Header → KPI cards → ADVERS Posts desktop widget.
       - Mobile: Header → ADVERS Posts mobile carousel → KPI cards.
   - **No-profile onboarding view**:
     - Keep onboarding card; show mobile carousel on mobile (`lg:hidden`) and desktop widget on desktop (`hidden lg:block`) so mobile uses the same compact client-style carousel rather than the big desktop card.
   - Ensure `getPublishedAdversPosts("DASHBOARD", 6)` remains fetched once in the page Promise.all.
   - Depends on: none.

### Phase 3: ADVERS Posts Request Attachment Storage & Server Action
3. **Add attachment fields to Feedback schema**
   - File: `prisma/schema.prisma`
   - Add nullable fields to `model Feedback`:
     - `attachmentUrl String? @db.Text`
     - `attachmentName String? @db.VarChar(255)`
     - `attachmentMime String? @db.VarChar(120)`
     - `attachmentKind String? @db.VarChar(20)` — `IMAGE` / `VIDEO` / `AUDIO` / `DOCUMENT`
     - `attachmentBytes Int?`
     - `attachmentAssetId String?` — optional MediaAsset id for traceability
   - Run `npx prisma generate` and `npx prisma db push`.
   - Depends on: none.

4. **Extend request action to validate and store attachment metadata**
   - File: `src/server/actions/advers-post-requests.ts`
   - Extend `RequestSchema` with optional:
     - `attachmentAssetId: z.string().trim().optional()`
     - `attachmentName: z.string().trim().max(255).optional()`
   - In `submitAdversPostRequestAction`:
     - If `attachmentAssetId` is provided:
       - Query `prisma.mediaAsset.findFirst({ where: { id: attachmentAssetId, ownerId: session.id } })`.
       - If not found/owned by another user → return error `"Attachment upload is invalid. Upload the file again."`.
       - Validate `asset.kind` is one of `IMAGE`, `VIDEO`, `AUDIO`, `DOCUMENT`; store:
         - `attachmentUrl = asset.url`
         - `attachmentName = data.attachmentName || "Attachment"`
         - `attachmentMime = asset.mime`
         - `attachmentKind = asset.kind`
         - `attachmentBytes = asset.bytes`
         - `attachmentAssetId = asset.id`
     - Include attachment note in Feedback `message` if attached (e.g. `Attachment: <fileName>`).
     - Admin notification body mentions if a file was attached.
   - Keep request optional attachment; requests without files still work.
   - Depends on Step 3.

### Phase 4: Request Form File Upload UI
5. **Add file upload to ADVERS Posts request modal**
   - File: `src/components/portal/AdversPostRequestModal.tsx`
   - Import `uploadMediaAssetAction` from `@/server/actions/media` and `MediaAssetDTO` type.
   - State:
     - `attachmentAsset: MediaAssetDTO | null`
     - `attachmentName: string`
     - `uploadingAttachment: boolean`
     - `attachmentError: string | null`
   - UI section in form (before submit buttons):
     - Label “Attachment (optional)” with helper copy: image, video, audio or PDF.
     - File input accept existing supported media MIME types:
       - Images: JPEG/PNG/WebP/GIF
       - Videos: MP4/WebM/MOV
       - Audio: MP3/MP4/WAV/OGG
       - Document: PDF
     - On file selection:
       - Clear previous error; upload via `uploadMediaAssetAction(FormData)`.
       - Validate returned `asset.kind` is IMAGE/VIDEO/AUDIO/DOCUMENT; reject otherwise.
       - Save `attachmentAsset`, `attachmentName = file.name`.
     - When attached, show a compact preview card:
       - Image thumbnail (`<img>`), video/audio preview, or PDF/document file chip.
       - File name + size; Remove/Replace controls.
     - Disable submit while uploading; show loading state.
   - On submit, send existing fields plus optional `attachmentAssetId` and `attachmentName` to `submitAdversPostRequestAction`.
   - On successful send, clear attachment state; close/reset list as before.
   - Depends on Step 4.

### Phase 5: Admin Inbox Attachment Preview & Download
6. **Expose attachment fields in Admin Inbox data**
   - Files:
     - `src/app/(admin)/admin/inbox/page.tsx`
     - `src/app/(admin)/admin/inbox/InboxClient.tsx`
     - `src/lib/types/dto.ts` (update shared `FeedbackDTO` optional fields if applicable)
   - Extend `DatabaseFeedbackDTO` with nullable optional fields:
     - `attachmentUrl?: string | null`
     - `attachmentName?: string | null`
     - `attachmentMime?: string | null`
     - `attachmentKind?: string | null`
     - `attachmentBytes?: number | null`
     - `attachmentAssetId?: string | null`
   - Map all new `Feedback` Prisma fields in `admin/inbox/page.tsx`.
   - Optional: in message list, show a small paperclip/attachment indicator next to messages that include an attachment.

7. **Render preview and download in Admin Inbox detail panel**
   - File: `src/app/(admin)/admin/inbox/InboxClient.tsx`
   - Add an **Attachment** section in selected inquiry details (between message body and internal note or directly after message body) when `attachmentUrl` exists:
     - Header row: attachment icon + file name + kind/size + **Download** button:
       - `<a href={attachmentUrl} download={attachmentName || undefined} target="_blank" rel="noopener noreferrer">Download</a>`
     - Preview by `attachmentKind` / MIME:
       - `IMAGE`: responsive `<img src=... alt=... className="max-h-80 rounded-xl object-contain">` inside bordered preview box.
       - `VIDEO`: `<video src=... controls className="w-full max-h-80 rounded-xl">`.
       - `AUDIO`: `<audio src=... controls className="w-full">`.
       - `DOCUMENT` (PDF): `<iframe src=... title={attachmentName} className="w-full h-96 rounded-xl border">` plus “Open in new tab / Download” fallback link.
       - Any other/unknown kind: file chip with Download/Open link.
   - Ensure admin inbox detail remains usable on mobile.
   - Depends on Steps 3–6.

### Phase 6: Verification
8. **Automated checks**
   - `npx prisma generate`
   - `npx prisma db push`
   - `npx tsc --noEmit`
   - `npm test`
   - `npm run build`
   - Add/update unit tests if a file-kind/attachment validation helper is extracted (e.g. ensure only IMAGE/VIDEO/AUDIO/DOCUMENT accepted, schema rejects oversized/unknown names).

9. **Manual verification**
   - Open a billboard detail page (e.g. `/portal/channels/static-billboards/[id]`):
     - Confirm quantity number text is visible in brand orange on the dark `Book this billboard` panel.
   - AdBooster dashboard (`/booster`):
     - Mobile width: ADVERS Posts compact client-style carousel appears first, before KPI cards.
     - Desktop width: KPI cards appear first, followed by the desktop ADVERS Posts widget.
     - Client dashboard still shows existing client-style mobile carousel / desktop widget unchanged.
   - ADVERS Posts request modal:
     - Submit request without attachment; appears in `/admin/inbox` as before.
     - Submit request with image, video, audio, and PDF attachment; each appears as a new Admin Inbox message.
     - In Admin Inbox detail: verify preview renders appropriately and Download/Open works for each file type.
     - Verify attached files are only accepted when uploaded by the signed-in requestor.

## Relevant Files & Symbols
- `src/app/(portal)/portal/channels/[slug]/[partnerId]/PartnerDetailClient.tsx` — `#billboardQuantity` input classes.
- `src/app/booster/page.tsx` — responsive ordering with `PromoCarousel` and `AdversPostsWidget`.
- `src/components/portal/overview/PromoCarousel.tsx` — client mobile carousel reused on AdBooster mobile.
- `src/components/portal/AdversPostsWidget.tsx` — client desktop carousel reused on AdBooster desktop.
- `prisma/schema.prisma` — `model Feedback` attachment fields.
- `src/server/actions/advers-post-requests.ts` — `RequestSchema`, `submitAdversPostRequestAction`.
- `src/components/portal/AdversPostRequestModal.tsx` — request form file upload UI.
- `src/server/actions/media.ts` — existing `uploadMediaAssetAction` reused for uploads.
- `src/lib/types/dto.ts` — `FeedbackDTO` optional attachment fields.
- `src/app/(admin)/admin/inbox/page.tsx` — feedback mapping to `DatabaseFeedbackDTO`.
- `src/app/(admin)/admin/inbox/InboxClient.tsx` — attachment preview/download section + optional list indicator.

## Key Decisions
- Brand orange = `var(--portal-gold)` / `var(--advers-orange)` (`#f26a3d`).
- AdBooster dashboard uses the same client carousel components rather than the desktop widget on mobile; responsive CSS controls ordering (desktop KPIs first, mobile post carousel first).
- Request attachments reuse existing media upload/Cloudinary storage; file metadata stored on `Feedback` for Admin Inbox rendering. Accepted file types align with existing media library supported formats (images, videos, audio, PDF); files remain optional.
- Admin “mail” preview is rendered inline in the Inbox detail panel with an explicit Download/Open action; external cross-origin download behavior falls back to opening the file in a new tab.
