import React from "react";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getCampaignsForUser } from "@/server/data/campaigns";
import { getUnreadNotificationCount } from "@/server/data/booster";
import { getChannelSpecs } from "@/server/data/channel-specs";
import { prisma } from "@/lib/prisma";
import { CampaignProvider } from "@/context/CampaignContext";
import { hasAcceptedCurrentLegalTerms, legalAcceptancePath } from "@/lib/legal";
import PortalShell from "./PortalShell";

export const dynamic = "force-dynamic";

export default async function PortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireUser();

  // Gate the workspace on acceptance of the currently published documents.
  if (!hasAcceptedCurrentLegalTerms(user)) {
    redirect(legalAcceptancePath("/portal/dashboard"));
  }
  const [campaigns, businessProfiles, unreadNotifications, channelSpecs] =
    await Promise.all([
      getCampaignsForUser(user),
      user.clientId
        ? prisma.businessProfile.findMany({
            where: { clientId: user.clientId },
            orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }],
            select: { id: true, name: true, isPrimary: true },
          })
        : Promise.resolve([]),
      getUnreadNotificationCount(user.id),
      getChannelSpecs(),
    ]);

  return (
    <CampaignProvider
      initialCampaigns={campaigns}
      businessProfiles={businessProfiles}
      channelSpecs={channelSpecs}
    >
      <PortalShell user={user} unreadNotifications={unreadNotifications}>
        {children}
      </PortalShell>
    </CampaignProvider>
  );
}
