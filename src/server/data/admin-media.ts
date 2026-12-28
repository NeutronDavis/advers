import { prisma } from "@/lib/prisma";
import { campaignStatusLabel } from "@/lib/campaign-status";
import { CHANNEL_LABELS } from "@/lib/types/campaign";
import { parseCloudinaryStorageKey } from "@/server/storage/keys";

export interface AdminCampaignMediaItem {
  assetId: string;
  campaignId: string;
  campaignName: string;
  campaignNumber: string;
  campaignStatus: string;
  campaignStatusLabel: string;
  channel: string;
  clientName: string | null;
  businessProfileName: string | null;
  advertiserName: string;
  source: "CAMPAIGN" | "RADIO_BOOKING";
  fieldKey: string | null;
  kind: string;
  mime: string;
  url: string;
  storageKey: string;
  bytes: number;
  width: number | null;
  height: number | null;
  durationSec: number | null;
  createdAt: string;
}

export interface CampaignMediaCleanupData {
  items: AdminCampaignMediaItem[];
  totals: {
    assetCount: number;
    totalBytes: number;
    rejectedCount: number;
    completedCount: number;
  };
}

const CLEANUP_STATUSES = ["REJECTED", "COMPLETED"] as const;

export async function getCampaignMediaForCleanup(): Promise<CampaignMediaCleanupData> {
  const campaigns = await prisma.campaign.findMany({
    where: { status: { in: [...CLEANUP_STATUSES] } },
    include: {
      client: { select: { name: true } },
      user: { select: { name: true, email: true } },
      businessProfile: { select: { name: true } },
      mediaAssets: {
        include: { asset: true },
        orderBy: { sortOrder: "asc" },
      },
      radioBooking: {
        include: {
          mediaAsset: true,
          station: { select: { name: true, city: true, state: true } },
        },
      },
    },
    orderBy: { updatedAt: "desc" },
  });

  const seenAssetIds = new Set<string>();
  const items: AdminCampaignMediaItem[] = [];

  for (const campaign of campaigns) {
    const base = {
      campaignId: campaign.id,
      campaignName: campaign.name,
      campaignNumber: campaign.campaignNumber,
      campaignStatus: campaign.status,
      campaignStatusLabel: campaignStatusLabel(campaign.status),
      channel: CHANNEL_LABELS[campaign.channel] || campaign.channel,
      clientName: campaign.client?.name ?? null,
      businessProfileName: campaign.businessProfile?.name ?? null,
      advertiserName: campaign.user?.name || campaign.client?.name || "Advertiser",
    };

    const addAsset = (
      asset: {
        id: string;
        kind: string;
        mime: string;
        url: string;
        storageKey: string;
        bytes: number;
        width: number | null;
        height: number | null;
        durationSec: number | null;
        createdAt: Date;
      },
      source: AdminCampaignMediaItem["source"],
      fieldKey: string | null
    ) => {
      if (seenAssetIds.has(asset.id)) return;
      const isCloudinary =
        parseCloudinaryStorageKey(asset.storageKey) !== null ||
        asset.url.includes("res.cloudinary.com");
      if (!isCloudinary) return;
      seenAssetIds.add(asset.id);
      items.push({
        assetId: asset.id,
        ...base,
        source,
        fieldKey,
        kind: asset.kind,
        mime: asset.mime,
        url: asset.url,
        storageKey: asset.storageKey,
        bytes: asset.bytes,
        width: asset.width,
        height: asset.height,
        durationSec: asset.durationSec,
        createdAt: asset.createdAt.toISOString(),
      });
    };

    for (const link of campaign.mediaAssets) {
      addAsset(link.asset, "CAMPAIGN", link.fieldKey);
    }
    if (campaign.radioBooking?.mediaAsset) {
      addAsset(campaign.radioBooking.mediaAsset, "RADIO_BOOKING", null);
    }
  }

  items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return {
    items,
    totals: {
      assetCount: items.length,
      totalBytes: items.reduce((sum, item) => sum + item.bytes, 0),
      rejectedCount: campaigns.filter((campaign) => campaign.status === "REJECTED").length,
      completedCount: campaigns.filter((campaign) => campaign.status === "COMPLETED").length,
    },
  };
}
