# Plan: Cloudinary Media Storage Integration

**Status**: Done

## Summary
Replace the local filesystem media storage driver (`public/uploads`) with Cloudinary so every media upload (campaign channel assets, radio booking MP3 audio, portfolio images/videos, smoke test uploads) is stored in Cloudinary and its secure URL is persisted in the database.

All existing upload code already funnels through `saveUploadedFile` / `deleteUploadedFile` in `src/server/storage/index.ts`:
- `src/server/actions/media.ts` (`uploadMediaAssetAction`) — used by campaign creation modal channel media and booster portfolio uploads.
- `src/server/actions/radio-bookings.ts` (`uploadRadioBookingAudioAction`) — radio booking MP3 uploads.
- `scripts/media-smoke.ts` — storage smoke test.

Changing the storage driver centralizes Cloudinary integration and ensures every `MediaAsset.url` row stores the Cloudinary `secure_url` and `storageKey` stores a Cloudinary identifier for deletion. No database schema change is required: `MediaAsset.url` and `MediaAsset.storageKey` already exist and are written by the actions.

## Scope
- **In-Scope**:
  - Add Cloudinary server SDK dependency (`cloudinary`) and configure lazily from environment variables:
    - `CLOUDINARY_CLOUD_NAME`
    - `CLOUDINARY_API_KEY`
    - `CLOUDINARY_API_SECRET`
    - `CLOUDINARY_FOLDER` (optional; defaults to `advers`, treating the provided "Key Name: advers" as the asset folder prefix)
  - Rewrite `saveUploadedFile` to upload via Cloudinary signed server-side `upload_stream` (`resource_type: "auto"`, folder `advers/<userId>/`) and return `secure_url` + parseable `storageKey`.
  - Rewrite `deleteUploadedFile` to destroy Cloudinary assets by `storageKey`, while retaining backward-compatible local deletion for existing `uploads/...` keys.
  - Update `.env.example` with Cloudinary variable placeholders (no real secrets committed); configure local/droplet `.env` out-of-band.
  - Update `scripts/media-smoke.ts` comments/behavior verification for Cloudinary; no schema changes.
  - Add `res.cloudinary.com` to `next.config.mjs` remote image patterns for future Next `<Image>` use.
  - Verify all upload paths persist Cloudinary URL in DB (`MediaAsset.url`, campaign `creativeAssetUrl`, radio booking media relation).
- **Out-of-Scope**:
  - Migrating/backfilling existing local `public/uploads` files or existing `MediaAsset.url` rows to Cloudinary (old URLs remain readable via local fallback until manually migrated).
  - Direct browser-to-Cloudinary unsigned/signed upload flow (uploads continue through server actions; signed server uploads use API secret safely).
  - Cloudinary transformations/optimization/CDN presets or video transcoding profiles.
  - Antivirus scanning integration changes (`scanStatus` remains existing workflow).
  - Deleting `MediaAsset` rows when portfolio/campaign links are removed (existing behavior unchanged; storage cleanup only on failed upload/delete calls).
  - Committing actual API credentials in repository or plan file.

## Implementation Steps

### Phase 1: Dependency & Configuration
1. **Install Cloudinary SDK**
   - *Files*: `package.json`, `package-lock.json`
   - *Details*:
     - Add `cloudinary` to `dependencies` (server-side usage only; no client bundle import).
   - *Dependencies*: None.

2. **Document environment variables**
   - *Files*: `.env.example`, `.env` (local/droplet only, gitignored), deployment env setup
   - *Details*:
     - Add to `.env.example`:
       ```env
       CLOUDINARY_CLOUD_NAME=""
       CLOUDINARY_API_KEY=""
       CLOUDINARY_API_SECRET=""
       CLOUDINARY_FOLDER="advers"
       ```
     - Put the actual credentials in local `.env` and droplet PM2 environment/`.env` (never commit `.env`).
     - Note: because the API secret was shared in chat, recommend rotating it in Cloudinary console after verifying integration; use the rotated value in env.
   - *Dependencies*: None.

### Phase 2: Cloudinary Storage Driver
3. **Implement Cloudinary upload/delete in storage driver**
   - *Files*: `src/server/storage/index.ts` (optionally split `src/server/storage/cloudinary.ts`)
   - *Details*:
     - Keep exported `StoredFile` shape `{ storageKey: string; url: string }` so existing callers (`media.ts`, `radio-bookings.ts`, `media-smoke.ts`) require no API changes.
     - Read config lazily in a helper (do not throw at module import/build time):
       - require `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`; throw a clear error in `saveUploadedFile`/`deleteUploadedFile` if upload attempted without configuration.
       - `const folder = (process.env.CLOUDINARY_FOLDER || "advers").replace(/^\/+|\/+$/g, "");`
     - In `saveUploadedFile({ buffer, originalName, userId })`:
       - `sanitizeFileName(originalName)`; strip extension for Cloudinary `public_id`; generate `${randomUUID()}-${baseName}`.
       - `folderPath = `${folder}/${userId}`` (sanitize/encode userId if needed; cuid is safe).
       - Use `cloudinary.uploader.upload_stream({ folder: folderPath, public_id, resource_type: "auto", overwrite: false }, callback)` wrapped in a Promise; write `buffer.end()`.
       - On Cloudinary error reject with clear error message; validate result has `public_id`, `resource_type`, `secure_url`.
       - Return `storageKey` in a parseable format carrying resource type + public id, e.g. `image/<public_id>` / `video/<public_id>` / `raw/<public_id>`; return `url: result.secure_url`.
     - In `deleteUploadedFile(storageKey)`:
       - If `storageKey` starts with `uploads/` (legacy local keys): retain existing local `unlink(public/storageKey)` best-effort behavior.
       - Otherwise split `${resourceType}/${publicId}` where resourceType in `image|video|raw`; call `cloudinary.uploader.destroy(publicId, { resource_type: resourceType, invalidate: true })`; swallow/log best-effort errors (do not break user action cleanup).
     - Ensure `cloudinary` config is set with `cloud_name`, `api_key`, `api_secret`, `secure: true` in a lazy configure helper.
   - *Dependencies*: Depends on Step 1–2.

4. **Update smoke script/documentation and Next image config**
   - *Files*: `scripts/media-smoke.ts`, `next.config.mjs`
   - *Details*:
     - Update `media-smoke.ts` comments from "local driver" to Cloudinary driver; keep existing upload/delete calls (they now exercise Cloudinary when env is configured).
     - Add `{ protocol: "https", hostname: "res.cloudinary.com" }` to `next.config.mjs` `images.remotePatterns`.
   - *Dependencies*: Parallel with Step 3.

### Phase 3: Verify All Upload Paths & Cleanup Behavior
5. **Audit upload callers for Cloudinary URL persistence**
   - *Files*: inspect/reuse `src/server/actions/media.ts`, `src/server/actions/radio-bookings.ts`, `src/server/actions/campaigns.ts`, `src/server/actions/portfolio.ts`, `src/components/portal/CampaignCreateModal.tsx`, `src/app/booster/profile/edit/PortfolioMediaManager.tsx`
   - *Details*:
     - Confirm no code regressions needed: all already do `stored = await saveUploadedFile(...)` then persist `storageKey: stored.storageKey`, `url: stored.url` in `MediaAsset`; campaign create uses `mediaAssetIds` and `creativeAssetUrl`; radio booking mirrors `mediaAsset.url` into `MediaAsset` + `Campaign.creativeAssetUrl`; portfolio uses uploaded asset id. Since `stored.url` becomes Cloudinary `secure_url`, `MediaAsset.url` stores Cloudinary URL automatically.
     - Verify `deleteUploadedFile(stored.storageKey)` in failure paths of `media.ts`, `radio-bookings.ts` destroys the just-uploaded Cloudinary asset.
     - Confirm API secret is never referenced in client components; only `src/server/storage/*` uses it.
   - *Dependencies*: Depends on Step 3.

6. **Add unit coverage for storage key parsing/helpers (where practical)**
   - *Files*: `src/lib/__tests__/storage.test.ts` (or existing test location) / export pure helpers from storage module
   - *Details*:
     - If helper functions are extracted for `buildCloudinaryStorageKey(resourceType, publicId)` and `parseCloudinaryStorageKey(storageKey)`, add tests validating round-trip, legacy `uploads/...` detection, and invalid-key handling.
     - Avoid importing/configuring Cloudinary at module top-level in tests; keep pure key helpers importable without env vars.
   - *Dependencies*: Parallel with Step 5.

### Phase 4: Verification & Deployment
7. **Run automated checks**
   - *Details*:
     - `npm test`
     - `npx tsc --noEmit`
     - `npm run build` (stop dev server first if Prisma engine DLL is locked)
     - Confirm no real secrets appear in git diff / committed `.env.example` (only placeholders).
   - *Dependencies*: Depends on Steps 3–6.

8. **Manual end-to-end verification**
   - *Details*:
     - Start app with local `.env` containing actual Cloudinary cloud name/key/secret/folder; run `npm run media:smoke` (creates test user/asset, uploads PNG to Cloudinary, prints Cloudinary URL, deletes asset from Cloudinary + DB).
     - Campaign creation modal: upload an image/video/MP3/PDF channel asset; verify `MediaAsset.url` in DB starts with `https://res.cloudinary.com/dv9a7vum/` and file opens at that URL.
     - Radio booking page: upload MP3; verify Cloudinary URL stored in `radio_bookings` media asset/campaign `creativeAssetUrl` and playback works in admin Bookings / campaign detail.
     - Booster portfolio: upload image/video; verify Cloudinary URL displays in portfolio grid.
     - Delete/cleanup path: trigger failed DB insert/upload error path (or smoke cleanup) and verify Cloudinary asset is destroyed.
     - Verify an existing legacy `MediaAsset` with `/uploads/...` URL still displays and legacy delete helper path behaves as before.
   - *Dependencies*: Depends on Step 7.

## Relevant Files & Symbols
- `src/server/storage/index.ts`: `StoredFile`, `saveUploadedFile`, `deleteUploadedFile` — replace local filesystem driver with Cloudinary driver; keep legacy local delete compatibility.
- `src/server/actions/media.ts`: `uploadMediaAssetAction` — already saves `stored.storageKey`/`stored.url` to `MediaAsset`; verify Cloudinary errors/size handling.
- `src/server/actions/radio-bookings.ts`: `uploadRadioBookingAudioAction` — already saves Cloudinary URL to `MediaAsset` and links booking media.
- `src/server/actions/campaigns.ts`: `mediaAssetIds` / `creativeAssetUrl` persistence uses `MediaAsset` rows.
- `src/server/actions/portfolio.ts`, `src/app/booster/profile/edit/PortfolioMediaManager.tsx`: portfolio upload via same action.
- `src/components/portal/CampaignCreateModal.tsx`: calls `uploadMediaAssetAction`; displays uploaded asset URL.
- `scripts/media-smoke.ts`: storage smoke test; update comments and run against Cloudinary.
- `.env.example`: add Cloudinary env placeholders.
- `next.config.mjs`: add `res.cloudinary.com` remote image pattern.
- `package.json` / `package-lock.json`: add `cloudinary`.
- `src/lib/__tests__/storage.test.ts` (new, optional): pure storage key helper tests.

## Verification Plan
1. **Automated Tests**:
   - `npm test`
   - `npx tsc --noEmit`
   - `npm run build`
2. **Manual Verification**:
   - `npm run media:smoke` succeeds with Cloudinary credentials and deletes test asset.
   - Campaign, radio booking MP3, and portfolio uploads all return `https://res.cloudinary.com/...` URLs stored in `MediaAsset.url` and related records; media displays/plays correctly.
   - Legacy local `/uploads/...` assets remain readable; failed upload cleanup destroys Cloudinary asset.
   - No secrets committed to repository.

## Context & Decisions Log
- **2026-12-26**: User requirement (verbatim): "i want every media upload to be saved into cloudinary and the media url should be stored in the database"
- **2026-12-26**: User provided Cloudinary credentials: cloud name `dv9a7vum`, API key `178438799816251`, API secret (provided in chat; not stored in repo/plan), key name `advers`.
- **2026-12-26**: Decision: use environment variables (`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, optional `CLOUDINARY_FOLDER` default `advers`) rather than hardcoding credentials; configure actual values in `.env`/droplet environment only. Recommend rotating the API secret because it was shared in chat.
- **2026-12-26**: Decision: implement Cloudinary inside the central `src/server/storage/index.ts` driver so existing callers automatically persist Cloudinary URLs in `MediaAsset.url`; no schema change or upload-action rewrite needed.
- **2026-12-26**: Decision: treat "Key Name: advers" as Cloudinary folder prefix via `CLOUDINARY_FOLDER` (default `advers`), yielding paths like `advers/<userId>/<uuid>-<filename>`.
- **2026-12-26**: Decision: keep legacy `uploads/...` local deletion support for existing local assets; migration/backfill of old media is out of scope.

## Key Decisions & Trade-offs
- **Central storage adapter over per-action changes**: all three upload entry points share `saveUploadedFile`, so one driver replacement covers campaign assets, radio MP3s, and portfolio uploads and guarantees DB URL persistence through existing `MediaAsset.url` writes.
- **Server-side signed upload**: uses Cloudinary API secret only on server; no unsigned preset exposure; keeps existing Next Server Action body-size limits and validation logic intact.
- **Storage key format**: encoding Cloudinary `resource_type/public_id` in `MediaAsset.storageKey` lets `deleteUploadedFile` destroy image/video/raw assets reliably without adding a new DB column; legacy `uploads/` keys remain local-delete compatible.
- **No credentials in repo**: env placeholders only; actual secret set in local/droplet `.env` (gitignored); rotate exposed secret as best practice.
- **No schema migration**: existing `MediaAsset.url` and `storageKey` columns are sufficient; existing assets remain untouched.
