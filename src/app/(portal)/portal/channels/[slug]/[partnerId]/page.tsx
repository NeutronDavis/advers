import React from "react";
import { notFound, redirect } from "next/navigation";
import type { ChannelType } from "@prisma/client";
import { requireUser } from "@/lib/auth";
import { getChannelBySlug } from "@/lib/channels";
import { getChannelPartner } from "@/server/data/channels";
import { getRadioStationCatalogForClient } from "@/server/data/radio";
import PartnerDetailClient from "./PartnerDetailClient";
import RadioStationCategoriesClient from "./RadioStationCategoriesClient";

export const dynamic = "force-dynamic";

export default async function ChannelPartnerDetailPage({
  params,
}: {
  params: Promise<{ slug: string; partnerId: string }>;
}) {
  await requireUser();
  const { slug, partnerId } = await params;
  const channel = getChannelBySlug(slug);

  if (!channel) notFound();
  if (channel.partnerKind === "BOOSTER") redirect("/portal/adboosters");
  if (channel.partnerKind === "INFLUENCER") {
    redirect(`/portal/influencers/${partnerId}`);
  }

  if (channel.channelType === "FM_RADIO") {
    const stationId = Number(partnerId);
    if (!Number.isInteger(stationId) || stationId <= 0) notFound();
    const station = await getRadioStationCatalogForClient(stationId);
    if (!station) notFound();
    return (
      <RadioStationCategoriesClient channel={channel} station={station} />
    );
  }

  const partner = await getChannelPartner(
    partnerId,
    channel.channelType as ChannelType
  );

  if (!partner) notFound();

  return <PartnerDetailClient channel={channel} partner={partner} />;
}
