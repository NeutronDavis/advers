"use client";

import React from "react";
import { SunMoon } from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";

type Preference = "LIGHT" | "DARK" | "SYSTEM";

export default function ThemePreferenceCard({
  initial,
}: {
  initial: Preference;
}) {
  return (
    <section className="rounded-3xl border border-[var(--border-default)] bg-[var(--surface-card)] p-6 shadow-xs space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--surface-hover)] text-[var(--advers-orange)]">
            <SunMoon className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              Appearance
            </h2>
            <p className="text-[11px] text-[var(--text-secondary)]">
              Choose how ADVERS looks to you.
            </p>
          </div>
        </div>
        <ThemeToggle preference={initial} persist />
      </div>

      <p className="text-[11px] text-[var(--text-muted)]">
        Light mode is the default. Dark mode uses deep navy surfaces, and System
        follows your device appearance. Your choice is remembered on this device
        and saved to your account.
      </p>
    </section>
  );
}
