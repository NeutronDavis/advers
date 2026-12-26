"use client";

import React from "react";
import DesktopDashboard from "./DesktopDashboard";
import MobileOverview from "./MobileOverview";
import type { AdversPostView } from "@/server/data/posts";

export default function DashboardClient({
  posts,
}: {
  posts: AdversPostView[];
}) {
  return (
    <>
      <div className="hidden lg:block">
        <DesktopDashboard posts={posts} />
      </div>
      <div className="lg:hidden">
        <MobileOverview posts={posts} />
      </div>
    </>
  );
}
