# ADVERS — Mobile Overview Page Implementation Plan

**Plan slug:** `advers-mobile-overview-page`
**Created:** 2026-11-30
**Source spec:** `doc/ADVERS_Mobile_Overview_Page_Technical_Specification.docx`
**Status:** Implemented (2026-11-30)

---

## TL;DR

Rebuild `src/app/(portal)/portal/dashboard/DashboardClient.tsx` to faithfully match the **ADVERS Mobile App Overview page** as described in the spec and reference screenshot. The existing desktop `DashboardClient` is a 4-KPI stat grid + campaign list — it must be replaced with a **mobile-first vertical scroll page** made up of 7 ordered sections:

```
A  Top app header          (already exists in PortalShell — augment)
B  Promotional carousel    (AdversPosts banner — currently a widget, needs promotion to hero)
C  Account summary cards   (Total Balance · USDC Wallet — NEW, pull from wallet.ts)
D  AdBoosters preview      (horizontal scrollable row — NEW, pull from booster.ts)
E  Campaign Channels grid  (2-row × 4-col tile grid — rework from existing CHANNEL_CATALOG)
F  Recent Campaigns rows   (compact list — rework from existing campaign context)
G  Bottom nav              (already in PortalShell — small tweak: 5th tab = "More" not "Wallet")
```

All data must come from real server-side queries or the existing `CampaignContext`. No hardcoded values. All UI via daisyUI classes + ADVERS CSS token variables.

---

## Decisions & Non-Goals

| Decision | Value |
|---|---|
| Target surface | Mobile-first web portal (`/portal/dashboard`) — same Next.js app, NOT a React Native app |
| Desktop layout | Preserve existing desktop grid (use `md:` breakpoint to show desktop version, mobile-first below) |
| daisyUI | Mandatory — all components use daisyUI utility classes |
| Design tokens | Use `var(--surface-card)`, `var(--advers-orange)`, etc. — no new hex codes |
| Carousel auto-advance | Off by default — only on user interaction or explicit product approval |
| Payment buttons | Keep "Fund Wallet" / "Top Up" CTA — no gateway implementation |
| AdBoosters preview count | 6 avatars max in the preview row |
| Campaign channels order | DIGITAL_BILLBOARD, STATIC_BILLBOARD, FM_RADIO, TELEVISION, NEWSPAPER, PODCAST, ADBOOSTERS, INFLUENCER (8 tiles, 2 rows × 4 cols) |
| Recent campaigns count | 4–5 rows max on overview; "See all" links to `/portal/campaigns` |
| Bottom nav 5th tab | Change from "Wallet" to "More" (opens a drawer/sheet with the full nav) per spec |
| Wallet data | Fetched server-side in `PortalLayout` and passed to `DashboardClient` as props |
| AdBoosters preview data | Fetched server-side in `PortalLayout` and passed to `DashboardClient` as props |
| Notification badge cap | Display "9+" for counts above 9 |

---

## Phase 1 — Server-Side Data Plumbing

### Step 1 — Add `getBoosterPreviews()` to `src/server/data/booster.ts`

Add a lightweight query that returns the first 6 available/active booster profiles for the preview row:

```ts
export interface BoosterPreviewItem {
  id: string;
  displayName: string;
  handle: string | null;
  logoUrl: string | null;
  availabilityStatus: string; // "AVAILABLE" | "BUSY" | "UNAVAILABLE"
  categories: string[];
}

export async function getBoosterPreviews(limit = 6): Promise<BoosterPreviewItem[]> {
  const records = await prisma.boosterProfile.findMany({
    where: { verificationStatus: "APPROVED" },
    orderBy: { createdAt: "desc" },
    take: limit,
    select: {
      id: true,
      displayName: true,
      handle: true,
      logoUrl: true,
      availabilityStatus: true,
      categories: true,
    },
  });
  return records.map((r) => ({
    ...r,
    categories: parseStringArray(r.categories),
  }));
}
```

**File:** `src/server/data/booster.ts`

### Step 2 — Add `getWalletSummary()` to `src/server/data/wallet.ts`

Add a lightweight wallet summary (not the full `getWalletOverview`) for the account summary cards on the Overview page. Avoids pulling the full transaction list just for two balance figures:

```ts
export interface WalletSummary {
  usdcAvailable: string;   // e.g. "12.50"
  usdcEscrow: string;      // e.g. "4.00"
  ngnAvailable: string | null;  // legacy NGN balance, null if none
  currency: "USDC";
  network: "POLYGON";
}

export async function getWalletSummary(userId: string): Promise<WalletSummary> { ... }
```

**File:** `src/server/data/wallet.ts`

### Step 3 — Extend `PortalLayout` to fetch preview data

**File:** `src/app/(portal)/layout.tsx`

Add `getBoosterPreviews()` and `getWalletSummary()` to the existing `Promise.all` block:

```ts
const [campaigns, businessProfiles, unreadNotifications, channelSpecs, boosterPreviews, walletSummary] =
  await Promise.all([
    getCampaignsForUser(user),
    // ... existing queries ...
    getBoosterPreviews(6),
    getWalletSummary(user.id),
  ]);
```

Pass these two new props through `PortalShell`:

```tsx
<PortalShell
  user={user}
  unreadNotifications={unreadNotifications}
  boosterPreviews={boosterPreviews}
  walletSummary={walletSummary}
>
```

### Step 4 — Add props to `PortalShell` and thread through to children via context or prop drilling

**File:** `src/app/(portal)/PortalShell.tsx`

Two options (choose one):
- **Option A (simpler):** Pass `boosterPreviews` and `walletSummary` as extra props down to `{children}` via a new React context `OverviewContext`.
- **Option B (page-level):** Fetch these in `src/app/(portal)/portal/dashboard/page.tsx` directly (Server Component — cleanest separation).

**Decision: Use Option B.** The dashboard page is a Server Component. Add queries there, keeping `PortalLayout` lean:

```ts
// src/app/(portal)/portal/dashboard/page.tsx
export default async function ClientDashboardPage() {
  const user = await requireUser();
  const [posts, boosterPreviews, walletSummary] = await Promise.all([
    getPublishedAdversPosts("DASHBOARD", 6),
    getBoosterPreviews(6),
    getWalletSummary(user.id),
  ]);
  return (
    <DashboardClient
      posts={posts}
      boosterPreviews={boosterPreviews}
      walletSummary={walletSummary}
    />
  );
}
```

**Files:**
- `src/app/(portal)/portal/dashboard/page.tsx` — extend with two new queries
- `src/app/(portal)/portal/dashboard/DashboardClient.tsx` — accept new props

---

## Phase 2 — Component Architecture

Create the following new components inside `src/components/portal/overview/`:

```
src/components/portal/overview/
  PromoCarousel.tsx          ← Section B
  AccountSummaryCards.tsx    ← Section C
  AdBoostersPreview.tsx      ← Section D
  CampaignChannelsGrid.tsx   ← Section E
  RecentCampaignsList.tsx    ← Section F
```

Each component is a pure presentational `"use client"` component (or plain TSX when no interactivity) receiving typed props. No internal data fetching.

---

## Phase 3 — Build Each Section

### Step 5 — Section B: `PromoCarousel.tsx`

**Spec requirements:**
- Wide rounded banner below the header
- First slide: "Advers Posts" / "Advertise Smarter. Reach Bigger." / "Promote your business…" / "Get Started" CTA
- Pagination dots (centered, bottom of banner)
- Swipe support (touch events or CSS `scroll-snap`)
- CTA → `/portal/explore` (Advers Posts channel entry point)
- Uses `AdversPostView[]` posts from server

**Implementation:**
```tsx
"use client";
// Uses CSS scroll-snap for horizontal swipe — no extra library
// Dots update via IntersectionObserver on each slide
// Banner uses bg-[var(--advers-orange)] with white text
// Image: use /images/advers-posts-banner.png (approved asset — confirm path with product)
// CTA: <Link href="/portal/explore" className="btn btn-sm btn-ghost ...">Get Started</Link>
// Height: h-44 sm:h-52 (matches screenshot proportions)
```

**daisyUI:** Use `carousel carousel-center` with `carousel-item` for each slide. Dots: `flex gap-1 justify-center` with `badge` size dots.

### Step 6 — Section C: `AccountSummaryCards.tsx`

**Spec requirements:**
- Two adjacent cards in one row: "Total Balance" (left) + "USDC Wallet" (right)
- Total Balance: show combined value (USDC + legacy NGN if any)
- USDC Wallet: show available USDC balance
- Both cards same height
- "Top Up" or "Fund" CTA on the wallet card

**Implementation:**
```tsx
// Two daisyUI `card` components inside a `grid grid-cols-2 gap-3`
// Total Balance card: bg-[var(--advers-navy)] text-white (dark card)
// USDC Wallet card: bg-[var(--surface-card)] border border-[var(--border-default)]
// Values formatted: "$12.50 USDC" or "₦0.00"
// Loading skeleton: daisyUI `skeleton` class
// "Top Up" button: navigates to /portal/wallet
```

**Props:**
```ts
interface AccountSummaryCardsProps {
  walletSummary: WalletSummary;
}
```

### Step 7 — Section D: `AdBoostersPreview.tsx`

**Spec requirements:**
- Section heading: "AdBoosters" + "View All" link (→ `/portal/adboosters`)
- Horizontal scrollable row of up to 6 booster avatar circles
- Each avatar: circular profile image (or initials fallback), name below, availability indicator dot
- Availability: green dot = AVAILABLE, amber = BUSY, grey = UNAVAILABLE

**Implementation:**
```tsx
// flex overflow-x-auto gap-3 snap-x snap-mandatory pb-2 (hide scrollbar on mobile)
// Each item: flex flex-col items-center gap-1 snap-start shrink-0 w-16
// Avatar: w-14 h-14 rounded-full object-cover ring-2 ring-[var(--border-default)]
// Initials fallback: same pattern as PortalShell `initials()` util
// Availability dot: absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white
//   AVAILABLE → bg-[var(--status-success)]
//   BUSY → bg-[var(--status-pending)]
//   UNAVAILABLE → bg-[var(--status-disabled)]
// Name: text-[10px] text-center truncate max-w-[56px]
```

**Props:**
```ts
interface AdBoostersPreviewProps {
  boosters: BoosterPreviewItem[];
}
```

### Step 8 — Section E: `CampaignChannelsGrid.tsx`

**Spec requirements:**
- Section heading: "Campaign Channels" + "View All" link (→ `/portal/explore`)
- 2-row × 4-col tile grid (8 channels total)
- Order: DIGITAL_BILLBOARD, STATIC_BILLBOARD, FM_RADIO, TELEVISION, NEWSPAPER, PODCAST, ADBOOSTERS, INFLUENCER
- Each tile: icon (emoji/SVG), short label, tappable → respective create/explore flow

**Implementation:**
```tsx
// grid grid-cols-4 gap-2.5 (2 rows × 4 cols on mobile default)
// Each tile: card bg-[var(--surface-card)] border border-[var(--border-default)] rounded-2xl
//   p-3 flex flex-col items-center gap-1.5 cursor-pointer active:scale-95 transition-transform
// Icon: text-2xl (emoji from CHANNEL_CATALOG[n].icon)
// Label: text-[10px] font-bold text-center text-[var(--text-primary)] leading-tight
// Active state: ring-2 ring-[var(--advers-orange)]
// Tap → openCreateModal() with channel pre-selected, or navigate to /portal/explore?channel=X
```

**Uses:** `CHANNEL_CATALOG` from `src/lib/channels.ts` (already imported in DashboardClient).

### Step 9 — Section F: `RecentCampaignsList.tsx`

**Spec requirements:**
- Section heading: "Recent Campaigns" + "See all" link (→ `/portal/campaigns`)
- Compact rows: thumbnail icon, title, status badge, reach, budget, date, right chevron
- Max 4–5 rows
- Empty state: "No recent campaigns" + "Create Campaign" CTA
- Each row taps to `/portal/campaigns/[id]` (or campaign detail modal)

**Implementation:**
```tsx
// space-y-1 divide-y divide-[var(--border-default)]
// Each row: flex items-center gap-3 py-3 px-1 hover:bg-[var(--surface-hover)] rounded-xl cursor-pointer
// Thumbnail: w-10 h-10 rounded-xl bg-[var(--surface-hover)] flex items-center justify-center text-lg
// Title: text-sm font-bold text-[var(--text-primary)] truncate
// Meta: text-[10px] text-[var(--text-secondary)] "Radio · Lagos · ₦120,000"
// Status badge: badge badge-sm using existing campaignStatusClass() util
// Chevron: ChevronRight w-4 h-4 text-[var(--text-muted)] shrink-0
// Date: text-[10px] text-[var(--text-muted)] (relative: "3 days ago")
```

---

## Phase 4 — Rewrite `DashboardClient.tsx`

**File:** `src/app/(portal)/portal/dashboard/DashboardClient.tsx`

Replace the current 4-stat-grid + campaign list layout with the mobile-first 6-section layout:

```tsx
"use client";

import React from "react";
import { useCampaign } from "@/context/CampaignContext";
import PromoCarousel from "@/components/portal/overview/PromoCarousel";
import AccountSummaryCards from "@/components/portal/overview/AccountSummaryCards";
import AdBoostersPreview from "@/components/portal/overview/AdBoostersPreview";
import CampaignChannelsGrid from "@/components/portal/overview/CampaignChannelsGrid";
import RecentCampaignsList from "@/components/portal/overview/RecentCampaignsList";
import type { AdversPostView } from "@/server/data/posts";
import type { BoosterPreviewItem } from "@/server/data/booster";
import type { WalletSummary } from "@/server/data/wallet";

export default function DashboardClient({
  posts,
  boosterPreviews,
  walletSummary,
}: {
  posts: AdversPostView[];
  boosterPreviews: BoosterPreviewItem[];
  walletSummary: WalletSummary;
}) {
  const { campaigns, openCreateModal } = useCampaign();
  const recentCampaigns = campaigns.slice(0, 5);

  return (
    // pb-24 = clearance for fixed bottom nav (96px) + safe area
    <div className="space-y-5 pb-24 md:pb-8">

      {/* B — Promo Carousel (mobile) / hide on desktop if desired */}
      <PromoCarousel posts={posts} />

      {/* C — Account Summary (mobile only) */}
      <section className="md:hidden">
        <AccountSummaryCards walletSummary={walletSummary} />
      </section>

      {/* D — AdBoosters Preview */}
      <section>
        <SectionHeader title="AdBoosters" viewAllHref="/portal/adboosters" />
        <AdBoostersPreview boosters={boosterPreviews} />
      </section>

      {/* E — Campaign Channels Grid */}
      <section>
        <SectionHeader title="Campaign Channels" viewAllHref="/portal/explore" />
        <CampaignChannelsGrid onChannelSelect={(channel) => openCreateModal(channel)} />
      </section>

      {/* F — Recent Campaigns */}
      <section>
        <SectionHeader title="Recent Campaigns" viewAllHref="/portal/campaigns" viewAllLabel="See all" />
        <RecentCampaignsList campaigns={recentCampaigns} />
      </section>

      {/* Desktop: show the original stat grid here (md:block hidden) */}
      <section className="hidden md:grid md:grid-cols-4 gap-4">
        {/* ... existing 4 KPI cards preserved for desktop ... */}
      </section>
    </div>
  );
}

function SectionHeader({ title, viewAllHref, viewAllLabel = "View All" }: {
  title: string;
  viewAllHref: string;
  viewAllLabel?: string;
}) {
  return (
    <div className="flex items-center justify-between mb-3">
      <h2 className="text-sm font-extrabold text-[var(--text-primary)]">{title}</h2>
      <Link href={viewAllHref} className="text-[11px] font-bold text-[var(--advers-orange)] flex items-center gap-0.5">
        {viewAllLabel} <ChevronRight className="w-3.5 h-3.5" />
      </Link>
    </div>
  );
}
```

---

## Phase 5 — Header & Bottom Nav Tweaks (PortalShell)

### Step 10 — Notification badge cap at "9+"

**File:** `src/app/(portal)/PortalShell.tsx`

```tsx
// Change:
{unreadNotifications > 0 && (
  <span className="badge badge-xs ...">
    {unreadNotifications}
  </span>
)}

// To:
{unreadNotifications > 0 && (
  <span className="badge badge-xs ...">
    {unreadNotifications > 9 ? "9+" : unreadNotifications}
  </span>
)}
```

### Step 11 — Change 5th mobile dock tab from "Wallet" to "More"

**File:** `src/app/(portal)/PortalShell.tsx`

The spec requires the 5th tab to be "More" (opens a drawer or sheet with full navigation). Current 5th tab is "Wallet".

```tsx
// Change mobileDockTabs[4] from:
{ label: "Wallet", href: "/portal/wallet", icon: Wallet }

// To:
{ label: "More", href: "#more", icon: MoreHorizontal, isDrawer: true }
```

Add a "More" bottom sheet drawer:
- Slides up from the bottom when tapped
- Lists all nav items not in the dock: Wallet, Reports, AdBoosters, Influencer Hub, Settings, Support
- Uses daisyUI `modal modal-bottom` or a custom `sheet` div with `fixed inset-x-0 bottom-0 z-50`
- Dismissable by tapping the backdrop or a close button

**New component:** `src/components/portal/MobileMoreDrawer.tsx`

---

## Phase 6 — Asset & Token Audit

### Step 12 — Confirm Advers Posts banner image asset

The spec says: *"Use the supplied/approved Advers Posts campaign artwork… includes a megaphone and social/marketing symbols."*

**Action:** Check if the asset exists at `public/images/advers-posts-banner.png` or similar. If not, use a placeholder div with the ADVERS orange brand color and the existing `AdversPostsWidget` icon set until the product team supplies the final artwork. Document this clearly in the component with a `// TODO: replace with approved artwork` comment.

### Step 13 — Token usage audit for new components

All new components must only use:
- `var(--surface-card)` / `var(--surface-page)` / `var(--surface-hover)`
- `var(--text-primary)` / `var(--text-secondary)` / `var(--text-muted)`
- `var(--border-default)`
- `var(--advers-navy)` / `var(--advers-orange)` / `var(--advers-gold)`
- `var(--accent-adbooster)` / `var(--accent-wallet)` / `var(--accent-analytics)`
- `var(--status-success)` / `var(--status-pending)` / `var(--status-disabled)` / `var(--status-error)`

**No hardcoded hex values in any new file.**

---

## Phase 7 — States, Accessibility & QA

### Step 14 — Loading, empty, error states

Each section component must handle:

| State | Behaviour |
|---|---|
| **Loading** | daisyUI `skeleton` block matching section height |
| **Empty** | Friendly message + relevant CTA ("Create your first campaign") |
| **Error** | Non-blocking inline error with retry button |
| **Offline** | Reuse last cached value or show "unavailable" notice |

Since data is fetched server-side, loading skeletons apply to `Suspense` fallbacks at the page level:

```tsx
// src/app/(portal)/portal/dashboard/page.tsx
import { Suspense } from "react";
import DashboardSkeleton from "./DashboardSkeleton"; // new

export default async function ClientDashboardPage() {
  ...
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <DashboardClient ... />
    </Suspense>
  );
}
```

### Step 15 — Pull-to-refresh

The spec requires pull-to-refresh for account summary, wallet, campaigns and notification count.

**Implementation:** Add a client-side `router.refresh()` trigger on pull gesture:
- Detect `touchstart` + `touchmove` on the main scroll container in `DashboardClient`
- If pulled down > 60px from top → show loading spinner + call `router.refresh()` from `next/navigation`
- Alternatively use a simple `<button onClick={router.refresh}>Refresh</button>` at the top for now (simpler, ship-first)

**Decision: Use a simple refresh button for v1; pull gesture in v2.**

### Step 16 — Accessibility

- All icon-only buttons: `aria-label` attribute (Bell, Search, ChevronRight, More)
- Profile avatar circles: `aria-label={booster.displayName}`; decorative images: `aria-hidden`
- Campaign thumbnail icons: `aria-label={campaign.name}`
- Status communicated with text label + colour (not colour alone — existing `campaignStatusLabel()` util already does this)
- Touch targets: min 44×44px for all tappable elements
- Focus ring: use `focus-visible:ring-2 focus-visible:ring-[var(--advers-orange)]`

---

## Relevant Files — Full Reference

### New files to create

| File | Purpose |
|---|---|
| `src/components/portal/overview/PromoCarousel.tsx` | Section B — promotional carousel |
| `src/components/portal/overview/AccountSummaryCards.tsx` | Section C — Total Balance + USDC Wallet cards |
| `src/components/portal/overview/AdBoostersPreview.tsx` | Section D — horizontal booster avatar row |
| `src/components/portal/overview/CampaignChannelsGrid.tsx` | Section E — 2×4 channel tile grid |
| `src/components/portal/overview/RecentCampaignsList.tsx` | Section F — compact campaign rows |
| `src/components/portal/MobileMoreDrawer.tsx` | "More" bottom sheet for 5th nav tab |
| `src/app/(portal)/portal/dashboard/DashboardSkeleton.tsx` | Suspense loading fallback |

### Files to modify

| File | Change |
|---|---|
| `src/server/data/booster.ts` | Add `getBoosterPreviews()` + `BoosterPreviewItem` interface |
| `src/server/data/wallet.ts` | Add `getWalletSummary()` + `WalletSummary` interface |
| `src/app/(portal)/portal/dashboard/page.tsx` | Fetch boosterPreviews + walletSummary, pass to client |
| `src/app/(portal)/portal/dashboard/DashboardClient.tsx` | Full rewrite — new 6-section mobile layout |
| `src/app/(portal)/PortalShell.tsx` | Badge cap; 5th dock tab → "More"; add MobileMoreDrawer |

---

## Verification

```bash
# 1. TypeScript — must pass clean
npx tsc --noEmit

# 2. Dev server
npm run dev

# 3. Manual QA — open http://localhost:3000/portal/dashboard in browser DevTools
#    Set device to iPhone 14 (390×844) and Samsung Galaxy S20 (360×800)

# Mobile QA checklist (from spec §11):
# ☐ Section order: Promo → Account → AdBoosters → Channels → Campaigns
# ☐ Header: logo + "ADVERS" + "UNLIMITED VISIBILITY" + bell (badge) + search + initials
# ☐ Notification badge shows "9+" when count > 9; hidden when 0
# ☐ Promo carousel: headline, supporting copy, "Get Started" CTA, pagination dots visible
# ☐ Total Balance and USDC Wallet cards side-by-side, real values from DB
# ☐ AdBoosters: up to 6 avatars with initials fallback, availability dot, names
# ☐ Campaign Channels: 8 tiles in 2×4 grid, correct icons and labels
# ☐ Recent Campaigns: thumbnail, title, status badge, meta, chevron
# ☐ Bottom nav: Home · Campaigns · Create (orange circle) · Explore · More — fixed, safe-area aware
# ☐ "More" drawer opens from 5th tab with remaining nav items
# ☐ No hardcoded values — all data from live DB or error state shown
# ☐ scroll reaches last campaign row without bottom nav covering it (pb-24 clearance)
# ☐ Desktop (≥ md): carousel and channel grid still show; stat KPIs restored in grid
```

---

## Out of Scope

- React Native / Expo mobile app build (this is the web portal at mobile viewport)
- Campaign detail page (`/portal/campaigns/[id]`)
- Advers Posts creation flow beyond the CTA link
- Push notifications
- Pull-to-refresh gesture (ship v1 with refresh button; gesture in v2)
- Influencer Hub section (not in spec's Overview page)
