/**
 * Pre-publication guard for the legal documents.
 *
 * Fails (in strict mode) while any bracketed placeholder in the published
 * wording has no value in `src/content/legal/company.ts`.
 *
 *   npm run legal:check          warn only, exit 0
 *   npm run legal:check -- --strict   exit 1 when placeholders remain
 */
import {
  LEGAL_DOCUMENTS,
  publishedText,
  unresolvedPlaceholders,
} from "../src/content/legal";

const strict = process.argv.includes("--strict");
let total = 0;

for (const doc of LEGAL_DOCUMENTS) {
  const tokens = unresolvedPlaceholders(publishedText(doc));
  total += tokens.length;

  if (tokens.length === 0) {
    console.log(`✔ ${doc.title} v${doc.version} — all placeholders resolved`);
    continue;
  }

  console.log(
    `✖ ${doc.title} v${doc.version} — ${tokens.length} unresolved placeholder(s)`
  );
  for (const token of tokens.sort()) console.log(`    ${token}`);
}

if (total === 0) {
  console.log("\nLegal documents are ready for publication review.");
  process.exit(0);
}

console.log(
  `\n${total} placeholder(s) outstanding across the published legal text.`
);
console.log(
  "Complete src/content/legal/company.ts before treating the documents as published."
);

process.exit(strict ? 1 : 0);
