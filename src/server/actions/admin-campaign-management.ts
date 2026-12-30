"use server";

import { revalidatePath } from "next/cache";
import { CampaignStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import {
  canTransitionCampaign,
  normalizeCampaignStatus,
} from "@/lib/campaign-status";
import { dispatchNotificationSafe } from "@/lib/notifications";
import type { AdminCampaignResult } from "@/server/actions/admin-campaigns";

async function getStaffSession() {
  const session = await getSession();
  if (!session || (session.role !== "ADMIN" && session.role !== "STAFF")) {
    return null;
  }
  return session;
}

function revalidateCampaignPaths(campaignId: string) {
  revalidatePath("/admin/moderation");
  revalidatePath(`/admin/moderation/${campaignId}`);
  revalidatePath("/portal/campaigns");
  revalidatePath("/portal/campaigns/${campaignId}");
  revalidatePath("/portal/dashboard");
}

export async function approveCampaignAction(
  campaignId: string
): Promise<AdminCampaignResult> {
  const session = await getStaffSession();
  if (!session) return { success: false, error: "Staff access required." };

  const id = typeof campaignId === "string" ? campaignId.trim() : "";
  if (!id) return { success: false, error: "Invalid campaign id." };

  const campaign = await prisma.campaign.findUnique({
    where: { id },
    include: {
      quotes: { orderBy: { createdAt: "desc" }, take: 1 },
      invoices: {
        where: { status: { in: ["PENDING", "OVERDUE"] } },
        orderBy: { createdAt: "desc" },
        take: 1,
      },
      radioBooking: { select: { id: true } },
    },
  });
  if (!campaign) return { success: false, error: "Campaign not found." };
  if (campaign.archivedAt) {
    return { success: false, error: "Archived campaigns cannot be approved." };
  }
  if (campaign.radioBooking) {
    return {
      success: false,
      error: "Radio bookings are approved from the radio booking approval action.",
    };
  }
  if (!campaign.clientId) {
    return { success: false, error: "This campaign is not linked to a client account." };
  }

  const normalized = normalizeCampaignStatus(campaign.status);
  const allowedStatuses = [
    "SUBMITTED",
    "UNDER_REVIEW",
    "QUOTE_REQUIRED",
    "AWAITING_APPROVAL",
  ];
  if (!allowedStatuses.includes(normalized)) {
    return {
      success: false,
      error: "Only submitted or under-review campaigns can be approved.",
    };
  }
  if (!canTransitionCampaign(campaign.status, "AWAITING_PAYMENT")) {
    return {
      success: false,
      error: "This campaign cannot move to awaiting payment from its current status.",
    };
  }

  const latestQuote = campaign.quotes[0];
  const amount = latestQuote ? latestQuote.amount : campaign.budget;
  if (!Number.isFinite(amount) || amount <= 0) {
    return { success: false, error: "The campaign has no valid payable amount." };
  }

  const openInvoice = campaign.invoices[0];
  const now = new Date();

  await prisma.$transaction(async (tx) => {
    if (!openInvoice) {
      await tx.invoice.create({
        data: {
          invoiceNumber: `CAMP-INV-${Date.now()}`,
          clientId: campaign.clientId!,
          campaignId: campaign.id,
          userId: campaign.userId,
          title: `Campaign: ${campaign.name}`,
          amount,
          currency: campaign.currency,
          amountMinor: BigInt(amount) * BigInt(100),
          serviceType: "CAMPAIGN",
          status: "PENDING",
          dueDate: new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000),
        },
      });
    }

    await tx.campaign.update({
      where: { id: campaign.id },
      data: { status: CampaignStatus.AWAITING_PAYMENT },
    });

    await tx.campaignStatusEvent.create({
      data: {
        campaignId: campaign.id,
        fromStatus: campaign.status,
        toStatus: CampaignStatus.AWAITING_PAYMENT,
        actorId: session.id,
        note: "Campaign approved by admin. Awaiting advertiser payment.",
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: session.id,
        action: "CAMPAIGN_APPROVED",
        targetType: "Campaign",
        targetId: campaign.id,
        details: `Approved campaign "${campaign.name}" for payment of ₦${amount.toLocaleString("en-NG")}.`,
      },
    });

    await tx.activityLog.create({
      data: {
        userId: session.id,
        clientId: campaign.clientId,
        action: "CAMPAIGN_APPROVED",
        description: `${session.name} approved campaign "${campaign.name}".`,
        metadata: JSON.stringify({ campaignId: campaign.id }),
      },
    });
  });

  await dispatchNotificationSafe({
    userId: campaign.userId,
    event: "CAMPAIGN_APPROVED",
    title: "Campaign approved — payment required",
    body: `Your campaign "${campaign.name}" has been approved. Open the campaign to complete payment.`,
    link: `/portal/campaigns/${campaign.id}`,
  });

  revalidateCampaignPaths(campaign.id);
  return { success: true };
}

export async function suspendCampaignAction(
  campaignId: string,
  reason?: string
): Promise<AdminCampaignResult> {
  const session = await getStaffSession();
  if (!session) return { success: false, error: "Staff access required." };
  const id = typeof campaignId === "string" ? campaignId.trim() : "";
  if (!id) return { success: false, error: "Invalid campaign id." };

  const campaign = await prisma.campaign.findUnique({ where: { id } });
  if (!campaign) return { success: false, error: "Campaign not found." };
  if (campaign.archivedAt) {
    return { success: false, error: "Archived campaigns cannot be suspended." };
  }
  const normalized = normalizeCampaignStatus(campaign.status);
  if (!["CONFIRMED", "IN_PROGRESS"].includes(normalized)) {
    return {
      success: false,
      error: "Only active or confirmed campaigns can be suspended.",
    };
  }
  if (!canTransitionCampaign(campaign.status, "ON_HOLD")) {
    return { success: false, error: "This campaign cannot be suspended from its current status." };
  }

  const note = reason?.trim() || "Campaign suspended by admin.";

  await prisma.$transaction(async (tx) => {
    await tx.campaign.update({
      where: { id: campaign.id },
      data: { status: CampaignStatus.ON_HOLD },
    });
    await tx.campaignStatusEvent.create({
      data: {
        campaignId: campaign.id,
        fromStatus: campaign.status,
        toStatus: CampaignStatus.ON_HOLD,
        actorId: session.id,
        note,
      },
    });
    await tx.auditLog.create({
      data: {
        actorId: session.id,
        action: "CAMPAIGN_SUSPENDED",
        targetType: "Campaign",
        targetId: campaign.id,
        details: `Suspended campaign "${campaign.name}": ${note}`,
      },
    });
    await tx.activityLog.create({
      data: {
        userId: session.id,
        clientId: campaign.clientId,
        action: "CAMPAIGN_SUSPENDED",
        description: `${session.name} suspended campaign "${campaign.name}".`,
        metadata: JSON.stringify({ campaignId: campaign.id, reason: note }),
      },
    });
  });

  await dispatchNotificationSafe({
    userId: campaign.userId,
    event: "CAMPAIGN_SUSPENDED",
    title: "Campaign suspended",
    body: `Your campaign "${campaign.name}" has been temporarily suspended. Reason: ${note}`,
    link: `/portal/campaigns/${campaign.id}`,
  });

  revalidateCampaignPaths(campaign.id);
  return { success: true };
}

export async function resumeCampaignAction(
  campaignId: string
): Promise<AdminCampaignResult> {
  const session = await getStaffSession();
  if (!session) return { success: false, error: "Staff access required." };
  const id = typeof campaignId === "string" ? campaignId.trim() : "";
  if (!id) return { success: false, error: "Invalid campaign id." };

  const campaign = await prisma.campaign.findUnique({ where: { id } });
  if (!campaign) return { success: false, error: "Campaign not found." };
  if (normalizeCampaignStatus(campaign.status) !== "ON_HOLD") {
    return { success: false, error: "Only suspended campaigns can be resumed." };
  }
  if (!canTransitionCampaign(campaign.status, "IN_PROGRESS")) {
    return { success: false, error: "This campaign cannot be resumed." };
  }

  const now = new Date();
  const restoredStatus =
    campaign.startDate && campaign.startDate.getTime() > now.getTime()
      ? CampaignStatus.CONFIRMED
      : CampaignStatus.IN_PROGRESS;

  await prisma.$transaction(async (tx) => {
    await tx.campaign.update({
      where: { id: campaign.id },
      data: { status: restoredStatus },
    });
    await tx.campaignStatusEvent.create({
      data: {
        campaignId: campaign.id,
        fromStatus: campaign.status,
        toStatus: restoredStatus,
        actorId: session.id,
        note: "Campaign resumed by admin.",
      },
    });
    await tx.auditLog.create({
      data: {
        actorId: session.id,
        action: "CAMPAIGN_RESUMED",
        targetType: "Campaign",
        targetId: campaign.id,
        details: `Resumed campaign "${campaign.name}" as ${restoredStatus}.`,
      },
    });
    await tx.activityLog.create({
      data: {
        userId: session.id,
        clientId: campaign.clientId,
        action: "CAMPAIGN_RESUMED",
        description: `${session.name} resumed campaign "${campaign.name}".`,
        metadata: JSON.stringify({ campaignId: campaign.id }),
      },
    });
  });

  await dispatchNotificationSafe({
    userId: campaign.userId,
    event: "CAMPAIGN_RESUMED",
    title: "Campaign resumed",
    body: `Your campaign "${campaign.name}" has been resumed.`,
    link: `/portal/campaigns/${campaign.id}`,
  });

  revalidateCampaignPaths(campaign.id);
  return { success: true };
}

export async function archiveCampaignAction(
  campaignId: string,
  reason?: string
): Promise<AdminCampaignResult> {
  const session = await getStaffSession();
  if (!session) return { success: false, error: "Staff access required." };
  const id = typeof campaignId === "string" ? campaignId.trim() : "";
  if (!id) return { success: false, error: "Invalid campaign id." };

  const campaign = await prisma.campaign.findUnique({ where: { id } });
  if (!campaign) return { success: false, error: "Campaign not found." };
  if (campaign.archivedAt) {
    return { success: false, error: "This campaign is already archived." };
  }

  const note = reason?.trim() || "Campaign archived by admin.";

  await prisma.$transaction(async (tx) => {
    await tx.campaign.update({
      where: { id: campaign.id },
      data: { archivedAt: new Date() },
    });
    await tx.auditLog.create({
      data: {
        actorId: session.id,
        action: "CAMPAIGN_ARCHIVED",
        targetType: "Campaign",
        targetId: campaign.id,
        details: `Archived campaign "${campaign.name}": ${note}`,
      },
    });
    await tx.activityLog.create({
      data: {
        userId: session.id,
        clientId: campaign.clientId,
        action: "CAMPAIGN_ARCHIVED",
        description: `${session.name} archived campaign "${campaign.name}".`,
        metadata: JSON.stringify({ campaignId: campaign.id, reason: note }),
      },
    });
  });

  await dispatchNotificationSafe({
    userId: campaign.userId,
    event: "CAMPAIGN_ARCHIVED",
    title: "Campaign archived",
    body: `Your campaign "${campaign.name}" was archived.`,
    link: `/portal/campaigns/${campaign.id}`,
  });

  revalidateCampaignPaths(campaign.id);
  return { success: true };
}
