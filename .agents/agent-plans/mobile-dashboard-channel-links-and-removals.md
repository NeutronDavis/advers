# Plan: Mobile Dashboard Channel Links & Marked Removals

**Status**: Done

## Summary
On the mobile client dashboard (`/portal/dashboard` at `<lg` widths):

1. **Campaign channel tiles currently open the campaign creation modal** via `MobileOverview` -> `CampaignChannelsGrid.onChannelSelect` -> `openCreateModal(channelLabel)`. Change them to navigate to the channel view/partner-list page `/portal/channels/[slug]`, matching the desktop dashboard behavior (which links each channel tile to `/portal/channels/${ch.slug}` so users can see all companies/partners/station partners offering that channel).
2. **Remove the red-marked mobile elements** shown in the screenshot:
   - The **Total Balance / USDC Wallet** cards (`AccountSummaryCards` section).
   - The entire **AdBoosters** section (header + "View All" link + `AdBoostersPreview` card/row).
   - The **center "Create" action button** (floating gold plus) in the mobile bottom dock (`PortalShell`).

## Scope
- **In-Scope**:
  - `CampaignChannelsGrid` tiles navigate to `/portal/channels/${channel.slug}` on mobile.
  - `MobileOverview` removes `AccountSummaryCards` and `AdBoostersPreview` sections, and the now-unused `walletSummary` / `boosterPreviews` props.
  - `DashboardClient` and `dashboard/page.tsx` stop passing/fetching mobile-only wallet/booster data no longer used by the dashboard (desktop dashboard does not use them either; verify before removing).
  - `PortalShell` mobile bottom dock removes the `Create` action item, its branch, and unused `Plus`/`openCreateModal` references; dock becomes Home, Campaigns, Explore, More.
  - `DashboardSkeleton` mobile skeleton removes placeholders matching removed sections (wallet cards + booster row).
- **Out-of-Scope**:
  - Desktop dashboard layout/content (unchanged).
  - Removing campaign creation capability entirely: `CampaignCreateModal` and `openCreateModal` remain available from other entry points (Explore, Campaigns page, partner detail, recent campaigns empty state).
  - Deleting `AccountSummaryCards.tsx` / `AdBoostersPreview.tsx` component files (leave in repo in case reused elsewhere later).
  - Other mobile screens, channel detail pages, or bottom nav tabs (Home/Campaigns/Explore/More).
  - `doc/prompt.md` or any unrelated uncommitted user work.

## Implementation Steps

### Phase 1: Mobile Channel Tiles Navigate to Channel View
1. **Convert `CampaignChannelsGrid` tiles from callback buttons to links**
   - *Files*: `src/components/portal/overview/CampaignChannelsGrid.tsx`
   - *Details*:
     - Import `Link` from `next/link`; remove `onChannelSelect` prop from component signature.
     - Replace each `<button onClick={() => onChannelSelect(channel.label)}>` with `<Link href={`/portal/channels/${channel.slug}`}>` using the same card classes (keep active scale/ring/focus styles where appropriate).
     - Update `aria-label` from `Start a ${channel.label} campaign` to `View ${channel.label} partners`.
     - Keep the fixed `CHANNEL_ORDER` and `ORDERED_CHANNELS` mapping unchanged.
   - *Dependencies*: None.

2. **Update `MobileOverview` channel section usage**
   - *Files*: `src/app/(portal)/portal/dashboard/MobileOverview.tsx`
   - *Details*:
     - Replace `<CampaignChannelsGrid onChannelSelect={(channelLabel) => openCreateModal(channelLabel)} />` with `<CampaignChannelsGrid />`.
     - Keep `SectionHeader` for "Campaign Channels" with its `viewAllHref="/portal/explore"` unless product wants otherwise.
     - `openCreateModal` remains used by `RecentCampaignsList onCreate` in this component.
   - *Dependencies*: Depends on Step 1.

### Phase 2: Remove Marked Mobile Dashboard Sections
3. **Remove wallet cards and AdBoosters section from `MobileOverview`**
   - *Files*: `src/app/(portal)/portal/dashboard/MobileOverview.tsx`
   - *Details*:
     - Remove imports `AccountSummaryCards`, `AdBoostersPreview`, and unused `Sparkles` icon.
     - Remove the `<section>` containing `<AccountSummaryCards walletSummary={walletSummary} />` and the `<section>` containing the AdBoosters `SectionHeader` + `<AdBoostersPreview boosters={boosterPreviews} />`.
     - Remove now-unused props `boosterPreviews` and `walletSummary` from `MobileOverview` and its imports of `BoosterPreviewItem` / `WalletSummary`.
     - Keep PromoCarousel, Refresh header, Campaign Channels, and Recent Campaigns sections; keep `pb-24` bottom spacing for the mobile dock.
   - *Dependencies*: None.

4. **Clean up dashboard props/data fetching**
   - *Files*: `src/app/(portal)/portal/dashboard/DashboardClient.tsx`, `src/app/(portal)/portal/dashboard/page.tsx`, `src/app/(portal)/portal/dashboard/DashboardSkeleton.tsx`
   - *Details*:
     - `DashboardClient`: remove `boosterPreviews` and `walletSummary` props and imports; render `<DesktopDashboard posts={posts} />` and `<MobileOverview posts={posts} />`.
     - `page.tsx`: remove `getBoosterPreviews` / `getWalletSummary` imports and calls; `DashboardData` only fetches `getPublishedAdversPosts("DASHBOARD", 6)`.
     - `DashboardSkeleton.tsx`: in mobile skeleton, remove the 2-card grid skeleton and the AdBoosters circular row skeleton blocks; keep promo, channels grid, and recent campaigns skeleton spacing aligned with updated `MobileOverview`.
   - *Dependencies*: Depends on Step 3.

### Phase 3: Remove Center Create Button from Mobile Dock
5. **Remove Create action from `PortalShell` mobile bottom dock**
   - *Files*: `src/app/(portal)/PortalShell.tsx`
   - *Details*:
     - Remove `{ label: "Create", href: "#create", icon: Plus, isAction: true }` from `mobileDockTabs` (leave Home, Campaigns, Explore, More).
     - Remove the `if (tab.isAction) { ... }` branch in the dock rendering; simplify active calculation to `!tab.isMore && pathname === tab.href`.
     - Remove unused `Plus` import and remove `openCreateModal` from the `useCampaign()` destructure (keep `toastMessage`).
     - Keep `CampaignCreateModal` rendered and the CampaignContext provider intact so campaign creation remains reachable elsewhere.
   - *Dependencies*: None (parallel with Phases 1–2).

### Phase 4: Verification
6. **Run automated checks**
   - *Details*:
     - `npx tsc --noEmit`
     - `npm test`
     - `npm run build` (stop dev server first if it locks Prisma engine DLL)
   - *Dependencies*: Depends on Steps 1–5.

7. **Manual mobile verification**
   - *Details*:
     - At mobile viewport (e.g. 375–430px wide) open `/portal/dashboard`:
       - Total Balance / USDC Wallet cards are gone; AdBoosters section/header/card is gone.
       - Bottom dock shows 4 tabs (Home, Campaigns, Explore, More) with no center gold Create button; dock items are evenly spaced.
       - Tap each Campaign Channels tile (Digital billboards, Static billboards, FM radio, Television, Newspapers, Podcasts, AdBoosters, Influencer Hub):
         - Media channels navigate to `/portal/channels/<slug>` showing the company/partner list (and FM radio station list) just like desktop.
         - AdBoosters/Influencer routes redirect/land on their channel equivalents as on desktop.
         - No campaign creation modal opens on tile tap.
       - Promo carousel, Campaign Channels, and Recent Campaigns remain visible and functional; Recent Campaigns empty-state Create Campaign still opens the create modal.
     - Desktop dashboard at `>=lg` remains unchanged; mobile skeleton no longer shows removed blocks on slow load.
   - *Dependencies*: Depends on Step 6.

## Relevant Files & Symbols
- `src/components/portal/overview/CampaignChannelsGrid.tsx`: remove `onChannelSelect`; render `<Link href={`/portal/channels/${channel.slug}`}>`.
- `src/app/(portal)/portal/dashboard/MobileOverview.tsx`: remove `AccountSummaryCards`/`AdBoostersPreview` sections and props; use `<CampaignChannelsGrid />`.
- `src/app/(portal)/portal/dashboard/DashboardClient.tsx`: remove `boosterPreviews`/`walletSummary` props and imports.
- `src/app/(portal)/portal/dashboard/page.tsx`: remove `getBoosterPreviews`/`getWalletSummary` fetch imports/calls.
- `src/app/(portal)/portal/dashboard/DashboardSkeleton.tsx`: remove wallet-card and AdBoosters skeleton blocks in mobile section.
- `src/app/(portal)/PortalShell.tsx`: `mobileDockTabs`, dock rendering (`isAction` branch), unused `Plus`/`openCreateModal`.
- `src/app/(portal)/portal/channels/[slug]/page.tsx`: existing channel view page target; no edits needed (verify routing for all slugs).
- `src/components/portal/overview/AccountSummaryCards.tsx` / `AdBoostersPreview.tsx`: keep files; only stop rendering on mobile dashboard.
- `src/app/(portal)/portal/dashboard/DesktopDashboard.tsx`: reference for desktop channel link behavior; no changes.

## Verification Plan
1. **Automated Tests**:
   - `npx tsc --noEmit`
   - `npm test`
   - `npm run build`
2. **Manual Verification**:
   - Mobile dashboard displays only Promo, Campaign Channels, Recent Campaigns (plus refresh header); no wallet cards or AdBoosters.
   - Mobile bottom dock has Home, Campaigns, Explore, More; no Create action.
   - Every Campaign Channels tile navigates to its `/portal/channels/[slug]` partner/company listing page matching desktop.
   - Desktop dashboard unchanged; recent campaign creation still works from remaining entry points.

## Context & Decisions Log
- **2026-12-26**: User requirement (verbatim): "on the mobile view for the client, there are things i want to take off, first when click of any on any campaign channel it should take the user to the channel view page to see all the company that is doing that same advert just like it's done on the window view. [Image 1] also remove the part that is marked on the image provided"
- **2026-12-26**: Image interpretation decision:
  - Red rectangle encloses the `AccountSummaryCards` (Total Balance / USDC Wallet) and the entire `AdBoosters` Preview section on the mobile dashboard; remove both from `MobileOverview`.
  - Red X overlays the center gold plus "Create" button in the mobile bottom dock; remove the Create dock action from `PortalShell`.
- **2026-12-26**: Channel tile navigation decision: link directly to `/portal/channels/${channel.slug}` (same target as `DesktopDashboard` channel tiles) rather than opening the campaign creation modal.

## Key Decisions & Trade-offs
- **Reuse existing channel page**: no new mobile-only page; `/portal/channels/[slug]` already lists partners (`ChannelPartnersClient`) or radio stations (`RadioStationsClient`) and handles AdBoosters/Influencer redirects.
- **Keep create modal capability**: only remove the dock shortcut marked in red; creation remains accessible from Explore/Campaigns/partner pages/Recent Campaigns empty state, avoiding loss of functionality.
- **Remove only from mobile overview**: `AccountSummaryCards`/`AdBoostersPreview` components stay intact (unused by dashboard after change) in case they are needed elsewhere later.
- **Data fetch cleanup**: dashboard page stops fetching wallet summary/booster previews since no remaining component on that page uses them.
