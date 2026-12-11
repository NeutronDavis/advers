import { PRIVACY_VERSION, TERMS_VERSION } from "@/content/legal";

export type LegalAcceptanceState = {
  termsVersion?: string | null;
  privacyVersion?: string | null;
};

/**
 * True when the user has accepted the versions currently published.
 *
 * Legacy accounts created before privacy versioning have a null
 * `privacyVersion`; the accompanying migration backfills them so existing
 * users are not forced through a gate they were never shown.
 */
export function hasAcceptedCurrentLegalTerms(user: LegalAcceptanceState): boolean {
  return (
    user.termsVersion === TERMS_VERSION && user.privacyVersion === PRIVACY_VERSION
  );
}

/** Only same-origin absolute paths are honoured after acceptance. */
export function safeNextPath(value: unknown, fallback = "/portal/dashboard"): string {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return fallback;
  if (trimmed.length > 512) return fallback;
  return trimmed;
}

export function legalAcceptancePath(next: string): string {
  return `/legal/accept?next=${encodeURIComponent(safeNextPath(next))}`;
}
