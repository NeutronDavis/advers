/**
 * Structural model for the published legal documents.
 *
 * The wording is stored as data rather than JSX so that:
 *  - the site, the in-app pages and any future client render identical text;
 *  - section anchors can be generated deterministically;
 *  - a version bump is a single data change plus a migration;
 *  - placeholder tokens can be detected and blocked before publication.
 */

export type LegalLink = {
  /** Platform or channel name, for example "X" or "YouTube". */
  label: string;
  /** Displayed handle, number or address. */
  value: string;
  /** Canonical destination opened in a new tab. */
  href: string;
};

export type LegalBlock =
  | { type: "paragraph"; text: string }
  | { type: "list"; items: string[] }
  | { type: "definitions"; items: { term: string; text: string }[] }
  | { type: "links"; items: LegalLink[] }
  | { type: "table"; head: string[]; rows: string[][] }
  | { type: "callout"; tone: "warning" | "info"; title: string; body?: string };

export type LegalSection = {
  /** Stable anchor id, for example `section-9`. */
  id: string;
  number: string;
  title: string;
  blocks: LegalBlock[];
};

export type LegalSchedule = LegalSection & {
  /**
   * Internal schedules are operational records kept in source for audit but
   * never rendered on the public page.
   */
  audience: "public" | "internal";
};

export type LegalDocument = {
  slug: "terms" | "privacy";
  title: string;
  subtitle: string;
  version: string;
  /** ISO date used for `<time datetime>` and comparisons. */
  effectiveDate: string;
  /** Human readable date used in the page header. */
  effectiveLabel: string;
  jurisdiction: string;
  website: string;
  tagline: string;
  summary: string;
  banner?: { tone: "warning" | "info"; title: string; body: string };
  intro?: { heading: string; blocks: LegalBlock[] };
  sections: LegalSection[];
  schedules: LegalSchedule[];
};

/** Documents that require recorded acceptance at signup. */
export type AcceptanceDocument = "terms" | "privacy";
