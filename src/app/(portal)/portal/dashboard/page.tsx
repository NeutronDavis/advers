import React, { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { getPublishedAdversPosts } from "@/server/data/posts";
import { getBoosterPreviews } from "@/server/data/booster";
import { getWalletSummary } from "@/server/data/wallet";
import DashboardSkeleton from "./DashboardSkeleton";
import DashboardClient from "./DashboardClient";

export const dynamic = "force-dynamic";

async function DashboardData() {
  const user = await requireUser();
  const [posts, boosterPreviews, walletSummary] = await Promise.all([
    getPublishedAdversPosts("DASHBOARD", 6),
    getBoosterPreviews(6),
    getWalletSummary(user.id),
  ]);

  return (
    <DashboardClient
      posts={posts}
      boosterPreviews={boosterPreviews}
      walletSummary={walletSummary}
    />
  );
}

export default function ClientDashboardPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <DashboardData />
    </Suspense>
  );
}
