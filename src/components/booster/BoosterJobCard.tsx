import React from "react";
import Link from "next/link";
import { Briefcase, Clock, MapPin } from "lucide-react";
import { formatDate, formatNaira } from "@/lib/format";
import type { BoosterJobCard as BoosterJobCardData } from "@/server/data/booster";

const TONES = {
  portal: {
    card: "bg-[var(--portal-surface)] border-[var(--portal-line)] text-[var(--portal-ink)]",
    muted: "text-[var(--portal-muted)]",
    body: "text-[var(--portal-body)]",
    badge:
      "bg-[var(--portal-soft)] border border-[var(--portal-line)] text-[var(--portal-muted)]",
    skill: "bg-[var(--portal-soft)] text-[var(--portal-body)]",
    footer: "border-[var(--portal-line-soft)]",
    hover: "hover:border-[var(--portal-gold)]",
  },
  base: {
    card: "bg-base-200 border-base-300 text-base-content",
    muted: "text-base-content/60",
    body: "text-base-content/70",
    badge: "badge-ghost",
    skill: "bg-[var(--surface-hover)] text-base-content/80",
    footer: "border-base-300",
    hover: "hover:border-primary/40",
  },
} as const;

export default function BoosterJobCard({
  job,
  href,
  tone = "base",
  extraBadges,
  actions,
  children,
  className = "",
}: {
  job: BoosterJobCardData;
  href: string;
  tone?: keyof typeof TONES;
  extraBadges?: React.ReactNode;
  actions?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
}) {
  const t = TONES[tone];

  return (
    <article
      className={`relative card ${t.card} border ${t.hover} rounded-3xl p-5 shadow-xs space-y-3 transition-all ${className}`}
    >
      <Link
        href={href}
        className="absolute inset-0 z-[1] rounded-3xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--advers-orange)]"
        aria-label={`View job: ${job.title}`}
      />

      <div className="pointer-events-none space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`badge badge-xs font-bold ${t.badge}`}>
                {job.categoryLabel}
              </span>
              <span
                className={`badge badge-xs font-bold ${job.statusBadgeClass}`}
              >
                {job.statusLabel}
              </span>
              {extraBadges}
            </div>
            <h2 className="mt-1.5 text-sm font-black leading-tight">
              {job.title}
            </h2>
            <div className={`mt-0.5 font-mono text-[10px] ${t.muted}`}>
              {job.jobNumber}
            </div>
          </div>
          <div className="shrink-0 text-right">
            <div className="font-mono text-sm font-black">
              {formatNaira(job.budget)}
            </div>
            <div className={`text-[9px] ${t.muted}`}>
              {job.paymentModelLabel}
            </div>
          </div>
        </div>

        <p className={`line-clamp-3 text-[11px] ${t.body}`}>
          {job.description}
        </p>

        <div
          className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] ${t.muted}`}
        >
          <span className="flex items-center gap-1">
            <MapPin className="h-3 w-3" />
            {job.isRemote ? "Remote" : job.location}
          </span>
          {job.deadline && (
            <span className="flex items-center gap-1">
              <Clock className="h-3 w-3" />
              Due {formatDate(job.deadline)}
            </span>
          )}
          {(job.businessProfileName || job.clientName) && (
            <span className="flex items-center gap-1">
              <Briefcase className="h-3 w-3" />
              {job.businessProfileName || job.clientName}
            </span>
          )}
          {job.teamName && (
            <span className="flex items-center gap-1">{job.teamName}</span>
          )}
          {job.campaignName && (
            <span className="flex items-center gap-1">
              Campaign: {job.campaignName}
            </span>
          )}
          {job.assignedBoosterName && (
            <span className="flex items-center gap-1">
              Booster: {job.assignedBoosterName}
            </span>
          )}
          <span>
            {job.proofRequirements.length} proof requirement
            {job.proofRequirements.length === 1 ? "" : "s"}
          </span>
          <span>
            {job.applicationsCount} application
            {job.applicationsCount === 1 ? "" : "s"}
          </span>
        </div>

        {job.requiredSkills.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {job.requiredSkills.slice(0, 5).map((skill) => (
              <span
                key={skill}
                className={`badge badge-xs border-none font-medium ${t.skill}`}
              >
                {skill}
              </span>
            ))}
          </div>
        )}
      </div>

      {children && (
        <div className="relative z-10 space-y-3">{children}</div>
      )}

      <div
        className={`pointer-events-none relative z-10 flex flex-wrap items-center justify-between gap-2 border-t pt-2 ${t.footer}`}
      >
        <span className={`text-[10px] ${t.muted}`}>
          Requested {formatDate(job.createdAt)}
        </span>
        <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-1.5">
          {actions}
        </div>
      </div>
    </article>
  );
}
