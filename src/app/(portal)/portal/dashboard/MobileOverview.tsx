"use client";

import React, { useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCampaign } from "@/context/CampaignContext";
import {
  ChevronRight,
  History,
  Megaphone,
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

export default function MobileOverview({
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

  const refresh = () => {
    startRefresh(() => {
      router.refresh();
    });
  };

  return (
    <div className="space-y-5 pb-24 lg:pb-0">
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-black uppercase tracking-widest text-[var(--advers-orange)]">
          Overview
        </span>
        <button
          type="button"
          onClick={refresh}
          disabled={isRefreshing}
          className="btn btn-ghost btn-xs rounded-lg text-[10px] font-bold text-[var(--text-secondary)] gap-1"
          aria-label="Refresh overview"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin" : ""}`}
            aria-hidden
          />
          Refresh
        </button>
      </div>

      <PromoCarousel posts={posts} />

      <section>
        <AccountSummaryCards walletSummary={walletSummary} />
      </section>

      <section>
        <SectionHeader
          title="AdBoosters"
          icon={<Sparkles className="w-3.5 h-3.5" />}
          viewAllHref="/portal/adboosters"
        />
        <AdBoostersPreview boosters={boosterPreviews} />
      </section>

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
