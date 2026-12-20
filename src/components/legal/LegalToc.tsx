"use client";

import React, { useEffect, useState } from "react";
import { List } from "lucide-react";

export type TocItem = { id: string; label: string };

export default function LegalToc({ items }: { items: TocItem[] }) {
  const [activeId, setActiveId] = useState(items[0]?.id ?? "");

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;

    const elements = items
      .map((item) => document.getElementById(item.id))
      .filter((element): element is HTMLElement => Boolean(element));

    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActiveId(visible[0].target.id);
      },
      { rootMargin: "-96px 0px -65% 0px", threshold: [0, 1] }
    );

    for (const element of elements) observer.observe(element);
    return () => observer.disconnect();
  }, [items]);

  const linkClass = (id: string) =>
    `block rounded-lg px-2.5 py-1.5 text-[11px] leading-5 transition-colors ${
      activeId === id
        ? "bg-primary/10 font-bold text-primary"
        : "text-base-content/60 hover:bg-[var(--surface-hover)] hover:text-base-content"
    }`;

  return (
    <>
      {/* Mobile: collapsed disclosure keeps the text in view */}
      <details className="collapse collapse-arrow mb-6 rounded-2xl border border-base-300 bg-[var(--surface-hover)] lg:hidden">
        <summary className="collapse-title flex items-center gap-2 py-3 text-xs font-bold uppercase tracking-wider text-base-content/70">
          <List className="h-4 w-4" aria-hidden />
          On this page
        </summary>
        <div className="collapse-content">
          <nav aria-label="Table of contents" className="space-y-0.5 pt-1">
            {items.map((item) => (
              <a key={item.id} href={`#${item.id}`} className={linkClass(item.id)}>
                {item.label}
              </a>
            ))}
          </nav>
        </div>
      </details>

      {/* Desktop: sticky */}
      <nav
        aria-label="Table of contents"
        className="hidden max-h-[calc(100vh-8rem)] overflow-y-auto pr-2 lg:block"
      >
        <p className="mb-2 px-2.5 text-[10px] font-black uppercase tracking-widest text-base-content/40">
          On this page
        </p>
        <div className="space-y-0.5">
          {items.map((item) => (
            <a key={item.id} href={`#${item.id}`} className={linkClass(item.id)}>
              {item.label}
            </a>
          ))}
        </div>
      </nav>
    </>
  );
}
