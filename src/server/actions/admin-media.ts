"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { deleteStoredFile } from "@/server/storage";

export type AdminMediaActionResult =
  | { success: true }
  | { success: false; error: string };

const CLEANUP_STATUSES = new Set(["REJECTED", "COMPLETED"]);

export async function deleteCampaignMediaAssetAction(
  assetId: string
): Promise<AdminMediaActionResult> {
  const session = await getSession();
  if (!session || (session.role !== "ADMIN" && session.role !== "STAFF")) {
    return { success: false, error: "Admin or staff access required." };
  }

  const id = typeof assetId === "string" ? assetId.trim() : "";
  if (!id) return { success: false, error: "Invalid media asset id." };

  const asset = await prisma.mediaAsset.findUnique({
    where: { id },
    include: {
      campaignLinks: {
        include: {
          campaign: {
            select: { id: true, name: true, campaignNumber: true, status: true },
          },
        },
      },
      radioBookings: {
        include: {
          campaign: {
            select: { id: true, name: true, campaignNumber: true, status: true },
          },
        },
      },
    },
  });
  if (!asset) return { success: false, error: "Media asset not found." };

  const eligibleCampaigns = [
    ...asset.campaignLinks
      .map((link) => link.campaign)
      .filter((campaign) => CLEANUP_STATUSES.has(campaign.status)),
    ...asset.radioBookings
      .map((booking) => booking.campaign)
      .filter((campaign) => CLEANUP_STATUSES.has(campaign.status)),
  ];

  if (eligibleCampaigns.length === 0) {
    return {
      success: false,
      error:
        "This media asset is not linked to a rejected or completed campaign and cannot be deleted here.",
    };
  }

  const deleted = await deleteStoredFile(asset.storageKey);
  if (!deleted.success) {
    return {
      success: false,
      error: `Could not delete the file from Cloudinary: ${deleted.error || "unknown error"}`,
    };
  }

  try {
    const campaignIds = Array.from(
      new Set(eligibleCampaigns.map((campaign) => campaign.id))
    );
    await prisma.$transaction(async (tx) => {
      await tx.campaign.updateMany({
        where: { creativeAssetUrl: asset.url },
        data: { creativeAssetUrl: null, creativeAssetType: null },
      });
      await tx.mediaAsset.delete({ where: { id: asset.id } });
      await tx.auditLog.create({
        data: {
          actorId: session.id,
          action: "CAMPAIGN_MEDIA_DELETED",
          targetType: "MediaAsset",
          targetId: asset.id,
          details: `Deleted Cloudinary media ${asset.url} (${asset.bytes} bytes) from campaign(s) ${eligibleCampaigns
            .map((campaign) => `${campaign.campaignNumber} (${campaign.status})`)
            .join(", ")}.`,
        },
      });
    });

    revalidatePath("/admin/inventory");
    revalidatePath("/admin/moderation");
    revalidatePath("/portal/campaigns");
    for (const campaignId of campaignIds) {
      revalidatePath(`/portal/campaigns/${campaignId}`);
      revalidatePath(`/admin/moderation/${campaignId}`);
    }

    return { success: true };
  } catch (error) {
    console.error("Campaign media DB cleanup failed after Cloudinary delete:", error);
    return {
      success: false,
      error:
        "The file was deleted from Cloudinary, but database cleanup failed. Refresh and check the asset record.",
    };
  }
}
