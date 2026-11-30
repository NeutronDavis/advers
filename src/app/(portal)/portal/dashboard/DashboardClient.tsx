"use client";

import React, { useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCampaign } from "@/context/CampaignContext";
import {
  ChevronRight,
  History,
  Megaphone,
  Plus,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import PromoCarousel from "@/components/portal/overview/PromoCarousel";
import AccountSummaryCards from "@/components/portal/overview/AccountSummaryCards";
import AdBoostersPreview from "@/components/portal/overview/AdBoostersPreview";
import CampaignChannelsGrid from "@/components/portal/overview/CampaignChannelsGrid";
import RecentCampaignsList from "@/components/portal/overview/RecentCampaignsList";
import type { AdversPostView } from "@/server/data/posts";
import type { BoosterPreviewItem } from "@/server/data/booster";
import type { WalletSummary } from "@/server/data/wallet";

function SectionHeader({
  title,
  icon,
  viewAllHref,
  viewAllLabel = "View All",
}: {
  title: string;
  icon: React.ReactNode;
  viewAllHref: string;
  viewAllLabel?: string;
}) {
  return (
    <div className="flex items-center justify-between mb-3">
      <h2 className="text-sm font-extrabold text-[var(--text-primary)] flex items-center gap-1.5">
        <span className="text-[var(--advers-orange)]" aria-hidden>
          {icon}
        </span>
        {title}
      </h2>
      <Link
        href={viewAllHref}
        className="text-[11px] font-bold text-[var(--advers-orange)] flex items-center gap-0.5 hover:underline"
      >
        {viewAllLabel}
        <ChevronRight className="w-3.5 h-3.5" aria-hidden />
      </Link>
    </div>
  );
}

function RefreshButton({
  onClick,
  pending,
}: {
  onClick: () => void;
  pending: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={pending}
      className="btn btn-ghost btn-xs rounded-lg text-[10px] font-bold text-[var(--text-secondary)] gap-1"
      aria-label="Refresh overview"
    >
      <RefreshCw
        className={`w-3.5 h-3.5 ${pending ? "animate-spin" : ""}`}
        aria-hidden
      />
      Refresh
    </button>
  );
}

export default function DashboardClient({
  posts,
  boosterPreviews,
  walletSummary,
}: {
  posts: AdversPostView[];
  boosterPreviews: BoosterPreviewItem[];
  walletSummary: WalletSummary;
}) {
  const router = useRouter();
  const { campaigns, openCreateModal } = useCampaign();
  const [isRefreshing, startRefresh] = useTransition();

  const recentCampaigns = campaigns.slice(0, 5);
  const totalCampaignsCount = campaigns.length;
  const activeCampaignsCount = campaigns.filter((c) => c.status === "ACTIVE").length;
  const inReviewCount = campaigns.filter((c) => c.status === "IN_REVIEW").length;
  const totalSpend = campaigns.reduce((acc, curr) => acc + curr.budget, 0);
  const currentMonth = new Date().toISOString().slice(0, 7);
  const campaignsThisMonth = campaigns.filter((c) =>
    c.createdAt.startsWith(currentMonth)
  ).length;

  const refresh = () => {
    startRefresh(() => {
      router.refresh();
    });
  };

  return (
    <div className="space-y-5 pb-24 md:pb-8">
      {/* Desktop-only header and KPI grid */}
      <div className="hidden md:block space-y-6">
        <section className="flex items-center justify-between gap-4">
          <div>
            <div className="text-[10px] font-black uppercase tracking-widest text-[var(--advers-orange)]">
              Overview
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--text-primary)] mt-1">
              Get seen by the right people.
            </h1>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5">
              Discover advertising opportunities and manage campaigns across channels.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <RefreshButton onClick={refresh} pending={isRefreshing} />
            <button
              type="button"
              onClick={() => openCreateModal()}
              className="btn bg-[var(--advers-navy)] hover:bg-black text-white border-none rounded-xl px-5 py-2.5 h-auto text-xs font-bold shadow-md flex items-center gap-2"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden />
              <span>Create campaign</span>
            </button>
          </div>
        </section>

        <section className="grid grid-cols-4 gap-4">
          <div className="card bg-[var(--surface-card)] border border-[var(--border-default)] rounded-2xl p-5 shadow-xs">
            <div className="flex items-center justify-between text-[var(--text-secondary)] text-[11px] font-bold">
              <span>Total campaigns</span>
              <div className="w-8 h-8 rounded-lg bg-[var(--surface-hover)] text-[var(--advers-orange)] flex items-center justify-center font-bold text-sm">
                ▣
              </div>
            </div>
            <div className="text-2xl sm:text-3xl font-black text-[var(--text-primary)] tracking-tight mt-2.5">
              {totalCampaignsCount}
            </div>
            <div className="text-[11px] text-[var(--status-success)] font-bold mt-1">
              ↗ {campaignsThisMonth} this month
            </div>
          </div>

          <div className="card bg-[var(--surface-card)] border border-[var(--border-default)] rounded-2xl p-5 shadow-xs">
            <div className="flex items-center justify-between text-[var(--text-secondary)] text-[11px] font-bold">
              <span>Active campaigns</span>
              <div className="w-8 h-8 rounded-lg bg-[var(--surface-hover)] text-[var(--status-success)] flex items-center justify-center font-bold text-sm">
                ◉
              </div>
            </div>
            <div className="text-2xl sm:text-3xl font-black text-[var(--text-primary)] tracking-tight mt-2.5">
              {activeCampaignsCount}
            </div>
            <div className="text-[11px] text-[var(--status-success)] font-bold mt-1">
              ● Running smoothly
            </div>
          </div>

          <div className="card bg-[var(--surface-card)] border border-[var(--border-default)] rounded-2xl p-5 shadow-xs">
            <div className="flex items-center justify-between text-[var(--text-secondary)] text-[11px] font-bold">
              <span>Campaign spend</span>
              <div className="w-8 h-8 rounded-lg bg-[var(--surface-hover)] text-[var(--accent-wallet)] flex items-center justify-center font-bold text-sm">
                ₦
              </div>
            </div>
            <div className="text-2xl sm:text-3xl font-black text-[var(--text-primary)] tracking-tight mt-2.5">
              ₦{(totalSpend / 1000).toLocaleString("en-NG")}k
            </div>
            <div className="text-[11px] text-[var(--text-secondary)] font-medium mt-1">
              Total deployed media budget
            </div>
          </div>

          <div className="card bg-[var(--surface-card)] border border-[var(--border-default)] rounded-2xl p-5 shadow-xs">
            <div className="flex items-center justify-between text-[var(--text-secondary)] text-[11px] font-bold">
              <span>Pending review</span>
              <div className="w-8 h-8 rounded-lg bg-[var(--surface-hover)] text-[var(--status-pending)] flex items-center justify-center font-bold text-sm">
                ◷
              </div>
            </div>
            <div className="text-2xl sm:text-3xl font-black text-[var(--text-primary)] tracking-tight mt-2.5">
              {inReviewCount}
            </div>
            <div className="text-[11px] text-[var(--status-pending)] font-bold mt-1">
              Awaiting media partner approval
            </div>
          </div>
        </section>
      </div>

      {/* Mobile overview bar */}
      <div className="flex items-center justify-between md:hidden">
        <span className="text-[10px] font-black uppercase tracking-widest text-[var(--advers-orange)]">
          Overview
        </span>
        <RefreshButton onClick={refresh} pending={isRefreshing} />
      </div>

      {/* B — Promotional carousel */}
      <PromoCarousel posts={posts} />

      {/* C — Account summary (mobile) */}
      <section className="md:hidden">
        <AccountSummaryCards walletSummary={walletSummary} />
      </section>

      {/* D — AdBoosters preview */}
      <section>
        <SectionHeader
          title="AdBoosters"
          icon={<Sparkles className="w-3.5 h-3.5" />}
          viewAllHref="/portal/adboosters"
        />
        <AdBoostersPreview boosters={boosterPreviews} />
      </section>

      {/* E — Campaign channels */}
      <section>
        <SectionHeader
          title="Campaign Channels"
          icon={<Megaphone className="w-3.5 h-3.5" />}
          viewAllHref="/portal/explore"
        />
        <CampaignChannelsGrid
          onChannelSelect={(channelLabel) => openCreateModal(channelLabel)}
        />
      </section>

      {/* F — Recent campaigns */}
      <section>
        <SectionHeader
          title="Recent Campaigns"
          icon={<History className="w-3.5 h-3.5" />}
          viewAllHref="/portal/campaigns"
          viewAllLabel="See all"
        />
        <RecentCampaignsList
          campaigns={recentCampaigns}
          onCreate={() => openCreateModal()}
        />
      </section>
    </div>
  );
}
