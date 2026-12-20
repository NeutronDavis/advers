"use client";

import React from "react";
import Link from "next/link";
import {
  BarChart3,
  Headphones,
  Scale,
  Settings,
  Sparkles,
  Users,
  Wallet,
  X,
} from "lucide-react";

const ITEMS = [
  { label: "Wallet & payments", href: "/portal/wallet", icon: Wallet },
  { label: "Reports", href: "/portal/reports", icon: BarChart3 },
  { label: "AdBoosters", href: "/portal/adboosters", icon: Sparkles },
  { label: "Influencer Hub", href: "/portal/influencers", icon: Users },
  { label: "Account settings", href: "/portal/settings", icon: Settings },
  { label: "Help & support", href: "/portal/support", icon: Headphones },
  { label: "Terms & privacy", href: "/legal", icon: Scale },
];

export default function MobileMoreDrawer({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  return (
    <div
      className={`modal modal-bottom z-[60] ${open ? "modal-open" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-label="More navigation"
      aria-hidden={!open}
    >
      <div className="modal-box rounded-t-3xl bg-[var(--surface-card)] border border-[var(--border-default)] pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-extrabold text-[var(--text-primary)]">
            More
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="btn btn-ghost btn-circle btn-sm text-[var(--text-secondary)]"
            aria-label="Close menu"
          >
            <X className="w-4 h-4" aria-hidden />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
                className="flex items-center gap-2.5 rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)] p-3 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--surface-hover)] active:scale-[0.98] transition-all"
              >
                <span className="w-8 h-8 rounded-xl bg-[var(--surface-hover)] text-[var(--advers-orange)] flex items-center justify-center">
                  <Icon className="w-4 h-4" aria-hidden />
                </span>
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </div>
      <button
        type="button"
        className="modal-backdrop bg-[var(--advers-navy)]/40"
        onClick={onClose}
        aria-label="Close menu"
      >
        close
      </button>
    </div>
  );
}
