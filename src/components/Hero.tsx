"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, ChevronRight } from "lucide-react";

export default function Hero() {
  return (
    <section
      id="hero-section"
      className="relative w-full bg-[var(--surface-page)] border-b border-[var(--border-default)] flex items-center min-h-[calc(100svh-4rem)] sm:min-h-[calc(100svh-5rem)] py-12 sm:py-16"
    >
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 w-full">
        <div className="max-w-3xl space-y-6 sm:space-y-7">
          {/* <span className="inline-flex items-center rounded-full bg-[var(--surface-active-nav)] px-3 py-1 text-[10px] font-black uppercase tracking-widest text-[var(--advers-orange)]">
            Nigeria&apos;s multi-channel advertising platform
          </span> */}

          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-extrabold text-[var(--text-primary)] leading-[1.1] tracking-tight">
            Stop Being Invisible. <br className="hidden sm:block" />
            <span className="text-primary">Put Your Brand on Every Screen.</span>
          </h1>

          <p className="text-base sm:text-lg lg:text-xl text-[var(--text-secondary)] max-w-2xl leading-relaxed font-normal">
            Advers connects your brand to billboards, radio, TV, press, podcasts, creators and community promoters across Nigeria all from one advertising platform.
          </p>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 sm:gap-4 pt-1">
            <Link
              href="/visibility-journey"
              className="btn btn-primary text-base sm:text-lg rounded-xl font-bold flex items-center justify-center gap-2 px-7 py-3.5 h-auto"
            >
              Explore Advertising Channels
              <ArrowRight className="w-5 h-5" />
            </Link>

            <a
              href="#channels"
              className="btn rounded-xl font-bold bg-[var(--btn-secondary-bg)] text-[var(--btn-secondary-text)] border border-[var(--btn-secondary-border)] hover:bg-[var(--surface-hover)] text-base sm:text-lg flex items-center justify-center gap-1.5 px-6 py-3.5 h-auto transition-colors"
            >
              View Channels
              <ChevronRight className="w-5 h-5 opacity-60" />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
