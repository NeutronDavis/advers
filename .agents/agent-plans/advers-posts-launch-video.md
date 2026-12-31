# Plan: ADVERS Launch Video for Initial ADVERS Posts Slide

**Status**: Completed

## Summary (TL;DR)
Use the Advers launch video (`https://res.cloudinary.com/dv9a7vum/video/upload/v1798737306/Advers_Launch_16x9.mp4`) as the media for the initial ADVERS Posts slide across:

- Client dashboard (mobile + desktop)
- AdBooster dashboard (mobile + desktop)

The initial slide currently exists on both dashboards (with the Request to Advertise CTA), but its media area is idle/empty. This change populates that media area with the 16:9 launch video while keeping the initial slide first and the request CTA intact.

## Scope

### In Scope
- Shared constant for the launch video URL.
- Initial slide in `PromoCarousel` (mobile client/AdBooster) uses the launch video with `mediaType: "VIDEO"`.
- Initial slide in `AdversPostsWidget` (desktop client/AdBooster) uses the launch video with `mediaType: "VIDEO"`.
- Ensure the video renders with autoplay/muted/loop/playsInline/controls and 16:9-friendly object-cover/contain styling.
- Keep the initial slide first, with the Request to Advertise CTA working on both dashboards.
- Ensure video controls are clickable in the carousel (overlay gradient should not block pointer events).

### Out of Scope
- Admin UI to change the launch video URL (hardcoded constant per request).
- Changes to how admin-created ADVERS Posts are uploaded or displayed.
- Changes to request form/attachments or AdBooster KPI ordering.

## User Decision (verbatim)
- “for the ADVERS Post accross the two place client and AdBooster dashboard, use the video `https://res.cloudinary.com/dv9a7vum/video/upload/v1798737306/Advers_Launch_16x9.mp4` for the initial post . the video is the advers launch video and it is 16:9 mp4 instead of the meadia section staying idle”

## Implementation Steps

1. **Add shared launch video constant**
   - File: new `src/lib/advers-posts.ts` (or add to an existing shared posts constants file)
   - Export:
     ```ts
     export const ADVERS_LAUNCH_VIDEO_URL =
       "https://res.cloudinary.com/dv9a7vum/video/upload/v1798737306/Advers_Launch_16x9.mp4";
     ```
   - Depends on: none.

2. **Update mobile `PromoCarousel` initial slide**
   - File: `src/components/portal/overview/PromoCarousel.tsx`
   - Set `INTRO_SLIDE.imageUrl` to `ADVERS_LAUNCH_VIDEO_URL`.
   - Set `INTRO_SLIDE.mediaType` to `"VIDEO"`.
   - Existing slide media renderer will pick the `<video>` branch (`autoPlay muted loop playsInline controls`).
   - Make the gradient overlay `pointer-events-none` so video controls remain clickable.
   - Keep intro title/body/CTA button (`Request to Advertise`) unchanged.
   - Depends on Step 1.

3. **Update desktop `AdversPostsWidget` initial slide**
   - File: `src/components/portal/AdversPostsWidget.tsx`
   - Set `INTRO_SLIDE.imageUrl` to `ADVERS_LAUNCH_VIDEO_URL`.
   - Set `INTRO_SLIDE.mediaType` to `"VIDEO"`.
   - Existing renderer will use `<video>` in the media panel instead of the Sparkles fallback.
   - Keep intro slide first and Request to Advertise CTA unchanged.
   - Ensure media is 16:9-friendly (object-cover in media panel; controls remain usable).
   - Depends on Step 1.

4. **Verify both dashboards**
   - Client `/portal/dashboard`:
     - Mobile `PromoCarousel` shows the launch video on the first slide with Request CTA.
     - Desktop `AdversPostsWidget` shows the launch video in the first slide with Request CTA.
   - AdBooster `/booster`:
     - Mobile uses `PromoCarousel` (video first).
     - Desktop uses `AdversPostsWidget` (video first).
     - KPI order remains desktop KPIs first / mobile carousel first.
   - Admin-created ADVERS Posts continue rendering after the initial slide.

## Relevant Files & Symbols
- `src/lib/advers-posts.ts` (new) — `ADVERS_LAUNCH_VIDEO_URL`.
- `src/components/portal/overview/PromoCarousel.tsx` — `INTRO_SLIDE`, slide media rendering, gradient overlay.
- `src/components/portal/AdversPostsWidget.tsx` — `INTRO_SLIDE`, active slide media rendering.
- `src/app/(portal)/portal/dashboard/MobileOverview.tsx` / `DesktopDashboard.tsx` — already render the shared carousel/widget; no direct changes expected.
- `src/app/booster/page.tsx` — already reuses both components responsively; no direct changes expected.

## Verification
- `npx tsc --noEmit`
- `npm run build`
- Manual view of client dashboard (mobile + desktop) and booster dashboard (mobile + desktop) to confirm the initial slide video loads, loops/mutes/plays inline, controls work, and the Request to Advertise CTA still works.

## Key Decisions
- Hardcode the supplied Cloudinary MP4 URL as the initial ADVERS Posts slide media.
- Keep the initial slide present even when no admin-published posts exist.
- Use one shared constant so client and AdBooster dashboards stay in sync.
