# Portal Responsive & Desktop Polish Plan

**Plan slug:** `portal-responsive-desktop-polish`
**Created:** 2026-11-30
**Status:** Implemented (2026-11-30)
**Scope:** `/portal` only (public site, `/admin`, `/booster` excluded)

---

## TL;DR

The portal currently mixes a mobile-first dashboard with desktop layouts that were never fully adapted. Three problems need fixing:

1. **Sidebar/hamburger** — the hamburger only exists below `md`, and the sidebar appears from `md` upward. On tablets/small laptops users cannot open the navigation. Make the sidebar off-canvas below `lg`, always available by hamburger, and collapsible via a hamburger on desktop.
2. **Dashboard** — the mobile overview sections (promo carousel, AdBoosters row, 8-tile channel grid, recent list) are rendered full-width on desktop below the KPI grid, which looks stretched and broken. Restore the previous desktop dashboard layout for `lg+` and keep the mobile overview below `lg`.
3. **Settings** — all forms span the full page width with no grouping. Add a desktop settings sub-navigation on the left and compact, grouped form cards on the right with a constrained max width.

All work uses existing ADVERS CSS tokens and daisyUI classes. No backend, database or server-action changes.

---

## Decisions (from user alignment)

| Decision | Value |
|---|---|
| Sidebar behaviour | **Mobile/tablet hamburger + desktop collapse** — hamburger below `lg`; sidebar visible by default on desktop with a hamburger to collapse it |
| Dashboard desktop layout | **Restore previous dashboard** — reuse the pre-mobile-overview desktop layout |
| Settings desktop layout | **Settings sub-nav + grouped forms** — left sticky navigation, right compact form column |
| Scope | **Portal only** — leave public landing, admin and booster areas unchanged |
| Design system | Existing `var(--surface-*)`, `var(--text-*)`, `var(--border-default)`, `var(--advers-orange)` tokens and daisyUI utility classes; no new hex codes |
| Mobile overview | Keep the current mobile sections; do not remove the Advers Posts carousel, account summary, AdBoosters preview, channel tiles or recent campaign rows |
| Backend | No changes to Prisma, server actions or data loaders |

---

## Discovery Findings

- `src/app/(portal)/PortalShell.tsx`
  - Sidebar is shown at `md` (`md:flex`, `md:sticky`) and the mobile drawer is only rendered below `md`.
  - A mobile hamburger exists in the `<md` topbar, but there is no desktop collapse control.
  - Bottom dock is `md:hidden`; main content uses `md:pb-8` and `md:p-8`, so breakpoints are inconsistent with a `lg` sidebar.
- `src/app/(portal)/portal/dashboard/DashboardClient.tsx`
  - Desktop KPI grid is rendered with `hidden md:block`.
  - The mobile overview sections are **not hidden on desktop**, so the carousel, account cards, 8-tile grid and recent list stretch across the full desktop content width.
  - The previous desktop dashboard (4 KPIs + `AdversPostsWidget` + channel grid + recent campaigns / AdBoosters split panel) exists in commit `c8387b0` at `src/app/(portal)/portal/dashboard/DashboardClient.tsx` (314 lines).
- `src/app/(portal)/portal/settings/SettingsClient.tsx`
  - Page header + forms/cards are a single full-width stack (`bg-[var(--portal-surface)] p-6 sm:p-8`).
  - Form fields use `sm:grid-cols-2`, which stretches inputs across the full content width on desktop.
  - There is no settings navigation, so long pages require scrolling through every card.

---

## Phase 1 — Portal shell, sidebar and hamburger

**Goal:** One predictable navigation model: off-canvas drawer below `lg`, visible-but-collapsible sidebar from `lg` upward.

### Step 1.1 — Move the shell breakpoint from `md` to `lg`

**File:** `src/app/(portal)/PortalShell.tsx`

- Root container: `flex flex-col md:flex-row` → `flex flex-col lg:flex-row`.
- Main column: `pb-24 md:pb-8` → `pb-24 lg:pb-8`.
- Desktop topbar: `hidden md:flex` → `hidden lg:flex`.
- Mobile topbar: `md:hidden` → `lg:hidden`.
- Expandable mobile search: `md:hidden` → `lg:hidden`.
- Main content wrapper: `p-4 sm:p-6 md:p-8` → `p-4 sm:p-6 lg:p-8`.
- Mobile bottom dock: `dock ... md:hidden` → `dock ... lg:hidden`.
- Sidebar `md:*` classes → `lg:*` classes.
- Backdrop `md:hidden` → `lg:hidden`.
- Drawer close button `md:hidden` → `lg:hidden`.

*Depends on:* nothing.

### Step 1.2 — Add desktop sidebar collapse control

**File:** `src/app/(portal)/PortalShell.tsx`

Add state:

```tsx
const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
```

- Read/write `localStorage` key `advers-portal-sidebar-collapsed` in a mount effect; persist on change.
- Add a hamburger button at the start of the desktop topbar (`hidden lg:inline-flex`):
  - `Menu` icon when the sidebar is open (click collapses).
  - `Menu`/`PanelLeftOpen` icon when collapsed (click expands).
  - `aria-label={sidebarCollapsed ? "Show sidebar" : "Hide sidebar"}` and `aria-expanded={!sidebarCollapsed}`.
- Sidebar class: add `lg:hidden` when `sidebarCollapsed` is true; otherwise keep `lg:flex`.
- When collapsed, the main column should naturally expand because the sidebar is removed from layout.

*Depends on:* Step 1.1.

### Step 1.3 — Keep mobile/tablet drawer behaviour and improve it

**File:** `src/app/(portal)/PortalShell.tsx`

- Keep the existing mobile hamburger in the `<lg` topbar opening `mobileNavOpen`.
- Add `useEffect(() => { setMobileNavOpen(false); }, [pathname]);` so navigation closes on route change even if a link misses `onClick`.
- Add `Escape` key handling to close the mobile drawer and the More drawer.
- Add body scroll lock while the mobile drawer is open:

```tsx
useEffect(() => {
  if (!mobileNavOpen) return;
  const previous = document.body.style.overflow;
  document.body.style.overflow = "hidden";
  return () => { document.body.style.overflow = previous; };
}, [mobileNavOpen]);
```

- Ensure the drawer’s first focusable item receives focus when opened (optional but recommended).
- Keep the backdrop click, close button, and nav-link auto-close behaviour already present.

*Depends on:* Step 1.1.

### Step 1.4 — Align page-level breakpoints that assume the sidebar

**Files:** `src/app/(portal)/portal/dashboard/*`, other portal pages as needed.

- Replace shell-dependent `md:` padding/offset assumptions with `lg:` where they relate to the sidebar/dock (for example `pb-24 md:pb-8` → `pb-24 lg:pb-8`).
- Do **not** blindly replace component grid breakpoints; `sm:grid-cols-2` and `md:grid-cols-2` on forms can stay unless they cause overflow.

*Depends on:* Step 1.1.

---

## Phase 2 — Restore the desktop dashboard, keep the mobile overview

**Goal:** Desktop (`lg+`) uses the previous, balanced dashboard. Tablet/mobile (`<lg`) keeps the new mobile overview.

### Step 2.1 — Create `DesktopDashboard.tsx` from the previous implementation

**Source:** commit `c8387b0`, file `src/app/(portal)/portal/dashboard/DashboardClient.tsx` (the version before the mobile overview rewrite).

**New file:** `src/app/(portal)/portal/dashboard/DesktopDashboard.tsx`

- Copy the previous layout:
  - Welcome header with “Create campaign” CTA.
  - 4 KPI cards: Total campaigns, Active campaigns, Campaign spend, Pending review.
  - `AdversPostsWidget` (wide sponsored posts block).
  - “Explore advertising channels” section with 8 channel tiles.
  - Lower split: Recent campaigns (2/3 width) + “Grow with AdBoosters” panel (1/3 width).
- Rename the default export to `DesktopDashboard`.
- Accept only `posts: AdversPostView[]` (the previous component only needed posts).
- Keep `"use client"` because it uses `useCampaign`.
- Replace any legacy `--portal-*` colours with the current semantic tokens only if the existing file still uses outdated values; otherwise keep the already-migrated token classes.
- Remove unused imports from the copied file.

*Depends on:* nothing.

### Step 2.2 — Extract the mobile overview

**New file:** `src/app/(portal)/portal/dashboard/MobileOverview.tsx`

- Move the current mobile-first sections from `DashboardClient.tsx` into this component:
  - mobile “Overview” + Refresh row
  - `PromoCarousel`
  - `AccountSummaryCards` (mobile only)
  - `AdBoostersPreview`
  - `CampaignChannelsGrid`
  - `RecentCampaignsList`
- Props: `posts`, `boosterPreviews`, `walletSummary`.
- Keep the mobile refresh logic (`router.refresh()` + `useTransition`) here, or share it through a small hook if preferred.
- Add `pb-24 lg:pb-0` so the fixed dock never covers the final campaign row.
- Remove the old desktop KPI block from this component.

*Depends on:* nothing; parallel with Step 2.1.

### Step 2.3 — Make `DashboardClient.tsx` a responsive shell

**File:** `src/app/(portal)/portal/dashboard/DashboardClient.tsx`

Replace the current implementation with a thin responsive shell:

```tsx
"use client";

import DesktopDashboard from "./DesktopDashboard";
import MobileOverview from "./MobileOverview";
import type { AdversPostView } from "@/server/data/posts";
import type { BoosterPreviewItem } from "@/server/data/booster";
import type { WalletSummary } from "@/server/data/wallet";

export default function DashboardClient(props: {
  posts: AdversPostView[];
  boosterPreviews: BoosterPreviewItem[];
  walletSummary: WalletSummary;
}) {
  return (
    <>
      <div className="hidden lg:block">
        <DesktopDashboard posts={props.posts} />
      </div>
      <div className="lg:hidden">
        <MobileOverview
          posts={props.posts}
          boosterPreviews={props.boosterPreviews}
          walletSummary={props.walletSummary}
        />
      </div>
    </>
  );
}
```

- Do not render both layouts with data-dependent side effects; both are presentational.
- If hiding one layout with CSS causes duplicate carousel state, keep it as-is for v1; no auto-advance exists, so it is safe.

*Depends on:* Steps 2.1 and 2.2.

### Step 2.4 — Update the dashboard skeleton

**File:** `src/app/(portal)/portal/dashboard/DashboardSkeleton.tsx`

- Provide a desktop skeleton (`hidden lg:block`) matching the restored KPI + wide posts + channel grid + split panels.
- Provide a mobile skeleton (`lg:hidden`) matching the current mobile sections.
- Keep `aria-busy="true"` and `aria-label="Loading overview"`.

*Depends on:* Step 2.3.

### Step 2.5 — Desktop visual QA targets

At `1280px` and `1440px`:
- KPI cards are four balanced columns.
- Advers Posts block is full content width and not stretched vertically.
- Channel tiles form a 4-column grid with readable descriptions.
- Recent campaigns take 2/3 width and the AdBoosters panel 1/3 width.
- No mobile carousel, account summary card, or mobile 2×4 channel grid appears above the desktop content.

At `768px` and `1023px`:
- Hamburger opens the sidebar drawer.
- Mobile overview order remains: promo → account → AdBoosters → channels → recent campaigns.
- Bottom dock is visible and does not cover the last row.

*Depends on:* Step 2.3.

---

## Phase 3 — Settings desktop layout

**Goal:** `/portal/settings` becomes a two-column settings page with a sticky section nav and compact grouped forms.

### Step 3.1 — Add the settings page container

**File:** `src/app/(portal)/portal/settings/SettingsClient.tsx`

- Wrap the page content:

```tsx
<div className="w-full max-w-[1120px] space-y-6 animate-entrance">
  {/* header */}
  <div className="grid grid-cols-1 lg:grid-cols-[220px_minmax(0,1fr)] gap-6 items-start">
    {/* left nav */}
    <aside className="hidden lg:block sticky top-24">...</aside>
    {/* right content */}
    <div className="min-w-0 space-y-6 lg:max-w-[820px]">...</div>
  </div>
</div>
```

- Keep the existing page header and its “Security & 2FA” / “Wallet & payments” actions.

*Depends on:* nothing.

### Step 3.2 — Build the settings section navigation

**File:** `src/app/(portal)/portal/settings/SettingsClient.tsx`

- Add a daisyUI `menu` card in the left column with links:
  - Profile (`#settings-profile`)
  - Notifications (`#settings-notifications`)
  - Appearance (`#settings-appearance`)
  - Account experience (`#settings-account`)
  - Security & email (`#settings-security`)
  - Danger zone (`#settings-danger`)
- Use lucide icons (`User`, `Bell`, `SunMoon`, `Settings`, `ShieldCheck`, `AlertTriangle`).
- Add `scroll-mt-24` to each target section so anchored headings are not hidden by the sticky topbar.
- On mobile/tablet (`<lg`), hide the left nav and render a horizontal scrollable chip row under the header with the same anchors.
- Optional: simple active-state tracking with an `IntersectionObserver`; not required for v1.

*Depends on:* Step 3.1.

### Step 3.3 — Group and constrain the profile form

**File:** `src/app/(portal)/portal/settings/SettingsClient.tsx`

- Give the profile card `id="settings-profile"` and a clear section heading: “Profile details”.
- Keep the existing form fields and actions, but group them:
  - Row 1: Contact name + Company name.
  - Row 2: Avatar preview + Username + Profile photo URL.
  - Row 3: Email (disabled) + WhatsApp phone.
- Use `lg:grid-cols-2` (not `sm:grid-cols-2`) for field pairs; keep single column on smaller screens.
- Constrain the form to the right-column max width so inputs do not span 1200px.
- Keep the Save button aligned left or right within the card with consistent spacing.

*Depends on:* Step 3.1.

### Step 3.4 — Wrap the remaining cards

**File:** `src/app/(portal)/portal/settings/SettingsClient.tsx`

- Add IDs and consistent spacing:
  - `id="settings-notifications"` on the notification preferences card.
  - `id="settings-account"` around `AccountExperienceCard`.
  - `id="settings-appearance"` around `ThemePreferenceCard`.
  - `id="settings-security"` around `EmailChangeCard` + `PasswordCard`.
  - `id="settings-danger"` around `DangerZoneCard`.
- Keep the existing card components unchanged externally; wrap them in `<div id=... className="scroll-mt-24">`.
- Ensure every card uses the same `rounded-3xl`, border and background tokens.

*Depends on:* Step 3.1.

### Step 3.5 — Settings responsive QA

At `390px`:
- Header stacks cleanly; action buttons wrap.
- Horizontal anchor chips scroll without overflowing.
- All inputs fit the viewport; no horizontal scroll.

At `1024px` and `1440px`:
- Left nav is sticky and aligned with the top of the form column.
- Right column stays at a readable width (approx. 820px) and does not stretch.
- Form field pairs align consistently; no lone half-width field at the bottom of a row.
- Anchor links scroll to their section with the heading visible below the topbar.

*Depends on:* Steps 3.2–3.4.

---

## Phase 4 — Portal responsive audit

**Goal:** Catch obvious breakage caused by moving the shell breakpoint from `md` to `lg`.

### Step 4.1 — Audit key portal pages at `1024px`

Read and spot-check these pages in the browser at 1024px:

| Page | Check |
|---|---|
| `portal/campaigns/page.tsx` | header actions, campaign list/grid, no horizontal overflow |
| `portal/campaigns/[id]/page.tsx` | detail columns and payment panels |
| `portal/reports/page.tsx` | KPI grid and charts/tables |
| `portal/wallet/page.tsx` | balance cards, forms and tables |
| `portal/business-profiles/page.tsx` | profile cards grid |
| `portal/team/page.tsx` | invite form + members list |
| `portal/explore/page.tsx` | channel cards grid |
| `portal/adboosters/page.tsx` | marketplace grid |
| `portal/influencers/page.tsx` | influencer cards |
| `portal/support/page.tsx` | form and contact cards |
| `portal/notifications/page.tsx` | list rows |

### Step 4.2 — Fix only breakpoint/spacing regressions

- Apply narrow fixes where the side-by-side layout now starts too early at `md` while the sidebar has disappeared:
  - Prefer `lg:` for shell-adjacent two-column layouts.
  - Leave card grids (`sm:grid-cols-2`, `md:grid-cols-3`) alone unless they visibly overflow.
- Do not redesign pages that look acceptable.
- Add `min-w-0`/`max-w-*` where long campaign titles or tables force horizontal scroll.

*Depends on:* Phase 1 complete.

---

## Relevant Files

### Modify
| File | Change |
|---|---|
| `src/app/(portal)/PortalShell.tsx` | `lg` breakpoints, desktop collapse, focus/scroll behaviour, dock breakpoint |
| `src/app/(portal)/portal/dashboard/DashboardClient.tsx` | Thin responsive shell |
| `src/app/(portal)/portal/dashboard/DashboardSkeleton.tsx` | Responsive desktop/mobile skeletons |
| `src/app/(portal)/portal/settings/SettingsClient.tsx` | Two-column settings layout, section nav, grouped/constrained forms |
| Portal pages listed in Step 4.1 | Targeted breakpoint/spacing fixes only |

### Create
| File | Purpose |
|---|---|
| `src/app/(portal)/portal/dashboard/DesktopDashboard.tsx` | Restored previous desktop dashboard layout |
| `src/app/(portal)/portal/dashboard/MobileOverview.tsx` | Current mobile overview extracted from `DashboardClient` |

### Reuse
| File | Purpose |
|---|---|
| `src/components/portal/AdversPostsWidget.tsx` | Desktop sponsored posts block |
| `src/components/portal/overview/PromoCarousel.tsx` | Mobile promo carousel |
| `src/components/portal/overview/AccountSummaryCards.tsx` | Mobile account summary |
| `src/components/portal/overview/AdBoostersPreview.tsx` | Mobile AdBoosters row |
| `src/components/portal/overview/CampaignChannelsGrid.tsx` | Mobile channel tiles |
| `src/components/portal/overview/RecentCampaignsList.tsx` | Mobile recent campaigns |
| `src/app/(portal)/portal/settings/ThemePreferenceCard.tsx` | Appearance card |
| `src/app/(portal)/portal/settings/AccountExperienceCard.tsx` | Account experience card |
| `src/app/(portal)/portal/settings/EmailChangeCard.tsx` | Email change card |
| `src/app/(portal)/portal/settings/PasswordCard.tsx` | Password card |
| `src/app/(portal)/portal/settings/DangerZoneCard.tsx` | Danger zone |

### Reference
| Reference | Use |
|---|---|
| Git commit `c8387b0`, `src/app/(portal)/portal/dashboard/DashboardClient.tsx` | Source for restored desktop dashboard |
| `src/app/globals.css` | Authoritative design tokens; do not add new hex values |

---

## Verification

```bash
# 1. TypeScript — must be clean
npx tsc --noEmit

# 2. Production build
npx next build --webpack

# 3. Existing unit tests
npm test

# 4. Dev server
npm run dev
```

### Manual QA checklist

**Navigation**
- [ ] At 360px: hamburger visible; opens sidebar drawer; backdrop closes it; `Escape` closes it.
- [ ] At 390px: same as above; header does not wrap or overlap.
- [ ] At 768px: hamburger visible; sidebar is off-canvas; nav links route correctly and close the drawer.
- [ ] At 1024px: sidebar visible by default; desktop hamburger collapses it; hamburger expands it again.
- [ ] At 1440px: same as 1024px; collapse state persists after refresh.
- [ ] Bottom dock is hidden at `lg+` and visible below `lg`.

**Dashboard**
- [ ] Desktop (`lg+`): old dashboard layout restored — KPI row, Advers Posts block, 8 channel tiles, recent campaigns + AdBoosters split.
- [ ] Desktop: no stretched mobile carousel, account cards, or 2×4 mobile channel grid.
- [ ] Tablet (`768–1023`): mobile overview order intact; bottom dock does not cover the last row.
- [ ] Mobile (`<768`): promo → account → AdBoosters → channels → recent campaigns.
- [ ] Refresh button works in both layouts.
- [ ] Create campaign opens the modal with the selected channel where applicable.

**Settings**
- [ ] Desktop: left settings nav visible and sticky; anchor links scroll to each section.
- [ ] Desktop: form fields are grouped and constrained; no full-page stretched inputs.
- [ ] Mobile: horizontal anchor chips scroll; forms remain single-column.
- [ ] Profile save, notification save, theme save, email/password flows still work.
- [ ] Light and dark modes both pass.

---

## Out of Scope

- Public landing, about, contact and visibility-journey pages.
- Admin and Booster areas.
- New dashboard features, new data queries or backend changes.
- Payment gateway work.
- Full visual redesign of every portal module; only breakpoint/spacing regressions found in Step 4 are in scope.
