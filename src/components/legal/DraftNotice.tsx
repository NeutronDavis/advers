import React from "react";
import { FileWarning } from "lucide-react";
import { unresolvedLegalPlaceholders } from "@/content/legal";

/**
 * Visible until every placeholder has a value in `src/content/legal/company.ts`.
 * The banner disappears on its own once the profile is complete, so a draft can
 * never be mistaken for a published document.
 */
export default function DraftNotice() {
  const placeholders = unresolvedLegalPlaceholders();
  if (placeholders.length === 0) return null;

  return (
    <div className="alert alert-warning items-start rounded-2xl print:hidden">
      <FileWarning className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <div className="space-y-2 text-xs leading-6">
        <p className="font-black uppercase tracking-wider">
          Pre-publication draft — {placeholders.length} detail
          {placeholders.length === 1 ? "" : "s"} outstanding
        </p>
        <p>
          Company, contact and officer details are still placeholders. The
          document takes effect on its stated date and is ready for Nigerian
          legal review in its current wording.
        </p>
        <details className="group">
          <summary className="cursor-pointer font-bold underline decoration-dotted">
            Show outstanding items
          </summary>
          <ul className="mt-2 list-disc space-y-1 pl-4 font-mono text-[10px]">
            {placeholders.map((token) => (
              <li key={token}>{token}</li>
            ))}
          </ul>
        </details>
      </div>
    </div>
  );
}
