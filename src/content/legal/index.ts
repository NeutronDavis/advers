import type { AcceptanceDocument, LegalDocument, LegalSection } from "./types";
import { privacyDocument } from "./privacy";
import { termsDocument } from "./terms";
import { COMPANY, unresolvedPlaceholders } from "./company";

export type { LegalDocument, LegalBlock, LegalSection } from "./types";
export { termsDocument } from "./terms";
export { privacyDocument } from "./privacy";
export {
  COMPANY,
  segmentLegalText,
  resolveLegalText,
  unresolvedPlaceholders,
} from "./company";

export const LEGAL_DOCUMENTS = [termsDocument, privacyDocument] as const;

export function getLegalDocument(slug: string): LegalDocument | undefined {
  return LEGAL_DOCUMENTS.find((doc) => doc.slug === slug);
}

export function getLegalDocumentByKind(kind: AcceptanceDocument): LegalDocument {
  return kind === "terms" ? termsDocument : privacyDocument;
}

/**
 * Versions recorded against a user's acceptance. Bump these only together with
 * an updated document and a migration that records the previous acceptance.
 */
export const TERMS_VERSION = termsDocument.version;
export const PRIVACY_VERSION = privacyDocument.version;

/** Earliest date on which the current documents take effect. */
export const LEGAL_EFFECTIVE_DATE = termsDocument.effectiveDate;

/** Sections that are actually published, excluding internal-only schedules. */
export function publicSections(doc: LegalDocument): LegalSection[] {
  return doc.schedules.filter((schedule) => schedule.audience === "public");
}

function sectionText(section: LegalSection): string {
  return section.blocks
    .map((block) => {
      switch (block.type) {
        case "paragraph":
          return block.text;
        case "list":
          return block.items.join(" ");
        case "definitions":
          return block.items.map((item) => `${item.term} ${item.text}`).join(" ");
        case "callout":
          return `${block.title} ${block.body ?? ""}`;
        case "table":
          return [...block.head, ...block.rows.flat()].join(" ");
      }
    })
    .join(" ");
}

/**
 * Public-facing text of a document, used by the pre-publication check and by
 * the completion banner. Internal schedules are excluded because they are
 * operational records, not published terms.
 */
export function publishedText(doc: LegalDocument): string {
  const parts = [
    doc.banner?.title ?? "",
    doc.banner?.body ?? "",
    doc.intro?.heading ?? "",
    ...(doc.intro?.blocks.map((block) => {
      switch (block.type) {
        case "paragraph":
          return block.text;
        case "list":
          return block.items.join(" ");
        case "definitions":
          return block.items.map((item) => `${item.term} ${item.text}`).join(" ");
        case "callout":
          return `${block.title} ${block.body ?? ""}`;
        case "table":
          return [...block.head, ...block.rows.flat()].join(" ");
      }
    }) ?? []),
    ...doc.sections.map(sectionText),
    ...doc.schedules
      .filter((schedule) => schedule.audience === "public")
      .map(sectionText),
  ];
  return parts.filter(Boolean).join("\n");
}

/** Unique unresolved placeholders across every published legal document. */
export function unresolvedLegalPlaceholders(): string[] {
  const tokens = new Set<string>();
  for (const doc of LEGAL_DOCUMENTS) {
    for (const token of unresolvedPlaceholders(publishedText(doc))) tokens.add(token);
  }
  return [...tokens];
}

/** True while the documents still need company details before publication. */
export function isLegalDraft(): boolean {
  return unresolvedLegalPlaceholders().length > 0;
}

/**
 * Contact channels shown on the legal pages. Only resolved values are
 * rendered, so an incomplete profile never produces a broken mailto link.
 */
export function legalContactChannels() {
  return [
    { label: "General support", value: COMPANY.supportEmail, kind: "email" as const },
    { label: "Legal notices", value: COMPANY.legalEmail, kind: "email" as const },
    { label: "Privacy requests", value: COMPANY.privacyEmail, kind: "email" as const },
    { label: "Fraud reports", value: COMPANY.fraudEmail, kind: "email" as const },
    { label: "Phone", value: COMPANY.businessPhone, kind: "phone" as const },
    {
      label: "Registered address",
      value: COMPANY.registeredAddress,
      kind: "address" as const,
    },
  ].filter((channel) => Boolean(channel.value));
}
