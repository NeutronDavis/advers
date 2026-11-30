# ADVERS: SME Removal · YellowCard Strip · Light/Dark Mode Implementation Plan

**Plan slug:** `advers-cleanup-and-theming`  
**Created:** 2026-11-30  
**Status:** Implemented (2026-11-30)

---

## TL;DR

Three sequential cleanup and feature work streams:

1. **SME Removal** — Strip every trace of the web-agency / SME-subscription business model (billing plans, onboarding wizard, `SME_HUB` tier, `plans.ts`, `BillingClient`, subscription actions) from the portal, landing page, and admin. ADVERS is a pure multi-channel advertising platform; no SaaS tiers.
2. **YellowCard Strip** — Delete the YellowCard payment provider implementation and the `PAYMENT_PROVIDER` env branch that selects it. Preserve all payment *buttons* and the wallet UI (gateway TBD).
3. **Light / Dark Mode Theming** — Implement the ADVERS Minimal Colour Specification exactly as documented: CSS design tokens in `globals.css`, daisyUI theme override, `[data-theme="dark"]` block, theme toggle persistence via `localStorage`, and a settings card in the portal.

All three tracks run sequentially (Phase A → B → C). Phases A and B can be done in one session; Phase C is larger and may need a dedicated session.

---

## Decisions & Non-Goals

| Decision | Value |
|---|---|
| Payment gateway | **Not decided** — keep all payment buttons/CTAs, strip only YellowCard code |
| Billing / subscription | **Removed entirely** — no SaaS tiers for advertisers |
| Onboarding wizard | **Removed** — portal opens directly to dashboard |
| `plans.ts` / `entitlements.ts` | **Deleted** — not needed for ad-platform model |
| `PlanStatusBanner` | **Removed** from portal layout |
| Auth redirect to `/portal/billing` | **Redirect to `/portal/dashboard` instead** |
| Light mode default | **Yes** — light mode is default; dark is opt-in |
| System preference | **Supported** — `prefers-color-scheme` media query as a third option |
| daisyUI | **Mandatory** — all UI changes must use daisyUI classes |
| TypeScript | **Zero errors** — `npx tsc --noEmit` must pass after every phase |

---

## Phase A — Remove SME / Billing / Onboarding

**Goal:** The portal never mentions billing tiers, subscription plans, or the web-agency onboarding flow.

### Step A1 — Delete the billing portal route

**File:** `src/app/(portal)/portal/billing/` (entire directory)

- Delete `page.tsx` and any client files (`BillingClient.tsx`).
- Add a catch-all redirect: create `src/app/(portal)/portal/billing/page.tsx` containing only:
  ```tsx
  import { redirect } from "next/navigation";
  export default function BillingPage() { redirect("/portal/wallet"); }
  ```
  This preserves any deep-links that may be bookmarked without a 404.

### Step A2 — Delete or gut `src/lib/plans.ts`

The file contains `SME_HUB` tier definitions. It is used by `entitlements.ts` and `subscription.ts`.

- **Delete** `src/lib/plans.ts`.
- **Delete** `src/lib/entitlements.ts` (SaaS entitlement logic, not needed).
- **Delete** `src/server/actions/subscription.ts` (subscribeToPlan, cancelPlan actions).
- **Delete** `src/lib/validations/subscription.ts`.

### Step A3 — Fix auth redirects

**File:** `src/server/auth.ts`

Lines that redirect to `/portal/billing` or `/portal/billing?onboarding=1` must redirect to `/portal/dashboard` instead.

- Find all occurrences of `"/portal/billing"` in `auth.ts` → replace with `"/portal/dashboard"`.
- Remove any import of `plans`, `entitlements`, or `subscription` from `auth.ts`.
- The `onboardingProgress` check (line ~297 kpi.ts) should be removed or repurposed — it was measuring web-project delivery progress. Remove from the KPI query.

### Step A4 — Delete the onboarding wizard pages

**Directory:** `src/app/(portal)/portal/onboarding/` — delete entire folder.

- Add a redirect shim: `src/app/(portal)/portal/onboarding/page.tsx` → `redirect("/portal/dashboard")`.

### Step A5 — Delete the welcome page

**File:** `src/app/(portal)/portal/welcome/page.tsx`

- Replace with `redirect("/portal/dashboard")`.

### Step A6 — Strip `PlanStatusBanner` from portal layout

**File:** `src/app/(portal)/layout.tsx`

- Remove the `<PlanStatusBanner />` component (or the import of it).
- Delete `src/components/PlanStatusBanner.tsx`.

### Step A7 — Remove SME references from landing page and components

**File:** `src/app/page.tsx`
- Remove the `<PackagesSection />` import and usage.
- Remove any section that describes SME pricing tiers or "web services".

**File:** `src/components/PackagesSection.tsx`
- Replace entirely with an **ADVERS Channel Showcase** component (8 advertising channels with brief descriptions and a CTA "Explore Channels" linking to `/portal/explore`). Use daisyUI `card` components. Rebrand as `ChannelShowcaseSection.tsx`.

**File:** `src/components/ModernStandardSection.tsx`
- Audit contents. If it promotes web-design packages or SME-tier features → rewrite as a "Why ADVERS?" benefit section (3–4 cards: scale, proof-of-performance, trusted local media, escrow security). Keep the daisyUI card layout. Rename to `WhyAdversSection.tsx`.

**File:** `src/components/PremiumPlacementsSection.tsx`
- If this talks about advertising placements (DOOH, Radio, etc.) it is **correct and should remain**. Only remove if it references SME pricing. Audit before touching.

**File:** `src/components/StatsSection.tsx`
- Audit stats copy. Remove any "X SME clients served" style language. Replace with platform stats: "8 channels", "Active DOOH screens", "AdBoosters", etc.

**File:** `src/app/about/page.tsx`
- Remove any "web design for SMEs" positioning. ADVERS is "Nigeria's multi-channel advertising platform".

**File:** `src/app/visibility-journey/page.tsx`
- Audit and remove SME-specific journey language if present.

**File:** `src/app/(admin)/admin/posts/AdminPostsClient.tsx` line 335
- Change placeholder `"e.g. Lagos SMEs interested in retail"` → `"e.g. Lagos business owners, 25–45, urban"`.

### Step A8 — Remove SME / onboarding from admin nav and KPIs

**File:** `src/app/(admin)/admin/subscriptions/page.tsx`
- Remove entirely (or redirect to `/admin`) — SaaS subscription management is no longer relevant.

**File:** `src/app/(admin)/admin/page.tsx` (Cockpit)
- Remove `stuckOnboarding` metric card if present.
- Remove `billingPeriod` / subscription-related KPIs.

**File:** `src/server/kpi.ts`
- Remove `stuckOnboarding` query block (lines ~275–358).
- Remove subscription-tier KPI aggregations.

### Step A9 — TypeScript check

```bash
npx tsc --noEmit
```
Fix any broken imports caused by deleted files before proceeding to Phase B.

---

## Phase B — Remove YellowCard Payment Gateway

**Goal:** No YellowCard code remains. Payment buttons stay as-is (UI placeholder).

### Step B1 — Delete the YellowCard provider file

**File:** `src/server/payments/yellowcard-provider.ts` — **delete entirely**.

### Step B2 — Gut `src/server/payments/index.ts`

Current code:
```ts
import { yellowCardProvider } from "./yellowcard-provider";
// ...
if (normalized === "yellowcard" || normalized === "yellow-card") { ... }
export { mockProvider, yellowCardProvider };
```

New code:
```ts
import { mockProvider } from "./mock-provider";

export function getPaymentProvider() {
  // Payment gateway not yet decided — using mock provider.
  // Replace this function when a gateway is selected.
  return mockProvider;
}

export { mockProvider };
```

### Step B3 — Remove `YELLOWCARD_API_KEY` from env references

**File:** `.env.example` (or `.env.local.example`) — remove the `YELLOWCARD_API_KEY` line.  
**File:** Any documentation or README referencing YellowCard — update to say "Payment gateway TBD".

### Step B4 — Audit wallet checkout for gateway calls

**File:** `src/app/(portal)/portal/wallet/checkout/[reference]/MockCheckoutClient.tsx`
- Confirm it only calls `mockProvider` and does not reference YellowCard directly.
- If it does reference YellowCard, replace with `mockProvider`.

**File:** `src/server/payments/processing.ts`
- Remove any `yellowCardProvider` branch or import.
- Route all provider calls through `getPaymentProvider()` from `index.ts`.

### Step B5 — TypeScript check

```bash
npx tsc --noEmit
```

---

## Phase C — Light / Dark Mode Implementation (ADVERS Spec)

**Source document:** `doc/ADVERS_Minimal_Light_Dark_Mode_Technical_Specification.docx`

**Visual direction:** Deep navy + orange primary brand, white/soft-grey light surfaces, deep navy/charcoal-blue dark surfaces.

### Step C1 — Establish CSS design tokens in `globals.css`

**File:** `src/app/globals.css`

Add the following token block **above** all other rules. This is the authoritative single source of truth — no hardcoded hex values anywhere else:

```css
/* ── ADVERS Brand Tokens (fixed in both themes) ── */
:root {
  --advers-navy: #17243A;
  --advers-orange: #F26A3D;
  --advers-black: #101113;
  --advers-grey: #F5F6F8;
  --advers-white: #FFFFFF;
  --advers-gold: #EFBD4F;

  /* Product accent colours */
  --accent-ai: #6651D8;
  --accent-advertiser: #17243A;
  --accent-adbooster: #438F79;
  --accent-country: #EFBD4F;
  --accent-wallet: #285D60;
  --accent-analytics: #3978B8;

  /* Status colours */
  --status-success: #438F79;
  --status-pending: #D69B32;
  --status-error: #D9534F;
  --status-info: #3978B8;
  --status-ai: #6651D8;
  --status-disabled: #9299A3;

  /* ── Light Mode Semantic Tokens (default) ── */
  --surface-page: #F5F6F8;
  --surface-sidebar: #FFFFFF;
  --surface-card: #FFFFFF;
  --surface-raised: #FFFFFF;
  --surface-input: #FFFFFF;
  --surface-hover: #F5F6F8;
  --surface-active-nav: #FDE9E2;

  --text-primary: #101113;
  --text-secondary: #667085;
  --text-muted: #9299A3;

  --border-default: #E6E8EC;

  --btn-primary-bg: #F26A3D;
  --btn-primary-text: #FFFFFF;
  --btn-secondary-bg: #FFFFFF;
  --btn-secondary-text: #17243A;
  --btn-secondary-border: #E6E8EC;
}

/* ── Dark Mode Semantic Tokens ── */
[data-theme="dark"] {
  --surface-page: #0D1420;
  --surface-sidebar: #101A29;
  --surface-card: #151F2E;
  --surface-raised: #1C293A;
  --surface-input: #151F2E;
  --surface-hover: #223247;
  --surface-active-nav: #3A2A2A;

  --text-primary: #F5F7FA;
  --text-secondary: #AAB4C2;
  --text-muted: #7F8B9B;

  --border-default: #2B394B;

  --btn-primary-bg: #F26A3D;
  --btn-primary-text: #FFFFFF;
  --btn-secondary-bg: #1C293A;
  --btn-secondary-text: #F5F7FA;
  --btn-secondary-border: #2B394B;
}
```

### Step C2 — Override daisyUI theme tokens to match ADVERS spec

**File:** `src/app/globals.css`

After the token block, add a daisyUI `[data-theme="advers-light"]` and `[data-theme="advers-dark"]` configuration, or override the default `light` / `dark` daisyUI themes:

```css
/* Map daisyUI semantic vars to ADVERS tokens */
:root, [data-theme="light"] {
  --color-base-100: var(--surface-page);
  --color-base-200: var(--surface-hover);
  --color-base-300: var(--border-default);
  --color-base-content: var(--text-primary);
  --color-primary: var(--advers-orange);
  --color-primary-content: #FFFFFF;
  --color-secondary: var(--advers-navy);
  --color-secondary-content: #FFFFFF;
  --color-accent: var(--advers-gold);
  --color-neutral: var(--text-secondary);
  --color-info: var(--status-info);
  --color-success: var(--status-success);
  --color-warning: var(--status-pending);
  --color-error: var(--status-error);
}

[data-theme="dark"] {
  --color-base-100: var(--surface-page);
  --color-base-200: var(--surface-card);
  --color-base-300: var(--surface-raised);
  --color-base-content: var(--text-primary);
  --color-primary: var(--advers-orange);
  --color-primary-content: #FFFFFF;
  --color-secondary: var(--advers-navy);
  --color-secondary-content: #FFFFFF;
  --color-accent: var(--advers-gold);
  --color-neutral: var(--text-secondary);
  --color-info: var(--status-info);
  --color-success: var(--status-success);
  --color-warning: var(--status-pending);
  --color-error: var(--status-error);
}
```

### Step C3 — Apply tokens to portal layout and admin layout

**File:** `src/app/(portal)/layout.tsx`
- Replace all hardcoded hex values (`#101113`, `#e8b64b`, `#1a1d21`, etc.) with the CSS token variables via Tailwind's arbitrary value syntax: `bg-[var(--surface-sidebar)]`, `text-[var(--text-primary)]`, `border-[var(--border-default)]`.
- Sidebar background: `bg-[var(--surface-sidebar)]`
- Page canvas: `bg-[var(--surface-page)]`
- Active nav item: `bg-[var(--surface-active-nav)]` with `text-[var(--advers-orange)]`
- Mobile dock: `bg-[var(--surface-card)]` `border-[var(--border-default)]`

**File:** `src/app/(admin)/layout.tsx`
- Same token replacement pattern.

### Step C4 — Apply tokens to all portal pages

For each page listed below, replace inline hardcoded hex/rgba with token variables:

| Page | Key tokens to apply |
|---|---|
| `portal/dashboard/page.tsx` | `--surface-card`, `--text-primary`, `--text-secondary`, `--advers-orange`, `--accent-analytics` |
| `portal/campaigns/page.tsx` | `--surface-card`, `--status-*`, `--border-default` |
| `portal/explore/page.tsx` | `--surface-card`, `--accent-*` per channel |
| `portal/adboosters/page.tsx` | `--accent-adbooster`, `--surface-card` |
| `portal/influencers/page.tsx` | `--surface-card`, `--advers-orange` |
| `portal/wallet/page.tsx` | `--accent-wallet`, `--status-*`, `--surface-card` |
| `portal/support/page.tsx` | `--surface-card`, `--advers-orange` |

### Step C5 — Apply tokens to admin pages

Same pattern for admin pages:

| Page | Key tokens |
|---|---|
| `admin/page.tsx` (Cockpit) | `--surface-card`, `--accent-analytics`, `--advers-orange` |
| `admin/moderation/page.tsx` | `--status-*`, `--surface-card` |
| `admin/inventory/page.tsx` | `--surface-card`, `--advers-navy` |
| `admin/pop/page.tsx` | `--surface-card`, `--status-success` |
| `admin/adboosters/page.tsx` | `--accent-adbooster`, `--surface-card` |
| `admin/finance/page.tsx` | `--accent-wallet`, `--status-*` |

### Step C6 — Apply tokens to landing page components

**Files:** `Hero.tsx`, `StatsSection.tsx`, `WhyAdversSection.tsx` (renamed from ModernStandard), `ChannelShowcaseSection.tsx` (renamed from Packages), `PremiumPlacementsSection.tsx`, `CtaBanner.tsx`, `Footer.tsx`

Use daisyUI utility classes wherever possible (`btn btn-primary`, `card bg-base-100`, `text-base-content`). Use token variables for branded accents.

### Step C7 — Theme toggle component

**Existing file:** `src/components/ThemeToggle.tsx` — upgrade it.

Requirements:
- Three states: Light / Dark / System.
- **Persistence:** `localStorage.setItem("advers-theme", value)`.
- **System:** When set to System, listen to `window.matchMedia("(prefers-color-scheme: dark)")`.
- On load: read `localStorage`, apply `data-theme="dark"` to `<html>` before first paint (add an inline `<script>` to `src/app/layout.tsx` to avoid FOUC).
- UI: daisyUI `swap` component or a small `select` dropdown with Sun / Moon / Monitor icons.

**Anti-FOUC script** to add inside `<head>` in `src/app/layout.tsx`:
```html
<script dangerouslySetInnerHTML={{ __html: `
  (function() {
    var t = localStorage.getItem('advers-theme');
    if (t === 'dark' || (!t && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
      document.documentElement.setAttribute('data-theme', 'dark');
    }
  })();
` }} />
```

### Step C8 — Theme preference in portal settings

**File:** `src/app/(portal)/portal/settings/` — add or update a `ThemePreferenceCard` component (file already exists: `ThemePreferenceCard.tsx`).

- Use the `ThemeToggle` component.
- Label: "Appearance" with sub-label "Choose how ADVERS looks to you".
- Persist via `localStorage`; call the toggle's `setTheme()` function.

### Step C9 — Audit all landing-page and auth pages

**Files:** `src/app/(auth)/login/page.tsx`, `src/app/(auth)/signup/page.tsx`, `src/app/contact/page.tsx`

- Apply `var(--surface-card)` / `var(--text-primary)` patterns.
- Ensure forms remain readable in both modes.

### Step C10 — Verification

```bash
# TypeScript
npx tsc --noEmit

# Dev server
npm run dev

# Manual QA checklist:
# ☐ Toggle Light → Dark → System on desktop, tablet, mobile
# ☐ Every sidebar, card, form, button, badge readable in both modes
# ☐ Logo visible in both modes (may need to check PNG against dark bg)
# ☐ Status colours (success/pending/error) unchanged in both modes
# ☐ Refresh page — theme preference remembered (no FOUC)
# ☐ No hardcoded hex colours remain in portal/admin/landing components
```

---

## Relevant Files — Full Reference

### Phase A (SME Removal)

| Action | File |
|---|---|
| **Delete** | `src/app/(portal)/portal/billing/` (whole dir) → add redirect shim |
| **Delete** | `src/app/(portal)/portal/onboarding/` (whole dir) → add redirect shim |
| **Replace** with redirect | `src/app/(portal)/portal/welcome/page.tsx` |
| **Delete** | `src/lib/plans.ts` |
| **Delete** | `src/lib/entitlements.ts` |
| **Delete** | `src/server/actions/subscription.ts` |
| **Delete** | `src/lib/validations/subscription.ts` |
| **Delete** | `src/app/(admin)/admin/subscriptions/page.tsx` |
| **Delete** | `src/components/PlanStatusBanner.tsx` |
| **Edit** | `src/server/auth.ts` — replace `/portal/billing` redirects |
| **Edit** | `src/server/kpi.ts` — remove `stuckOnboarding` block |
| **Edit** | `src/app/page.tsx` — remove PackagesSection import |
| **Rewrite** | `src/components/PackagesSection.tsx` → `ChannelShowcaseSection.tsx` |
| **Rewrite** | `src/components/ModernStandardSection.tsx` → `WhyAdversSection.tsx` |
| **Audit+Edit** | `src/components/StatsSection.tsx` |
| **Audit+Edit** | `src/app/about/page.tsx` |
| **Edit** | `src/app/(admin)/admin/posts/AdminPostsClient.tsx` line 335 |

### Phase B (YellowCard)

| Action | File |
|---|---|
| **Delete** | `src/server/payments/yellowcard-provider.ts` |
| **Rewrite** | `src/server/payments/index.ts` |
| **Edit** | `src/server/payments/processing.ts` |
| **Edit** | `.env.example` / `.env.local.example` |
| **Audit** | `src/app/(portal)/portal/wallet/checkout/[reference]/MockCheckoutClient.tsx` |

### Phase C (Light/Dark Mode)

| Action | File |
|---|---|
| **Edit** | `src/app/globals.css` — add token block + daisyUI overrides |
| **Edit** | `src/app/layout.tsx` — add anti-FOUC script |
| **Edit** | `src/app/(portal)/layout.tsx` — replace hardcoded hex with tokens |
| **Edit** | `src/app/(admin)/layout.tsx` — replace hardcoded hex with tokens |
| **Edit** | All 7 portal pages (dashboard, campaigns, explore, adboosters, influencers, wallet, support) |
| **Edit** | All 6 admin pages (cockpit, moderation, inventory, pop, adboosters, finance) |
| **Edit** | All landing components (Hero, Stats, WhyAdvers, ChannelShowcase, PremiumPlacements, CtaBanner, Footer) |
| **Rewrite** | `src/components/ThemeToggle.tsx` — 3-state toggle + localStorage |
| **Edit** | `src/app/(portal)/portal/settings/ThemePreferenceCard.tsx` |
| **Edit** | Auth pages (login, signup) |

---

## Verification

After each phase:

```bash
# TypeScript — must be zero errors
npx tsc --noEmit

# Build check
npx next build --webpack
```

After Phase C full completion — manual QA checklist from Step C10 above.

---

## User Actions Required (run from your own terminal)

The sandbox has no outbound network. These commands must be run locally:

```bash
# 1. Push updated schema to Aiven MySQL
npx prisma db push

# 2. Seed the database with realistic ADVERS data
npm run seed
```

---

## Out of Scope

- Payment gateway integration (not decided — keep buttons, skip integration)
- Campaign creation flow completion (separate task)
- Influencer marketplace real data (pending API)
- Mobile app (this plan covers web portal only)
- Email notifications / transactional email
