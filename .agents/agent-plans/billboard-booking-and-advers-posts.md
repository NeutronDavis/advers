# Plan: Billboard Booking (Days/Weeks/Months), Creative Upload, Admin Billboard Types & ADVERS Posts Carousel

**Status**: Completed

## Summary (TL;DR)
This plan updates two areas:

1. **Billboard inventory & booking flow**
   - Remove availability/time-slot management and display from billboard channels.
   - Add a **Billboard type** (`Digital` / `Static`) selector to the admin billboard form using the existing `MediaInventory.channel` column as the source of truth.
   - Add **Orientation** (`Portrait` / `Landscape`) to billboard inventory.
   - Billboards are billed using the admin-selected period (`per_day`, `per_week`, or `per_month`).
   - Client billboard detail page shows a quantity selector matching the billing period, computes and displays the total bill, requires a creative upload (**image for static; image or video for digital**), and allows booking from that page.
   - Booking opens the campaign modal prefilled with the selected placement, billing quantity/duration, total budget, and uploaded creative; server-side validation recomputes the total and verifies the uploaded asset kind.

2. **ADVERS Posts carousel**
   - Admin ADVERS Posts form replaces the `Image URL` field with a **media file upload** supporting image or video.
   - Carousel always shows an initial **request-to-advertise** slide with a CTA button.
   - Published ADVERS Posts appear on both the **client dashboard** and the **AdBooster dashboard**, with image/video playback.
   - The request CTA opens a request form that records an Admin Inbox message/mail and notifies admins.

## User Decisions (verbatim)
- “remove the Availability & time slots in billboard, remove it form the form.”
- “Also at the client side whn clike on static billboard for instace and then select an uploaded billboard, they should be able to select how many weeks they want because the price is per weeks and the page should display to the clent the total sum of the bill, note for a client to book a billbord, they need to upload a file, for static bilboard, it should be an image but for the other it should be a video.”
- “For admin .. allow admin will uploading billboard type.. to specify portrait or landscape.”
- “the billbord form seems to be the same for both digital and static, they should be a bilboard type foreld to select either static or digital, with this it can be sorted out and when the client clicks on Digital bilboard they will only see all the registerd digital billboards”
- “the ADVERS POSTS display on the client dashboard page suppose to display the avert posted by advers at the admin section and they should always be an initial carosel that has a button for a clent to request for thier product to be advertised in the application. At the admin ADVERS Posts form make the `Image URL` field to be a file upload and note the post can either be an image of a video because it will be displayed as a caroucel. I want the ADVRES post to aslo be displayed at the adbooster dashboard an not just for the client dashboard”
- Clarifications:
  1. Billboard rate can be **monthly, weekly, or daily**.
  2. Client selects how many months/weeks/days **on the billboard detail page** (`/portal/channels/[slug]/[partnerId]`), sees the summed price, uploads a file there, and clicks the book button. Static = image only; digital = image or video.
  3. ADVERS Posts request button should open a request form and send the request to the **admin inbox as a mail**.

## Scope

### In Scope
- Remove billboard availability/time-slot UI and admin slot management for billboards.
- Admin billboard form:
  - Billboard type selector (`DIGITAL_BILLBOARD` / `STATIC_BILLBOARD`)
  - Orientation selector (`PORTRAIT` / `LANDSCAPE`)
  - Billing period restricted to `per_day`, `per_week`, `per_month`
  - Existing billboard image upload retained
  - Remove “Available slots” field and billboard slot action
- Client billboard detail page:
  - Billing-period-aware quantity selector
  - Live total bill
  - Required creative upload (static: image; digital: image or video)
  - Book button that opens campaign modal with prefilled booking context
- Server-side billboard booking validation:
  - Quantity validation
  - Server-computed total overriding client-supplied budget
  - Required uploaded asset validation and kind matching
- ADVERS Posts:
  - `MediaInventory.orientation` and `AdversPost.mediaType` schema additions
  - Admin post media upload (image/video) replacing Image URL input
  - Shared carousel with initial request slide + image/video support
  - Display on client dashboard (desktop + mobile) and AdBooster dashboard
  - Request form stored as Admin Inbox message/mail + admin notification
- Database migration via `prisma db push`, tests, typecheck, build.

### Out of Scope
- Payment/cart changes for billboard bookings (existing campaign approval → invoice → Paystack flow remains).
- Actual external SMTP email delivery; the app currently simulates email notification channels. “Mail” means an Admin Inbox `Feedback` message plus admin notification records.
- Changing pricing for non-billboard channels or removing time slots from TV/radio/newspaper/podcast.
- Rebuilding existing campaign/advertiser dashboard features not mentioned.
- Per-24-hour normalization across non-billboard channels.

## Implementation Steps

### Phase 1: Schema & Shared Validation
1. **Add schema fields**
   - Files: `prisma/schema.prisma`
   - Add to `MediaInventory`:
     - `orientation String? @db.VarChar(20)` — values `"PORTRAIT"` / `"LANDSCAPE"`.
   - Add to `AdversPost`:
     - `mediaType String @default("IMAGE") @db.VarChar(20)` — values `"IMAGE"` / `"VIDEO"` (existing rows default to IMAGE; nullable/optional only if needed for legacy posts without media).
   - Add `FeedbackType.ADVERS_POST_REQUEST` enum value for request mail differentiation (if preferred, reuse `OTHER` + `source="ADVERS_POSTS_REQUEST"`; plan target is explicit enum value).
   - Run `npx prisma generate` and `npx prisma db push`.
   - Depends on: none.

2. **Update channel validation schemas**
   - Files: `src/lib/validations/channels.ts`
   - Extend `channelInventorySchema` with:
     - `orientation` enum `PORTRAIT | LANDSCAPE`, required for billboard placements (validate in `superRefine`).
     - Keep `channel` accepting only billboard channels when billboard form; non-billboard unchanged.
     - Billboard `unitType` validation restricted to `per_day | per_week | per_month` when channel is billboard.
     - `availableSlots`: for billboards, do not require/use in form; default to existing value or `1` server-side.
   - Add validation helper for billboard booking quantity (`integer >= 1`, with reasonable max e.g. 365 days / 52 weeks / 24 months).
   - Add ribbon/billboard creative validation helper if useful: static requires `IMAGE`; digital accepts `IMAGE` or `VIDEO`.
   - Depends on Step 1.

### Phase 2: Admin Channels & Rates Billboards
3. **Update admin channel data/DTOs and actions**
   - Files: `src/server/data/admin-channels.ts`, `src/server/actions/admin-channels.ts`
   - Add `orientation` to `AdminChannelInventoryDTO`, Prisma selects and mapping.
   - `saveChannelInventoryAction`:
     - Save selected `channel` (billboard type) from form instead of forcing active tab channel.
     - Save `orientation`.
     - For billboards, set `unitType` from allowed billboard periods and keep `availableSlots` default/existing (not edited in billboard form).
   - `saveChannelSlotAction`: reject when target inventory is a billboard (`DIGITAL_BILLBOARD` / `STATIC_BILLBOARD`) with “Billboard placements do not use time slots.”
   - Keep non-billboard slot/availability behavior unchanged.
   - Revalidate `/admin/channels`, `/portal/channels` layout, `/portal/explore`, `/portal/dashboard`, `/portal/campaigns`.
   - Depends on Steps 1–2.

4. **Update admin billboard UI**
   - Files: `src/app/(admin)/admin/channels/AdminChannelsClient.tsx`
   - Billboard form changes:
     - Add **Billboard type** select: Digital billboard / Static billboard. Default to active tab when creating; prefill from `editing.channel` when editing. On save, active tab list updates because saved `channel` determines where it appears.
     - Add **Orientation** select: Portrait / Landscape (required).
     - Restrict billing period options for billboards to `Per day`, `Per week`, `Per month`.
     - Remove **Available slots** input for billboards.
     - Keep existing billboard image upload/preview.
   - Billboard placement cards:
     - Remove **Slots** button; keep Edit/Quick rate/Delete.
     - Display orientation and billing period clearly.
     - Show card under the correct channel tab based on saved channel.
   - Admin Channels page guidance text updated: billboards are managed by rate period, not time slots.
   - Depends on Step 3.

### Phase 3: Client Billboard Detail, Pricing & Creative Booking
5. **Remove billboard time-slot display/data from client channel pages**
   - Files:
     - `src/server/data/channels.ts`
     - `src/app/(portal)/portal/channels/[slug]/ChannelPartnersClient.tsx`
     - `src/app/(portal)/portal/channels/[slug]/[partnerId]/PartnerDetailClient.tsx`
     - `src/app/(portal)/portal/channels/[slug]/[partnerId]/page.tsx` (if needed for route data)
   - Add `orientation` and keep `imageUrl`, `dimension`, `ratePerUnit`, `unitType` in `MediaPartnerView` / detail view.
   - For billboard channels:
     - Do not load or display time slots.
     - Remove “Availability & time slots” card, slot radio selection, “Availability” detail card, and “Select a time” sticky copy.
     - Channel card replaces availability slot count with billing period/rate info (e.g. “₦25,000 per week”) and orientation/dimension.
   - Non-billboard channels keep existing slot selection behavior.
   - Depends on Steps 2–3.

6. **Add billboard booking panel on detail page**
   - Files: `src/app/(portal)/portal/channels/[slug]/[partnerId]/PartnerDetailClient.tsx`
   - When `isBillboardPartner`:
     - Determine billing period from `partner.unitType`:
       - `per_day` → quantity label “Number of days”
       - `per_week` → “Number of weeks”
       - `per_month` → “Number of months”
       - Fallback: treat unknown unit as single quantity/period and display raw label.
     - Quantity input/stepper (default 1, integer minimum 1).
     - Display:
       - Unit rate (`formatNaira(partner.ratePerUnit)` + unit label)
       - Quantity
       - **Total bill** = unit rate × quantity (computed live; use safe integer math; display with `formatNaira`).
     - Creative upload section:
       - Static billboard: accept only images (`image/jpeg,image/png,image/webp`), reject non-image.
       - Digital billboard: accept images or videos (`image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime`), reject other kinds.
       - Use existing `uploadMediaAssetAction` with preview, file metadata, Remove/Replace controls.
       - Display validation error if wrong file kind or upload fails.
     - Enable **Book billboard** button only when quantity valid and required creative uploaded.
     - On click: open campaign creation modal with a booking payload: `channel`, `inventoryId`, `billingQuantity`, `duration` string, `totalBill`, and uploaded `MediaAssetDTO` (id/url/kind). No `mediaSlotId` for billboards.
   - Requirements list dynamically reflects:
     - Static: print-ready image artwork.
     - Digital: image or video creative suitable for screen loop.
   - Depends on Steps 2–5.

7. **Extend campaign modal/context & server-side booking validation**
   - Files:
     - `src/context/CampaignContext.tsx`
     - `src/components/portal/CampaignCreateModal.tsx`
     - `src/server/actions/campaigns.ts`
     - `src/lib/channel-specs.ts`
     - `src/server/data/channel-specs.ts` / `scripts/seed-channel-specs.ts` (if defaults need updating)
   - Extend `CampaignContext` `openCreateModal` to accept an optional billboard booking payload (backward compatible for all existing callers). Store selected billboard quantity, total, uploaded asset, and prefill state.
   - Campaign modal:
     - When opened from billboard booking:
       - Prefill budget with server-computed total (and keep it synchronized/locked for billboard bookings).
       - Prefill duration as `${quantity} ${periodLabel}` (e.g. “3 weeks”).
       - Preload the uploaded creative into the matching FILE channel spec (`artwork` for static / `media_file` for digital) so Step 3 shows the uploaded file and satisfies required validation.
       - User can still complete campaign name/contact/business profile/notes, then submit.
       - For billboard channel requirements, enforce correct file accept attributes and labels: static image only; digital image or video.
     - If user opens campaign modal manually for a billboard channel without a selected billboard, require selecting a billboard or direct them to the channel detail page (or keep upload field required; plan implementation detail: show a validation message that a billboard placement must be selected).
   - `src/server/actions/campaigns.ts`:
     - Add `billingQuantity` optional field to create/draft input schema (billboard only).
     - For billboard campaigns with `inventoryId`:
       - Fetch `MediaInventory` by id and channel; require `status=OPERATIONAL`.
       - Validate `billingQuantity` integer >= 1.
       - Recompute total from `ratePerUnit * billingQuantity` server-side; override `budget` (do not trust client budget) and set `duration` from quantity + unitType.
       - Validate creative asset: billboard requires an uploaded media asset (channel config FILE field or supplied asset id); verify asset ownership and kind:
         - Static: `IMAGE` only.
         - Digital: `IMAGE` or `VIDEO`.
       - Store rate snapshot in `channelConfigJson.__rateSnapshot` including `orientation`, `ratePerUnit`, `unitType`, `billingQuantity`, `totalBill`, `capturedAt`.
     - Do not permit billboard `mediaSlotId`; ignore/reject supplied slot for billboards.
   - Update `getRatePreviewAction` / preview card for billboard to show billing period and support no slot.
   - Update default `DEFAULT_CHANNEL_SPECS`:
     - `DIGITAL_BILLBOARD`: file field label “Screen creative (image or video)”, mediaKind maybe allow image/video — validation handled server-side; accept images + videos.
     - `STATIC_BILLBOARD`: image-only accept; label “Artwork / poster (image)”.
   - Depends on Steps 1–6.

### Phase 4: ADVERS Posts Media Upload & Carousel
8. **Admin ADVERS Posts upload + schema/data updates**
   - Files:
     - `src/server/data/posts.ts`
     - `src/server/actions/advers-posts.ts`
     - `src/app/(admin)/admin/posts/AdminPostsClient.tsx`
   - Add `mediaType` to `AdversPostView` and Prisma mapping (`IMAGE` / `VIDEO`, default `IMAGE` for legacy rows).
   - `PostSchema`:
     - Replace/accept `mediaUrl` (or continue using `imageUrl` DB field as media URL but rename UI/payload; keep backward compatibility) and `mediaType` enum `IMAGE | VIDEO`.
     - Keep optional; validate URL/uploaded asset.
   - Admin form:
     - Replace **Image URL** text input with **Media upload** file input accepting images and videos.
     - Upload through existing `uploadMediaAssetAction`; show image/video preview; allow Replace/Remove.
     - Reject unsupported kinds (only IMAGE/VIDEO).
     - On edit, preload existing media URL and mediaType.
   - Revalidate `/admin/posts`, `/portal/dashboard`, `/booster` after create/update/publish/archive.
   - Depends on Step 1.

9. **Request-to-advertise mail flow**
   - Files:
     - New server action: `src/server/actions/advers-post-requests.ts` (or extend `advers-posts.ts`)
     - New UI component: `src/components/portal/AdversPostRequestModal.tsx` (or inside carousel)
     - Possibly `src/lib/notifications.ts`
   - Add a request form modal launched from the initial carousel CTA:
     - Fields: product/business name, contact email, phone, message/product details (prefill from signed-in user/client where available).
     - Submit calls server action:
       - Creates `Feedback` row in Admin Inbox:
         - `type = ADVERS_POST_REQUEST` (add enum) or `OTHER` with `source="ADVERS_POSTS_REQUEST"`; `status = NEW`
         - `name`, `email`, `phone`, `company` from session/user input
         - `message` includes product/advert details
         - `packageInterest = "ADVERS Posts advertising request"` (so Admin Inbox shows clear context)
       - Calls `notifyAdmins` with event `ADVERS_POST_REQUEST`, title “New ADVERS Posts advertising request”, body linking to `/admin/inbox`.
       - Optionally create EMAIL-channel notification records for admins (using existing simulated email channel behavior); note actual external SMTP is not configured.
     - Admin Inbox already lists `Feedback` rows; ensure new request appears as a new mail/message with `NEW` status and shows product details.
   - Depends on Step 1.

10. **Shared ADVERS Posts carousel on client + AdBooster dashboards**
   - Files:
     - `src/components/portal/AdversPostsWidget.tsx`
     - `src/components/portal/overview/PromoCarousel.tsx`
     - New shared media renderer/component (or unify existing components), e.g. `src/components/portal/AdversPostsCarousel.tsx`
     - `src/app/(portal)/portal/dashboard/page.tsx`
     - `src/app/(portal)/portal/dashboard/DesktopDashboard.tsx`
     - `src/app/(portal)/portal/dashboard/MobileOverview.tsx`
     - `src/app/booster/page.tsx`
     - `src/server/data/posts.ts` if query helpers need placement flexibility
   - Behavior:
     - Always render an initial **request slide** first, even when zero published posts or while loading:
       - Title/description promoting advertising with Advers.
       - CTA button e.g. “Request to Advertise” opens `AdversPostRequestModal`.
     - Then render published posts as slides.
     - Support media:
       - `IMAGE`: render `<img>` with object-cover.
       - `VIDEO`: render `<video autoPlay muted loop playsInline controls>` (or click-to-play with muted/loop; ensure graceful browser fallback) with `object-cover`.
       - No media: branded fallback.
     - Carousel navigation dots/next-prev + auto-advance (existing behavior preserved).
   - Client dashboard:
     - Mobile uses shared carousel with initial request slide + posts.
     - Desktop replaces/updates `AdversPostsWidget` so it includes initial request slide + image/video support; keep existing client dashboard layout/theme.
   - AdBooster dashboard:
     - Fetch `getPublishedAdversPosts("DASHBOARD", 6)` in `src/app/booster/page.tsx` and render the same carousel widget.
     - Show it in the booster dashboard view (including onboarding/no-profile state if appropriate, or top of dashboard after profile exists; plan: show at top of `/booster` for both states so it is always visible to AdBoosters).
   - Depends on Steps 8–9.

### Phase 5: Tests & Verification
11. **Automated checks**
    - Unit tests:
      - Extend `src/lib/__tests__/channel-admin-validation.test.ts`:
        - Billboard orientation required and valid values.
        - Billboard billing units restricted to daily/weekly/monthly.
        - Existing billboard dimension/company/location rules still pass.
      - Add billboard pricing helper tests (new helper e.g. `src/lib/billboard-pricing.ts`):
        - `per_day` quantity days → total = rate × days
        - `per_week` → total = rate × weeks
        - `per_month` → total = rate × months
        - Invalid quantity rejected; server total overrides client budget.
      - Add tests for creative kind rules (static only IMAGE; digital IMAGE or VIDEO).
      - Add Advers Post media type validation tests if helper extracted.
    - Commands:
      - `npx prisma generate`
      - `npx prisma db push`
      - `npx tsc --noEmit`
      - `npm test`
      - `npm run build`

12. **Manual verification**
    - Admin Channels & Rates:
      - Add a billboard from Digital tab, switch Billboard type to Static, save; it appears under Static tab and not Digital.
      - Add/edit billboard with orientation Portrait/Landscape, image upload, daily/weekly/monthly billing period; no Availability/Time Slots UI for billboards.
      - Confirm client `/portal/channels/digital-billboards` shows only digital billboards and `/portal/channels/static-billboards` shows only static billboards.
    - Client billboard booking:
      - Open a static billboard detail page: choose days/weeks/months matching rate unit; total bill updates; upload image required; video rejected; Book opens campaign modal prefilled; submit creates campaign with correct budget/duration.
      - Open a digital billboard detail page: quantity selector and total bill; image or video accepted; non-media rejected; Book opens modal prefilled.
      - Confirm availability/time slots section is absent on billboard pages; non-billboard channels still work.
    - ADVERS Posts:
      - Admin create post with image upload and publish; create another with video upload and publish.
      - Client dashboard (desktop + mobile) shows initial request slide with working request button, plus image/video posts in carousel.
      - Booster dashboard shows the same carousel.
      - Submit request form → appears in `/admin/inbox` as a new mail/message and creates admin notification.
      - Publish/update/archive post reflects on both dashboards after refresh/revalidation.

## Relevant Files & Symbols
- `prisma/schema.prisma`: `MediaInventory` (`orientation`), `AdversPost` (`mediaType`), `FeedbackType`.
- `src/lib/validations/channels.ts`: `channelInventorySchema`, `isBillboardChannel`.
- `src/lib/billboard-pricing.ts` (new): billing-period quantity/total helpers.
- `src/server/data/admin-channels.ts`: `AdminChannelInventoryDTO`, `getAdminChannelsData`.
- `src/server/actions/admin-channels.ts`: `saveChannelInventoryAction`, `saveChannelSlotAction`, `updateChannelRateAction`.
- `src/app/(admin)/admin/channels/AdminChannelsClient.tsx`: `InventoryFormModal`, placement cards, slots actions.
- `src/server/data/channels.ts`: `MediaPartnerView`, `MediaPartnerDetailView`, `getChannelPartners`, `getChannelPartner`.
- `src/server/actions/campaigns.ts`: `CreateCampaignSchema`, `createCampaignAction`, `saveCampaignDraftAction`, billboard validation & rate snapshot.
- `src/lib/channel-specs.ts`: billboard `DEFAULT_CHANNEL_SPECS`.
- `src/context/CampaignContext.tsx`: `CampaignCreateInput`, `openCreateModal`, selected booking data.
- `src/components/portal/CampaignCreateModal.tsx`: upload/validation/prefill flow.
- `src/app/(portal)/portal/channels/[slug]/ChannelPartnersClient.tsx`: billboard cards.
- `src/app/(portal)/portal/channels/[slug]/[partnerId]/PartnerDetailClient.tsx`: billboard booking panel, quantity/total/upload.
- `src/server/data/posts.ts`: `AdversPostView`, `getPublishedAdversPosts`.
- `src/server/actions/advers-posts.ts`: create/update/publish/archive.
- `src/app/(admin)/admin/posts/AdminPostsClient.tsx`: media upload form.
- `src/server/actions/advers-post-requests.ts` (new) + `src/components/portal/AdversPostRequestModal.tsx` (new).
- `src/components/portal/AdversPostsWidget.tsx`, `src/components/portal/overview/PromoCarousel.tsx` (or new shared carousel).
- `src/app/(portal)/portal/dashboard/page.tsx`, `DesktopDashboard.tsx`, `MobileOverview.tsx`.
- `src/app/booster/page.tsx`.
- `src/lib/__tests__/channel-admin-validation.test.ts`, new billboard-pricing tests.

## Key Decisions & Trade-offs
- **Billboard type source of truth**: reuse `MediaInventory.channel` (`DIGITAL_BILLBOARD` / `STATIC_BILLBOARD`) and expose it as the “Billboard type” form field; client channel queries already filter by `channel`, so separation automatically works.
- **Rate periods**: use existing `unitType` (`per_day`, `per_week`, `per_month`) for billboards; client quantity label adapts to the selected period; total = `ratePerUnit × quantity`. No per-24-hour normalization across other channels.
- **Upload on detail page**: client uploads at billboard detail page as requested; campaign modal receives the uploaded asset and server revalidates it. Static = image only; digital = image or video per user clarification.
- **No time slots for billboards**: remove billboard slot UI and block billboard slot creation server-side; keep slot behavior for other channels.
- **Admin ADVERS Posts media**: use existing `uploadMediaAssetAction`/Cloudinary storage; store media URL in existing `imageUrl` field for backward compatibility and add `mediaType` to know whether to render `<img>` or `<video>`. (Alternatively rename payload field to `mediaUrl`; keep DB mapping clear.)
- **Request as mail**: store request as `Feedback` mail item visible in `/admin/inbox` and notify admins; external SMTP is not configured in the repo, so email notifications use the app’s existing simulated notification channels.
- **Shared carousel**: always include request slide first; show published posts on client dashboard (desktop/mobile) and AdBooster dashboard.
