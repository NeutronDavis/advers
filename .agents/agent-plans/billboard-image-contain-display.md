# Plan: Show Full Billboard Images Without Cropping

**Status**: Completed

## Summary (TL;DR)
Billboard images are currently cropped because several display containers use `object-cover` with fixed heights. Replace those with aspect-ratio-safe containers and `object-contain` so the entire uploaded billboard photo is visible (no top/bottom cropping), using a neutral letterbox background where needed.

## Scope

### In Scope
- Advertiser-facing billboard images:
  - Static/Digital channel partner cards (`ChannelPartnersClient`)
  - Billboard partner detail hero image (`PartnerDetailClient`)
  - Explore live inventory cards (`ExploreClient`)
- Admin billboard images:
  - Placement cards (`AdminChannelsClient`)
  - Billboard upload/edit preview (`AdminChannelsClient`)
- Use `object-contain` and remove fixed-height cropping behavior; keep rounded corners and layout consistency.

### Out of Scope
- Changing billboard image upload/storage or Cloudinary handling.
- Changing layout/order or other content on these pages.
- Cropping/transforming images in Cloudinary (display-only CSS fix).

## User Decision (verbatim)
- “the bilboard images display is cutting off the top, i would like it to show the whole real content and not cut off the top”

## Root Cause
Current billboard image renderers use fixed-height boxes with `object-cover`:
- `ChannelPartnersClient`: `w-full h-40 object-cover`
- `PartnerDetailClient`: `w-full h-full max-h-[420px] object-cover`
- `ExploreClient`: `w-full h-40 object-cover`
- `AdminChannelsClient` card: `w-full h-36 object-cover`
- `AdminChannelsClient` form preview: `w-full h-full object-cover` inside `h-32`

`object-cover` scales the image to fill the box and clips any overflow, which cuts off the top when the photo aspect ratio differs from the container.

## Implementation Steps

1. **Update channel partner card image rendering**
   - File: `src/app/(portal)/portal/channels/[slug]/ChannelPartnersClient.tsx`
   - Change the billboard image wrapper to a consistent aspect-ratio box with centered contain:
     - Wrapper: `relative w-full aspect-[16/9] max-h-72 overflow-hidden rounded-2xl border border-[var(--portal-line)] bg-[var(--portal-soft)] flex items-center justify-center`
     - Image: `block max-h-full max-w-full w-auto h-auto object-contain` (or `w-full h-full object-contain` within fixed aspect box)
   - Ensure full image is visible; any unused area uses the subtle portal background color.
   - Depends on: none.

2. **Update partner detail hero image rendering**
   - File: `src/app/(portal)/portal/channels/[slug]/[partnerId]/PartnerDetailClient.tsx`
   - Replace the current fixed max-height `object-cover` image with a non-cropping container:
     - Wrapper: `w-full overflow-hidden rounded-3xl border border-[var(--portal-line)] bg-[var(--portal-soft)] flex items-center justify-center`
     - Image: `block w-full h-auto max-h-[520px] object-contain`
   - The entire billboard image should display; no top clipping.
   - Depends on: none.

3. **Update Explore inventory card image rendering**
   - File: `src/app/(portal)/portal/explore/ExploreClient.tsx`
   - Change the billboard thumbnail wrapper/image from fixed `h-40 object-cover` to aspect-ratio box + `object-contain`, matching channel partner cards.
   - Depends on: none.

4. **Update admin billboard card and form preview image rendering**
   - File: `src/app/(admin)/admin/channels/AdminChannelsClient.tsx`
   - Placement card image wrapper: use consistent aspect box + `object-contain` with neutral background.
   - Form preview box: keep its preview area but use `object-contain` so uploaded billboard photo preview shows the whole image rather than cropping.
   - Depends on: none.

5. **Verify no other billboard image uses `object-cover`**
   - Grep for `imageUrl` billboard render paths and `object-cover` in channel/admin channel files.
   - Leave ADVERS Posts carousel media `object-cover` behavior unchanged (video/post carousel is intentionally full-bleed and not part of this billboard image fix).
   - Depends on Steps 1–4.

## Relevant Files & Symbols
- `src/app/(portal)/portal/channels/[slug]/ChannelPartnersClient.tsx` — partner card `partner.imageUrl` `<img>`.
- `src/app/(portal)/portal/channels/[slug]/[partnerId]/PartnerDetailClient.tsx` — hero `partner.imageUrl` `<img>`.
- `src/app/(portal)/portal/explore/ExploreClient.tsx` — `item.imageUrl` `<img>`.
- `src/app/(admin)/admin/channels/AdminChannelsClient.tsx` — `inventory.imageUrl` card image and `form.imageUrl` preview.

## Verification
- `npx tsc --noEmit`
- `npm run build`
- Manual visual check on:
  - `/portal/channels/static-billboards` and `/portal/channels/digital-billboards`
  - `/portal/channels/static-billboards/[partnerId]` and digital equivalent
  - `/portal/explore`
  - `/admin/channels` placement cards + billboard edit form preview
  - Confirm the uploaded billboard image displays from top to bottom with no cropping and no distortion.

## Key Decisions
- Use `object-contain` rather than `object-cover` for billboard images so the complete uploaded content is always visible.
- Preserve aspect ratio; allow neutral background letterboxing rather than clipping.
- Apply consistently to all billboard display surfaces so the same photo looks complete everywhere.
