/**
 * Single source of truth for the company details referenced by the legal
 * documents.
 *
 * The policy text keeps its original bracketed placeholders. Every placeholder
 * is resolved from this file at render time, so supplying the real details is a
 * one-file change instead of a hunt through 600 lines of prose.
 *
 * Set a field to `null` while it is still unknown. Unresolved fields are
 * highlighted on the page and reported by `npm run legal:check`, which is the
 * guard that stops a draft from being treated as published.
 */
export type CompanyProfile = {
  /** Exact name registered with the Corporate Affairs Commission. */
  legalName: string | null;
  /** Confirmed legal form, for example "private limited liability company". */
  legalForm: string | null;
  /** CAC registration number, for example "RC 1234567". */
  rcNumber: string | null;
  /** Registered office address as filed with the CAC. */
  registeredAddress: string | null;
  /** Postal address used for privacy and legal notices. */
  postalAddress: string | null;
  supportEmail: string | null;
  legalEmail: string | null;
  privacyEmail: string | null;
  securityEmail: string | null;
  complaintsEmail: string | null;
  fraudEmail: string | null;
  marketingEmail: string | null;
  supportPhone: string | null;
  businessPhone: string | null;
  /** Name or role plus email of the appointed Data Protection Officer. */
  dataProtectionOfficer: string | null;
  /** Person or team accountable for keeping these policies current. */
  policyOwner: string | null;
  /** Nigerian counsel and date of the final review. */
  legalReviewer: string | null;
};

export const COMPANY: CompanyProfile = {
  legalName: null,
  legalForm: null,
  rcNumber: null,
  registeredAddress: null,
  postalAddress: null,
  supportEmail: null,
  legalEmail: null,
  privacyEmail: null,
  securityEmail: null,
  complaintsEmail: null,
  fraudEmail: null,
  marketingEmail: null,
  supportPhone: null,
  businessPhone: null,
  dataProtectionOfficer: null,
  policyOwner: null,
  legalReviewer: null,
};

/**
 * Official Advers channels referenced by the legal documents and legal pages.
 *
 * Only accounts and numbers listed here are operated by Advers. Tracking
 * parameters from share links are stripped so the published documents carry
 * stable canonical URLs.
 */
export type OfficialChannel = {
  id: "x" | "whatsapp" | "youtube";
  label: string;
  handle: string;
  href: string;
  description: string;
};

export const OFFICIAL_CHANNELS: readonly OfficialChannel[] = [
  {
    id: "x",
    label: "X",
    handle: "@ADVERS_ad",
    href: "https://x.com/ADVERS_ad",
    description: "Announcements, campaign showcases and platform updates.",
  },
  {
    id: "whatsapp",
    label: "WhatsApp",
    handle: "+234 707 612 8264",
    href: "https://wa.me/2347076128264",
    description: "Message Advers.com.ng on WhatsApp for general enquiries.",
  },
  {
    id: "youtube",
    label: "YouTube",
    handle: "@advers_ad",
    href: "https://youtube.com/@advers_ad",
    description: "Campaign films, product walkthroughs and case studies.",
  },
] as const;

/** Channels formatted as a legal-document links block. */
export function officialChannelLinks() {
  return OFFICIAL_CHANNELS.map((channel) => ({
    label: channel.label,
    value: channel.handle,
    href: channel.href,
  }));
}

/**
 * Maps the placeholders used in the source documents to profile fields.
 * Several aliases intentionally point at the same field so the wording of the
 * original document is preserved without duplicating values.
 */
const TOKEN_FIELDS: Record<string, keyof CompanyProfile> = {
  "INSERT FULL LEGAL NAME EXACTLY AS REGISTERED WITH THE CORPORATE AFFAIRS COMMISSION":
    "legalName",
  "FULL CAC-REGISTERED LEGAL NAME": "legalName",
  "INSERT CONFIRMED LEGAL FORM": "legalForm",
  "INSERT REGISTERED ADDRESS": "registeredAddress",
  "REGISTERED ADDRESS": "registeredAddress",
  "REGISTERED BUSINESS ADDRESS": "registeredAddress",
  "REGISTERED POSTAL ADDRESS": "postalAddress",
  "SUPPORT EMAIL": "supportEmail",
  "LEGAL EMAIL": "legalEmail",
  "PRIVACY EMAIL": "privacyEmail",
  "SECURITY EMAIL": "securityEmail",
  "SECURITY/PRIVACY EMAIL": "securityEmail",
  "COMPLAINTS EMAIL": "complaintsEmail",
  "FRAUD REPORT EMAIL": "fraudEmail",
  "MARKETING PREFERENCES EMAIL": "marketingEmail",
  "SUPPORT PHONE": "supportPhone",
  "BUSINESS PHONE": "businessPhone",
  "OFFICIAL BUSINESS PHONE": "businessPhone",
  "PHONE": "businessPhone",
  "DPO NAME OR ROLE AND EMAIL": "dataProtectionOfficer",
  "DPO NAME/ROLE AND EMAIL, IF APPOINTED": "dataProtectionOfficer",
  "Advers management / designated policy owner": "policyOwner",
  "Nigerian legal adviser / firm and review date": "legalReviewer",
};

export type LegalTextSegment =
  | { kind: "text"; value: string }
  | { kind: "placeholder"; token: string; resolved: string | null };

const TOKEN_PATTERN = /\[[^[\]\n]{2,140}\]/g;

function fieldForToken(token: string): keyof CompanyProfile | undefined {
  const key = token.slice(1, -1).trim();
  return TOKEN_FIELDS[key];
}

/** Splits document text into literal text and placeholder segments. */
export function segmentLegalText(text: string): LegalTextSegment[] {
  const segments: LegalTextSegment[] = [];
  let cursor = 0;

  for (const match of text.matchAll(TOKEN_PATTERN)) {
    const index = match.index ?? 0;
    if (index > cursor) {
      segments.push({ kind: "text", value: text.slice(cursor, index) });
    }
    const token = match[0];
    const field = fieldForToken(token);
    segments.push({
      kind: "placeholder",
      token,
      resolved: field ? COMPANY[field] : null,
    });
    cursor = index + token.length;
  }

  if (cursor < text.length) {
    segments.push({ kind: "text", value: text.slice(cursor) });
  }

  return segments;
}

/** Returns the unique unresolved placeholder tokens found in `text`. */
export function unresolvedPlaceholders(text: string): string[] {
  const found = new Set<string>();
  for (const segment of segmentLegalText(text)) {
    if (segment.kind === "placeholder" && !segment.resolved) found.add(segment.token);
  }
  return [...found];
}

/** Renders `text` with resolved company details substituted in. */
export function resolveLegalText(text: string): string {
  return segmentLegalText(text)
    .map((segment) =>
      segment.kind === "text" ? segment.value : segment.resolved ?? segment.token
    )
    .join("");
}
