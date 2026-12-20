"use client";

import React from "react";
import Link from "next/link";

export default function CtaBanner() {
  return (
    <section id="cta" className="max-w-[1200px] mx-auto px-4 sm:px-6 py-14 sm:py-24">
      <div className="card bg-[var(--surface-card)] border border-[var(--border-default)] rounded-3xl p-6 sm:p-12 lg:p-16 text-center">
        <div className="space-y-6 sm:space-y-7 max-w-3xl mx-auto">
          <h2 className="text-2xl sm:text-4xl lg:text-5xl font-extrabold leading-tight tracking-tight text-[var(--text-primary)]">
            Your competitors aren&apos;t better than you. <br className="hidden sm:block" />
            <span className="text-primary">They&apos;re just more visible.</span>
          </h2>

          <p className="text-base sm:text-lg text-[var(--text-secondary)] max-w-2xl mx-auto font-normal leading-relaxed">
            Stop losing customers to louder competitors. Plan billboard, broadcast, press, creator and community campaigns with one accountable advertising platform.
          </p>

          <div className="flex flex-col sm:flex-row gap-3.5 justify-center pt-2">
            <Link
              href="/visibility-journey"
              className="btn btn-primary rounded-xl font-bold text-base px-8 py-3.5 h-auto"
            >
              Explore Advertising Channels
            </Link>

            <Link
              href="/contact"
              className="btn rounded-xl font-bold bg-[var(--btn-secondary-bg)] text-[var(--btn-secondary-text)] border border-[var(--btn-secondary-border)] hover:bg-[var(--surface-hover)] text-base px-8 py-3.5 h-auto"
            >
              Talk to the Media Team
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
