"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, MapPin } from "lucide-react";
import { formatDate, formatNaira } from "@/lib/format";
import { campaignStatusBadgeClass } from "@/lib/campaign-status";

export interface ModerationCampaign {
  id: string;
  campaignNumber: string;
  name: string;
  status: string;
  statusLabel: string;
  channel: string;
  clientName: string;
  businessProfileName: string | null;
  inventoryName: string | null;
  inventoryCity: string | null;
  location: string;
  budget: number;
  duration: string;
  objective: string;
  productService: string | null;
  targetAudience: string | null;
  creativeAssetUrl: string | null;
  creativeAssetType: string | null;
  notes: string | null;
  createdAt: string;
  startDate: string | null;
  endDate: string | null;
  quote: {
    id: string;
    quoteNumber: string;
    amount: number;
    status: string;
    sentAt: string;
  } | null;
  radioBooking: {
    id: string;
    stationName: string;
    stationFrequency: string | null;
    stationCity: string | null;
    categoryName: string;
    optionLabel: string;
    timeSlotName: string | null;
    airDate: string;
    airTime: string | null;
    quantity: number;
    isAlcoholic: boolean;
    status: string;
    rejectionReason: string | null;
    unitPrice: string;
    subtotal: string;
    surchargeTotal: string;
    discountPercent: string;
    discountAmount: string;
    vatPercent: string;
    vatAmount: string;
    levyPercent: string;
    levyAmount: string;
    grandTotal: string;
    currency: string;
    slotWasAlcoholOverride: boolean;
    invoiceStatus: string | null;
  } | null;
}

type TabKey = "ALL" | "PENDING" | "QUOTE" | "AWAITING";

export default function ModerationClient({
  campaigns,
}: {
  campaigns: ModerationCampaign[];
}) {
  const [activeTab, setActiveTab] = useState<TabKey>("ALL");

  const tabs: { key: TabKey; label: string; statuses: string[] }[] = useMemo(
    () => [
      { key: "ALL", label: "All Campaigns", statuses: [] },
      {
        key: "PENDING",
        label: "Pending review",
        statuses: [
          "SUBMITTED",
          "UNDER_REVIEW",
          "PENDING_REVIEW",
          "REVISION_REQUESTED",
        ],
      },
      {
        key: "QUOTE",
        label: "Quote required",
        statuses: ["QUOTE_REQUIRED"],
      },
      {
        key: "AWAITING",
        label: "Awaiting advertiser / payment",
        statuses: [
          "AWAITING_APPROVAL",
          "AWAITING_PAYMENT",
          "CONFIRMED",
          "IN_PROGRESS",
        ],
      },
    ],
    []
  );

  const counts = useMemo(() => {
    return Object.fromEntries(
      tabs.map((tab) => [
        tab.key,
        tab.key === "ALL"
          ? campaigns.length
          : campaigns.filter((campaign) =>
              tab.statuses.includes(campaign.status)
            ).length,
      ])
    ) as Record<TabKey, number>;
  }, [campaigns, tabs]);

  const filtered = useMemo(() => {
    if (activeTab === "ALL") return campaigns;
    const statuses =
      tabs.find((tab) => tab.key === activeTab)?.statuses ?? [];
    return campaigns.filter((campaign) => statuses.includes(campaign.status));
  }, [activeTab, campaigns, tabs]);

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-base-300">
        <div>
          <div className="text-[10px] font-black uppercase tracking-widest text-primary">
            Compliance &amp; Media Booking
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-base-content tracking-tight">
            Campaign Moderation Desk
          </h1>
          <p className="text-xs sm:text-sm text-base-content/70 mt-0.5">
            Review submitted campaigns, inspect creative media and manage the
            approval workflow.
          </p>
        </div>
        <div className="badge badge-primary badge-lg font-bold self-start sm:self-auto">
          {counts.PENDING} pending review
        </div>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`btn btn-xs sm:btn-sm rounded-xl text-xs font-bold transition-all ${
              activeTab === tab.key
                ? "btn-primary shadow-xs"
                : "btn-ghost border border-base-300"
            }`}
          >
            {tab.label}
            <span
              className={`badge badge-xs ${
                activeTab === tab.key
                  ? "bg-[var(--color-base-100)] text-[var(--color-primary)]"
                  : "badge-ghost"
              }`}
            >
              {counts[tab.key]}
            </span>
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="card bg-base-200 border border-base-300 rounded-3xl p-12 text-center text-xs text-base-content/60">
          No campaigns in this moderation stage.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((campaign) => (
            <Link
              key={campaign.id}
              href={`/admin/moderation/${campaign.id}`}
              className="card bg-base-200 border border-base-300 hover:border-primary/50 rounded-2xl p-4 shadow-xs hover:shadow-sm transition-all space-y-3 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="font-mono text-[11px] font-bold text-primary">
                  {campaign.campaignNumber}
                </span>
                <span
                  className={`badge badge-xs font-bold shrink-0 ${campaignStatusBadgeClass(
                    campaign.status
                  )}`}
                >
                  {campaign.statusLabel}
                </span>
              </div>

              <div>
                <h2 className="text-sm font-black text-base-content leading-snug group-hover:text-primary transition-colors line-clamp-2">
                  {campaign.name}
                </h2>
                <div className="text-[11px] text-base-content/60 mt-1">
                  Advertiser:{" "}
                  <span className="font-bold">{campaign.clientName}</span>
                </div>
                <div className="text-[10px] text-base-content/50 mt-0.5">
                  Submitted {formatDate(campaign.createdAt)}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] text-base-content/60">
                <span className="badge badge-xs badge-ghost font-bold">
                  {campaign.channel}
                </span>
                <span className="inline-flex items-center gap-1 min-w-0">
                  <MapPin className="w-3 h-3 shrink-0" />
                  <span className="truncate">{campaign.location}</span>
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-base-300 pt-2">
                <div>
                  <div className="font-mono text-sm font-black">
                    {formatNaira(campaign.budget)}
                  </div>
                  <div className="text-[9px] text-base-content/50">
                    {campaign.duration}
                  </div>
                </div>
                <span className="text-xs font-bold text-primary flex items-center gap-1">
                  View details
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
