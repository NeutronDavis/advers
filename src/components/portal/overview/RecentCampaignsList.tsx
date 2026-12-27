"use client";

import React from "react";
import Link from "next/link";
import { ChevronRight, Plus } from "lucide-react";
import {
  campaignStatusClass,
  campaignStatusLabel,
  type Campaign,
} from "@/lib/types/campaign";

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/** Stable date formatting for the date-only campaign createdAt value. */
function campaignDate(value: string): string {
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day || !MONTHS[month - 1]) return value;
  return `${MONTHS[month - 1]} ${day}, ${year}`;
}

export default function RecentCampaignsList({
  campaigns,
  onCreate,
}: {
  campaigns: Campaign[];
  onCreate?: () => void;
}) {
  if (campaigns.length === 0) {
    return (
      <div className="card bg-[var(--surface-card)] border border-[var(--border-default)] rounded-2xl p-6 text-center space-y-2.5">
        <div className="text-sm font-bold text-[var(--text-primary)]">
          No recent campaigns
        </div>
        <p className="text-[11px] text-[var(--text-secondary)]">
          Launch your first campaign across any advertising channel.
        </p>
        {onCreate && (
          <button
            type="button"
            onClick={onCreate}
            className="btn btn-sm rounded-xl border-none bg-[var(--advers-orange)] text-[var(--color-primary-content)] font-bold gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden />
            Create Campaign
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="divide-y divide-[var(--border-default)]">
      {campaigns.map((campaign) => (
        <Link
          key={campaign.id}
          href={`/portal/campaigns/${campaign.id}`}
          className="flex items-center gap-3 py-3 px-1 rounded-xl hover:bg-[var(--surface-hover)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--advers-orange)]"
        >
          <div
            aria-hidden
            className="w-10 h-10 rounded-xl bg-[var(--surface-hover)] flex items-center justify-center text-base shrink-0"
          >
            {campaign.icon}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-bold text-[var(--text-primary)] truncate">
                {campaign.name}
              </span>
              <span
                className={`badge badge-xs font-bold shrink-0 ${campaignStatusClass(
                  campaign.status
                )}`}
              >
                {campaign.statusLabel || campaignStatusLabel(campaign.status)}
              </span>
            </div>
            <div className="text-[10px] text-[var(--text-secondary)] truncate mt-0.5">
              {campaign.channel} · {campaign.location}
            </div>
          </div>

          <div className="text-right shrink-0">
            <div className="text-[11px] font-black text-[var(--text-primary)] font-mono">
              ₦{campaign.budget.toLocaleString("en-NG")}
            </div>
            <div className="text-[10px] text-[var(--text-muted)]">
              {campaignDate(campaign.createdAt)}
            </div>
          </div>

          <ChevronRight
            className="w-4 h-4 text-[var(--text-muted)] shrink-0"
            aria-hidden
          />
        </Link>
      ))}
    </div>
  );
}
