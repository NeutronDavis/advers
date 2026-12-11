import React from "react";
import { segmentLegalText } from "@/content/legal/company";

/**
 * Renders legal copy, substituting known company details and highlighting any
 * placeholder that is still unresolved so a draft can never look final.
 */
export default function LegalText({ text }: { text: string }) {
  const segments = segmentLegalText(text);

  if (segments.length === 1 && segments[0].kind === "text") {
    return <>{segments[0].value}</>;
  }

  return (
    <>
      {segments.map((segment, index) => {
        if (segment.kind === "text") return <React.Fragment key={index}>{segment.value}</React.Fragment>;
        if (segment.resolved) return <React.Fragment key={index}>{segment.resolved}</React.Fragment>;
        return (
          <span
            key={index}
            title="To be completed before publication"
            className="badge badge-warning badge-sm h-auto py-0.5 align-baseline font-mono text-[10px] leading-4 whitespace-normal"
          >
            {segment.token}
          </span>
        );
      })}
    </>
  );
}
