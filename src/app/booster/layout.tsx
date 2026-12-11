import React from "react";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import {
  getBoosterProfileForUser,
  getUnreadNotificationCount,
} from "@/server/data/booster";
import { getBoosterEngagementRequestCount } from "@/server/data/booster-engagement";
import { hasAcceptedCurrentLegalTerms, legalAcceptancePath } from "@/lib/legal";
import BoosterShell from "./BoosterShell";

export const dynamic = "force-dynamic";

export default async function BoosterLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireUser();

  if (!hasAcceptedCurrentLegalTerms(user)) {
    redirect(legalAcceptancePath("/booster"));
  }
  const [profile, unreadNotifications, unreadRequests] = await Promise.all([
    getBoosterProfileForUser(user.id),
    getUnreadNotificationCount(user.id),
    getBoosterEngagementRequestCount(user.id),
  ]);

  return (
    <BoosterShell
      user={user}
      hasProfile={Boolean(profile)}
      unreadNotifications={unreadNotifications}
      unreadRequests={unreadRequests}
    >
      {children}
    </BoosterShell>
  );
}
