"use client";

import React from "react";
import DesktopDashboard from "./DesktopDashboard";
import MobileOverview from "./MobileOverview";
import type { AdversPostView } from "@/server/data/posts";
import type { BoosterPreviewItem } from "@/server/data/booster";
import type { WalletSummary } from "@/server/data/wallet";

export default function DashboardClient({
  posts,
  boosterPreviews,
  walletSummary,
}: {
  posts: AdversPostView[];
  boosterPreviews: BoosterPreviewItem[];
  walletSummary: WalletSummary;
}) {
  return (
    <>
      <div className="hidden lg:block">
        <DesktopDashboard posts={posts} />
      </div>
      <div className="lg:hidden">
        <MobileOverview
          posts={posts}
          boosterPreviews={boosterPreviews}
          walletSummary={walletSummary}
        />
      </div>
    </>
  );
}
