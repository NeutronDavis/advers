import React from "react";
import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getChannelBySlug } from "@/lib/channels";
import { getRadioStationCatalogForClient } from "@/server/data/radio";
import RadioStationBookingClient from "../RadioStationBookingClient";

export const dynamic = "force-dynamic";

export default async function RadioCategoryBookingPage({
  params,
}: {
  params: Promise<{ slug: string; partnerId: string; category: string }>;
}) {
  await requireUser();
  const { slug, partnerId, category } = await params;
  const channel = getChannelBySlug(slug);

  if (!channel) notFound();
  if (channel.partnerKind === "BOOSTER") redirect("/portal/adboosters");
  if (channel.channelType !== "FM_RADIO") notFound();

  const stationId = Number(partnerId);
  if (!Number.isInteger(stationId) || stationId <= 0) notFound();

  const station = await getRadioStationCatalogForClient(stationId);
  if (!station) notFound();

  const requestedCode = category.trim().toLowerCase();
  const selectedCategory = station.categories.find(
    (item) => item.code.toLowerCase() === requestedCode
  );
  if (!selectedCategory) notFound();

  return (
    <RadioStationBookingClient
      channel={channel}
      station={station}
      categoryCode={selectedCategory.code}
    />
  );
}
