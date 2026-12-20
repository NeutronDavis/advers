"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";
import type { BoosterPreviewItem } from "@/server/data/booster";

function initials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

function availabilityClass(status: string): string {
  switch (status) {
    case "AVAILABLE":
      return "bg-[var(--status-success)]";
    case "BUSY":
      return "bg-[var(--status-pending)]";
    default:
      return "bg-[var(--status-disabled)]";
  }
}

function availabilityLabel(status: string): string {
  switch (status) {
    case "AVAILABLE":
      return "Available";
    case "BUSY":
      return "Busy";
    default:
      return "Unavailable";
  }
}

export default function AdBoostersPreview({
  boosters,
}: {
  boosters: BoosterPreviewItem[];
}) {
  if (boosters.length === 0) {
    return (
      <div className="card bg-[var(--surface-card)] border border-[var(--border-default)] rounded-2xl p-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[var(--surface-hover)] text-[var(--accent-adbooster)] flex items-center justify-center">
            <Sparkles className="w-4 h-4" aria-hidden />
          </div>
          <div>
            <div className="text-xs font-bold text-[var(--text-primary)]">
              No AdBoosters available yet
            </div>
            <p className="text-[10px] text-[var(--text-secondary)]">
              Discover promotional partners as they join the network.
            </p>
          </div>
        </div>
        <Link
          href="/portal/adboosters"
          className="btn btn-xs rounded-lg border-none bg-[var(--advers-orange)] text-[var(--color-primary-content)] font-bold gap-1 shrink-0"
        >
          Browse
          <ArrowRight className="w-3 h-3" aria-hidden />
        </Link>
      </div>
    );
  }

  return (
    <div className="flex gap-3 overflow-x-auto snap-x snap-mandatory pb-1 -mx-1 px-1">
      {boosters.map((booster) => (
        <Link
          key={booster.id}
          href={`/portal/adboosters/${encodeURIComponent(
            booster.handle ?? booster.id
          )}`}
          className="snap-start shrink-0 w-16 flex flex-col items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--advers-orange)] rounded-xl"
          aria-label={`${booster.displayName} — ${availabilityLabel(
            booster.availabilityStatus
          )}`}
        >
          <div className="relative">
            {booster.logoUrl ? (
              <img
                src={booster.logoUrl}
                alt={booster.displayName}
                className="w-14 h-14 rounded-full object-cover ring-2 ring-[var(--border-default)]"
              />
            ) : (
              <div
                aria-hidden
                className="w-14 h-14 rounded-full bg-[var(--surface-hover)] text-[var(--accent-adbooster)] ring-2 ring-[var(--border-default)] flex items-center justify-center text-sm font-black"
              >
                {initials(booster.displayName)}
              </div>
            )}
            <span
              title={availabilityLabel(booster.availabilityStatus)}
              className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-[var(--surface-card)] ${availabilityClass(
                booster.availabilityStatus
              )}`}
            />
          </div>
          <span className="text-[10px] font-bold text-center text-[var(--text-primary)] truncate max-w-[56px]">
            {booster.displayName}
          </span>
        </Link>
      ))}
    </div>
  );
}
