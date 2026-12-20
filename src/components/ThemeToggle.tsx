"use client";

import React, { useEffect, useState, useTransition } from "react";
import { Sun, Moon, Monitor } from "lucide-react";
import { updateThemePreferenceAction } from "@/server/actions/account";

type ThemePreference = "light" | "dark" | "system";
type StoredPreference = "LIGHT" | "DARK" | "SYSTEM";

const STORAGE_KEY = "advers-theme";

function resolveTheme(preference: ThemePreference): "light" | "dark" {
  if (preference === "system") {
    if (typeof window === "undefined") return "light";
    return window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  }
  return preference;
}

function applyTheme(preference: ThemePreference) {
  const resolved = resolveTheme(preference);
  document.documentElement.setAttribute("data-theme", resolved);
  document.documentElement.style.colorScheme = resolved;
}

function readStoredPreference(): ThemePreference | null {
  if (typeof window === "undefined") return null;
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === "light" || stored === "dark" || stored === "system") {
      return stored;
    }
    const match = document.cookie.match(/(?:^|; )advers-theme=(light|dark|system)/);
    if (match) return match[1] as ThemePreference;
  } catch {
    // Storage can be unavailable in private modes.
  }
  return null;
}

export default function ThemeToggle({
  preference,
  persist = false,
  placement = "bottom",
}: {
  preference?: StoredPreference;
  persist?: boolean;
  placement?: "top" | "bottom";
}) {
  const [active, setActive] = useState<ThemePreference>("light");
  const [mounted, setMounted] = useState(false);
  const [, startTransition] = useTransition();

  useEffect(() => {
    const stored = readStoredPreference();
    const initial: ThemePreference =
      stored ??
      (preference ? (preference.toLowerCase() as ThemePreference) : "light");
    setActive(initial);
    applyTheme(initial);
    setMounted(true);
  }, [preference]);

  useEffect(() => {
    if (active !== "system") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => applyTheme("system");
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [active]);

  const choose = (next: ThemePreference) => {
    setActive(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
      document.cookie = `advers-theme=${next}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
    } catch {
      // Storage can be unavailable in private modes.
    }
    applyTheme(next);
    if (typeof document !== "undefined") {
      (document.activeElement as HTMLElement | null)?.blur();
    }

    if (persist) {
      startTransition(async () => {
        await updateThemePreferenceAction(
          next.toUpperCase() as StoredPreference
        );
      });
    }
  };

  const options: {
    value: ThemePreference;
    label: string;
    icon: React.ReactNode;
  }[] = [
    { value: "light", label: "Light", icon: <Sun className="w-4 h-4" /> },
    { value: "dark", label: "Dark", icon: <Moon className="w-4 h-4" /> },
    { value: "system", label: "System", icon: <Monitor className="w-4 h-4" /> },
  ];

  if (!mounted) {
    return (
      <div className="w-10 h-10 rounded-full flex items-center justify-center opacity-60">
        <Moon className="w-5 h-5 text-[var(--advers-orange)]" />
      </div>
    );
  }

  const ActiveIcon =
    active === "light" ? Sun : active === "dark" ? Moon : Monitor;

  return (
    <div
      className={`dropdown dropdown-end ${
        placement === "top" ? "dropdown-top" : ""
      }`}
    >
      <div
        tabIndex={0}
        role="button"
        className="btn btn-ghost btn-circle text-[var(--advers-orange)] hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--advers-orange)]"
        title="Theme preference"
        aria-label="Theme preference"
      >
        <ActiveIcon className="w-5 h-5" />
      </div>
      <ul
        tabIndex={0}
        className="dropdown-content menu z-50 mt-2 w-40 rounded-2xl border border-[var(--border-default)] bg-[var(--surface-raised)] p-1.5 shadow-lg"
      >
        {options.map((option) => (
          <li key={option.value}>
            <button
              type="button"
              onClick={() => choose(option.value)}
              className={`flex items-center gap-2.5 rounded-xl text-xs font-bold ${
                active === option.value
                  ? "bg-[var(--surface-active-nav)] text-[var(--advers-orange)]"
                  : "text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
              }`}
            >
              {option.icon}
              <span>{option.label}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
