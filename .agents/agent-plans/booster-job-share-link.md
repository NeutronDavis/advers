# Plan: Booster Job Share Button + Public Share/Preview Page

**Status**: Done

## Summary
On `/portal/booster-jobs`, advertisers can create Booster job requests, but there is no way to share a created job. Add a **Share job** button to every advertiser job card that copies/shares a public URL (`/jobs/[jobId]`). The public URL renders a shareable job detail page and includes server-side Open Graph/Twitter metadata plus a dynamic preview image so pasting the link on WhatsApp, Telegram, X, etc. shows the job title, remote/on-site condition, budget/category/location, and the rest of the job information.

The share link is public (no login required for viewing/preview) and works immediately after creation, including newly created `DRAFT` jobs (status shown as Pending review/Draft); the protected `/booster/jobs/[id]` workspace remains the place to apply after login.

## Scope
- **In-Scope**:
  - Share button on every job card in `AdvertiserBoosterJobsClient` with native Web Share API fallback to clipboard copy + visible success/error notice.
  - Public route `/jobs/[id]` (`src/app/jobs/[id]/page.tsx`) showing job title, remote/on-site condition, category, status, location, budget/payment model, deadline, description, scope, required skills, proof requirements, verification level, linked campaign/business/team names (safe public fields), posted date, and CTA to open in the Booster workspace.
  - Server-side `generateMetadata` for title/description/Open Graph/Twitter metadata; metadata description explicitly includes remote status (Remote / On-site + location), category, budget/payment model, deadline.
  - Dynamic `opengraph-image.tsx` route for `/jobs/[id]` producing a branded 1200×630 preview card with job title, Remote/On-site badge, category, location, budget, deadline.
  - Public server data helper `getPublicBoosterJob(id)` in `src/server/data/booster.ts`.
  - Pure share summary/path helpers in `src/lib/booster-job-share.ts` with unit tests.
- **Out-of-Scope**:
  - Database schema/migration changes.
  - Allowing unauthenticated users to apply directly on `/jobs/[id]` (CTA goes to the protected Booster job detail/login flow).
  - Editing/cancelling jobs from the public page.
  - Admin moderation/publish workflow changes.
  - Sharing from the Booster marketplace/detail pages (`/booster/jobs`) or admin pages.
  - Removing authentication or private applicant/deliverable data exposure (public view excludes applications, deliverables, assigned booster, payout/earnings, notes not intended for public).
  - Custom URL shortener/analytics.

## Implementation Steps

### Phase 1: Public Share Data & Helpers
1. **Add public job data helper**
   - *Files*: `src/server/data/booster.ts`
   - *Details*:
     - Add exported type `PublicBoosterJobView` with safe public fields:
       - `id`, `jobNumber`, `title`, `description`, `scope`, `category`, `categoryLabel`, `isRemote`, `location`, `budget`, `currency`, `paymentModel`, `paymentModelLabel`, `deadline` (ISO string | null), `status`, `statusLabel`, `statusBadgeClass`, `verificationLevel`, `requiredSkills`, `proofRequirements`, `clientName`, `campaignName`, `businessProfileName`, `teamName`, `createdAt`.
     - Add `getPublicBoosterJob(jobId: string): Promise<PublicBoosterJobView | null>`:
       - `prisma.boosterJob.findUnique({ where: { id: jobId }, include: { client: { select: { name: true } }, campaign: { select: { name: true } }, businessProfile: { select: { name: true } }, team: { select: { id: true, name: true } } } })`.
       - Reuse existing `mapJob()` / label maps (`BOOSTER_JOB_CATEGORY_LABELS`, `BOOSTER_PAYMENT_MODEL_LABELS`, `boosterJobStatusLabel`, `boosterJobStatusBadgeClass`) rather than duplicating mapping; return only safe public fields (no application counts/assigned booster/deliverables/client contact).
   - *Dependencies*: None.

2. **Add pure share helpers and tests**
   - *Files*: `src/lib/booster-job-share.ts` (new), `src/lib/__tests__/booster-job-share.test.ts` (new)
   - *Details*:
     - `boosterJobSharePath(jobId: string): string` → `/jobs/${encodeURIComponent(jobId)}`.
     - `boosterJobConditionLabel(job: { isRemote: boolean; location: string }): string` → `"Remote"` or `"On-site · ${location}"`.
     - `boosterJobShareSummary(job: PublicBoosterJobSummaryInput): string` → e.g. `"${categoryLabel} · ${Remote/On-site location} · ₦{budget} ({paymentModelLabel})· ${deadline ? `Deadline ${date}` : "Flexible deadline"}"`; used in metadata description and share text.
     - `boosterJobShareText(job): string` combining title + summary.
     - Tests: path encoding, Remote vs On-site label, summary includes category/remote condition/budget/payment model/deadline and handles null deadline.
   - *Dependencies*: None.

### Phase 2: Advertiser Share Button
3. **Add Share job button to `AdvertiserBoosterJobsClient`**
   - *Files*: `src/app/(portal)/portal/booster-jobs/AdvertiserBoosterJobsClient.tsx`
   - *Details*:
     - Import `Share2`/`Link2` icon from `lucide-react` and helpers from `@/lib/booster-job-share`.
     - Add `shareJob(job: BoosterJobCard)` handler:
       - Build absolute URL: `${window.location.origin}${boosterJobSharePath(job.id)}` (works local/prod; metadataBase handles canonical preview host in production).
       - Build `title = job.title`, `text = boosterJobShareText(job)`.
       - If `navigator.share` exists: `await navigator.share({ title, text, url })` (ignore user abort `AbortError` silently).
       - Else: `await navigator.clipboard.writeText(url)`; on success set notice `"Job link copied. Paste it anywhere to share."`; on clipboard failure show error + fallback `window.prompt("Copy this job link", url)`.
     - Render a **Share job** button in the card footer actions (next to Cancel) for every job card, including newly created jobs after `router.refresh()` (new job appears at top since list is `createdAt desc`). Button includes Share icon and `Share job` label, styled consistently with existing btn-xs ghost buttons.
     - Keep existing create/cancel/rating/dispute behavior unchanged.
     - Optional: after successful job creation (`requestBoosterJobAction` returns `{ success, id }`), the refreshed job card shows the Share button; no need to auto-open share sheet.
   - *Dependencies*: Depends on Step 2.

### Phase 3: Public Job Page + Preview Metadata
4. **Build public job share page**
   - *Files*: `src/app/jobs/[id]/page.tsx` (new)
   - *Details*:
     - Server component, `export const dynamic = "force-dynamic"`; no `requireUser()`; proxy does not protect `/jobs`.
     - `params: Promise<{ id: string }>` (Next 16 async params); call `getPublicBoosterJob(id)`; `if (!job) notFound()`.
     - Render standalone branded public page (header Advers logo/link home, main card):
       - Title, job number, status badge, category badge.
       - Prominent **Remote** / **On-site · {location}** condition badge.
       - Budget + payment model, deadline (or "Flexible deadline"), posted date.
       - Description, scope (if present), required skills list, proof requirements list, verification level (if present).
       - Linked campaign/business/team names if present (client display name only; no emails/contacts/private data).
       - CTA link to `/booster/jobs/${job.id}` ("Open in Booster workspace" / "Sign in to apply") — existing protected route handles login redirect.
     - Use existing portal/form styling conventions but standalone (or simple public layout) without exposing portal sidebar; responsive mobile/desktop.
   - *Dependencies*: Depends on Steps 1–2.

5. **Add dynamic metadata for link previews**
   - *Files*: `src/app/jobs/[id]/page.tsx`
   - *Details*:
     - Export `async generateMetadata({ params }): Promise<Metadata>`:
       - Resolve `id`, fetch `getPublicBoosterJob(id)`.
       - If missing: `{ title: "Booster job not found | Advers", description: "This Advers Booster job could not be found." }`.
       - Else return:
         - `title: job.title` (root template appends `| Advers`)
         - `description: boosterJobShareSummary(job)` (includes category, Remote/On-site location, budget/payment model, deadline, and optionally trimmed description? Summary should make remote condition and key info visible in preview; include short job description snippet if length allows).
         - `alternates: { canonical: boosterJobSharePath(job.id) }`
         - `openGraph: { type: "article", locale: "en_NG", siteName: "Advers", url: boosterJobSharePath(job.id), title: job.title, description, images: [{ url: `/jobs/${job.id}/opengraph-image`, width: 1200, height: 630, alt: job.title }] }`
         - `twitter: { card: "summary_large_image", title: job.title, description, images: [`/jobs/${job.id}/opengraph-image`] }`
       - Root layout already sets `metadataBase: new URL("https://advers.com.ng")`, so relative URLs resolve to absolute preview URLs.
   - *Dependencies*: Depends on Steps 1, 4.

6. **Add dynamic Open Graph preview image**
   - *Files*: `src/app/jobs/[id]/opengraph-image.tsx` (new)
   - *Details*:
     - Model after existing `src/app/opengraph-image.tsx` (`ImageResponse` from `next/og`, `size = { width: 1200, height: 630 }`, `contentType = "image/png"`).
     - `export const runtime = "nodejs"` so Prisma can run.
     - Async default export receives `params: Promise<{ id: string }>`; fetch `getPublicBoosterJob(id)`.
     - Render branded 1200×630 card:
       - Advers wordmark/accent color.
       - Job title (clamped/wrapped), category, prominent **Remote** or **On-site · location** pill, budget + payment model, deadline, and "Booster Job" label.
       - Fallback card with "Booster job not found" if job missing.
     - Use inline styles compatible with Satori/ImageResponse (no unsupported CSS).
   - *Dependencies*: Depends on Step 1.

### Phase 4: Verification
7. **Run automated checks**
   - *Details*:
     - `npm test` (new `booster-job-share.test.ts`; existing tests unaffected)
     - `npx tsc --noEmit`
     - `npm run build` (stop dev server if Prisma DLL lock)
   - *Dependencies*: Depends on Steps 1–6.

8. **Manual verification**
   - *Details*:
     - On `/portal/booster-jobs`, create a job (e.g. Remote checked / unchecked); after list refresh, confirm the new card has a **Share job** button.
     - Click Share job in desktop browser without native share → link copies to clipboard and notice appears; paste link in browser/new tab.
     - Open `/jobs/[id]` logged out/incognito: public page renders full job info; Remote/On-site badge matches checkbox/location; no login required; CTA opens `/booster/jobs/[id]` and redirects to login when logged out.
     - Test both Remote and On-site jobs; test missing/invalid job id → 404.
     - Inspect page HTML/head (view-source or browser devtools) and confirm `og:title`, `og:description` (contains Remote/On-site condition, category, budget/payment model, deadline), `twitter:card`, and `og:image` pointing to `/jobs/[id]/opengraph-image`.
     - Open the OG image URL directly and confirm the generated preview image shows job title, remote/on-site condition, and key details.
     - Optionally validate link preview using WhatsApp/Telegram/X or a preview debugger.
   - *Dependencies*: Depends on Step 7.

## Relevant Files & Symbols
- `src/app/(portal)/portal/booster-jobs/AdvertiserBoosterJobsClient.tsx`: job card footer actions; add `shareJob` + Share button.
- `src/lib/booster-job-share.ts` (new): `boosterJobSharePath`, `boosterJobConditionLabel`, `boosterJobShareSummary`, `boosterJobShareText`.
- `src/lib/__tests__/booster-job-share.test.ts` (new): pure helper tests.
- `src/server/data/booster.ts`: `PublicBoosterJobView`, `getPublicBoosterJob`, reuse `mapJob`/status/category/payment label maps.
- `src/app/jobs/[id]/page.tsx` (new): public share page + `generateMetadata`.
- `src/app/jobs/[id]/opengraph-image.tsx` (new): dynamic `ImageResponse` preview.
- `src/app/opengraph-image.tsx`: reference for `ImageResponse` implementation.
- `src/app/layout.tsx`: existing `metadataBase` (`https://advers.com.ng`) and title template; no change required.
- `src/lib/format.ts`: reuse `formatNaira`/`formatDate` for public page/OG text; `src/lib/booster-status.ts`: existing labels/badges.
- `src/proxy.ts`: `/jobs` is not in protected matcher; verify no auth redirect.

## Verification Plan
1. **Automated Tests**:
   - `npm test`
   - `npx tsc --noEmit`
   - `npm run build`
2. **Manual Verification**:
   - Share button copies/navigates correctly; public `/jobs/[id]` page displays full job details and remote/on-site condition.
   - Open Graph/Twitter metadata and dynamic image show job title, remote condition, budget/category/deadline; pasted link preview works on external platform.
   - Invalid/cancelled job behavior and protected apply CTA behave as designed; no private applicant/booster data exposed.

## Context & Decisions Log
- **2026-12-27**: User requirement (verbatim): "after creating a booter job in `/booster-jobs` page, they should be a share button to share the job created and when copy the link and pest on another platform it should show the jobtitle and job condition if it's remote or not and th rest of the information"
- **2026-12-27**: Decision: use public route `/jobs/[id]` with server-rendered `generateMetadata` + dynamic `opengraph-image` so external platform previews (WhatsApp/Telegram/X/etc.) work from standard Open Graph/Twitter tags without requiring authentication.
- **2026-12-27**: Decision: share button appears on every advertiser job card immediately after creation (including `DRAFT` status, since jobs are created in DRAFT pending admin review); public page shows the status badge and CTA into the protected Booster workspace, without allowing unauthenticated applications.
- **2026-12-27**: Decision: public job view exposes only safe public fields (title/description/scope/location/remote/category/budget/payment model/deadline/skills/proof requirements/verification level/status/display names); excludes applications, deliverables, assigned booster, client contacts, and internal metadata.

## Key Decisions & Trade-offs
- **Public share page with OG tags vs. sharing authenticated route**: `/portal/booster-jobs` and `/booster/jobs/[id]` require login; a public `/jobs/[id]` route is required for link previews and for external viewers without accounts.
- **Immediate sharing of newly created DRAFT jobs**: matches the user flow (share right after create); public status badge communicates review state and the apply CTA goes through the protected Booster workspace.
- **Dynamic OG image per job**: provides rich branded previews with title + remote condition + budget even if platforms ignore description; uses existing `ImageResponse` pattern.
- **No schema change**: all data already exists on `BoosterJob`; no migration needed.
