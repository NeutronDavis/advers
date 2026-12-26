import React, { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { getPublishedAdversPosts } from "@/server/data/posts";
import DashboardSkeleton from "./DashboardSkeleton";
import DashboardClient from "./DashboardClient";

export const dynamic = "force-dynamic";

async function DashboardData() {
  await requireUser();
  const posts = await getPublishedAdversPosts("DASHBOARD", 6);

  return <DashboardClient posts={posts} />;
}

export default function ClientDashboardPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <DashboardData />
    </Suspense>
  );
}
