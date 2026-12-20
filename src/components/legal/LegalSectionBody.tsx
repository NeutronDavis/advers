import React from "react";
import { AlertTriangle, ArrowUpRight, Info } from "lucide-react";
import type { LegalBlock, LegalSection } from "@/content/legal/types";
import LegalText from "./LegalText";

export function LegalBlockView({ block }: { block: LegalBlock }) {
  switch (block.type) {
    case "paragraph":
      return (
        <p className="text-sm leading-7 text-base-content/80 sm:text-[15px] sm:leading-8">
          <LegalText text={block.text} />
        </p>
      );

    case "list":
      return (
        <ul className="list-disc space-y-2 pl-5 text-sm leading-7 text-base-content/80 sm:text-[15px] sm:leading-8">
          {block.items.map((item, index) => (
            <li key={index} className="pl-1">
              <LegalText text={item} />
            </li>
          ))}
        </ul>
      );

    case "definitions":
      return (
        <dl className="space-y-3.5">
          {block.items.map((item, index) => (
            <div
              key={index}
              className="rounded-2xl border border-base-300 bg-[var(--surface-hover)] p-3.5 sm:p-4"
            >
              <dt className="text-sm font-bold text-base-content">
                <LegalText text={item.term} />
              </dt>
              <dd className="mt-1 text-sm leading-7 text-base-content/80">
                <LegalText text={item.text} />
              </dd>
            </div>
          ))}
        </dl>
      );

    case "links":
      return (
        <ul className="not-prose grid gap-2.5 sm:grid-cols-3">
          {block.items.map((item) => (
            <li key={item.href}>
              <a
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex h-full items-start justify-between gap-2 rounded-2xl border border-base-300 bg-[var(--surface-hover)] p-3.5 transition-colors hover:border-primary/40 hover:bg-[var(--surface-hover)]"
              >
                <span className="min-w-0">
                  <span className="block text-xs font-black uppercase tracking-wider text-base-content">
                    {item.label}
                  </span>
                  <span className="mt-0.5 block truncate text-xs font-semibold text-base-content/70">
                    {item.value}
                  </span>
                </span>
                <ArrowUpRight
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  aria-hidden
                />
              </a>
            </li>
          ))}
        </ul>
      );

    case "table":
      return (
        <div className="overflow-x-auto rounded-2xl border border-base-300">
          <table className="table table-sm">
            <thead>
              <tr>
                {block.head.map((cell, index) => (
                  <th
                    key={index}
                    className="bg-[var(--surface-hover)] text-[11px] font-bold uppercase tracking-wider text-base-content/70"
                  >
                    <LegalText text={cell} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, rowIndex) => (
                <tr key={rowIndex} className="align-top">
                  {row.map((cell, cellIndex) => (
                    <td
                      key={cellIndex}
                      className="whitespace-normal text-sm leading-7 text-base-content/80"
                    >
                      <LegalText text={cell} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );

    case "callout": {
      const Icon = block.tone === "warning" ? AlertTriangle : Info;
      return (
        <div
          role="note"
          className={`alert ${
            block.tone === "warning" ? "alert-warning" : "alert-info"
          } items-start rounded-2xl text-sm`}
        >
          <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <div className="space-y-1.5">
            <p className="text-xs font-black uppercase tracking-wider">
              <LegalText text={block.title} />
            </p>
            {block.body ? (
              <p className="leading-6">
                <LegalText text={block.body} />
              </p>
            ) : null}
          </div>
        </div>
      );
    }
  }
}

export default function LegalSectionBody({ section }: { section: LegalSection }) {
  return (
    <section id={section.id} className="scroll-mt-28 space-y-4">
      <h2 className="text-base font-black uppercase tracking-wide text-base-content sm:text-lg">
        {section.number}. {section.title}
      </h2>
      <div className="space-y-4">
        {section.blocks.map((block, index) => (
          <LegalBlockView key={index} block={block} />
        ))}
      </div>
    </section>
  );
}
