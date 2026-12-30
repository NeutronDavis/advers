import React from "react";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getCampaignDetail } from "@/server/data/campaign-detail";
import CampaignDetailClient from "./CampaignDetailClient";

export const dynamic = "force-dynamic";

export default async function CampaignDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ payment?: string }>;
}) {
  const session = await requireUser();
  const { id } = await params;
  const { payment } = await searchParams;
  const campaign = await getCampaignDetail(id, session);

  if (!campaign) notFound();

  return (
    <CampaignDetailClient
      campaign={campaign}
      initialPaymentStatus={payment === "success" || payment === "failed" ? payment : null}
    />
  );
}
