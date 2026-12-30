import React from "react";
import { requireStaff } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { campaignStatusLabel } from "@/lib/campaign-status";
import { CHANNEL_LABELS } from "@/lib/types/campaign";
import { formatDateOnly } from "@/lib/radio-pricing";
import { formatTimeHHMM } from "@/lib/radio-pricing";
import ModerationClient, {
  type ModerationCampaign,
} from "./ModerationClient";

export const dynamic = "force-dynamic";

export default async function CampaignModerationPage() {
  await requireStaff();

  const campaigns = await prisma.campaign.findMany({
    where: { archivedAt: null },
    include: {
      client: { select: { name: true } },
      businessProfile: { select: { name: true } },
      inventory: { select: { name: true, city: true } },
      quotes: {
        orderBy: { createdAt: "desc" },
        take: 1,
      },
      radioBooking: {
        include: {
          station: { select: { name: true, frequency: true, city: true } },
          category: { select: { name: true, pricingMode: true } },
          option: { select: { code: true, label: true } },
          timeSlot: { select: { name: true, startTime: true, endTime: true } },
          campaign: { select: { invoices: { orderBy: { createdAt: "desc" }, take: 1 } } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  const data: ModerationCampaign[] = campaigns.map((campaign) => ({
    id: campaign.id,
    campaignNumber: campaign.campaignNumber,
    name: campaign.name,
    status: campaign.status,
    statusLabel: campaignStatusLabel(campaign.status),
    channel: CHANNEL_LABELS[campaign.channel] || campaign.channel,
    clientName: campaign.client?.name || campaign.contactName || "Advertiser",
    businessProfileName: campaign.businessProfile?.name || null,
    inventoryName: campaign.inventory?.name || null,
    inventoryCity: campaign.inventory?.city || null,
    location: campaign.targetLocation,
    budget: campaign.budget,
    duration: campaign.duration,
    objective: campaign.objective,
    productService: campaign.productService,
    targetAudience: campaign.targetAudience,
    creativeAssetUrl: campaign.creativeAssetUrl,
    creativeAssetType: campaign.creativeAssetType,
    notes: campaign.notes,
    createdAt: campaign.createdAt.toISOString(),
    startDate: campaign.startDate ? campaign.startDate.toISOString() : null,
    endDate: campaign.endDate ? campaign.endDate.toISOString() : null,
    quote: campaign.quotes[0]
      ? {
          id: campaign.quotes[0].id,
          quoteNumber: campaign.quotes[0].quoteNumber,
          amount: campaign.quotes[0].amount,
          status: campaign.quotes[0].status,
          sentAt: campaign.quotes[0].sentAt.toISOString(),
        }
      : null,
    radioBooking: campaign.radioBooking
      ? {
          id: campaign.radioBooking.id,
          stationName: campaign.radioBooking.station.name,
          stationFrequency: campaign.radioBooking.station.frequency,
          stationCity: campaign.radioBooking.station.city,
          categoryName: campaign.radioBooking.category.name,
          optionLabel: campaign.radioBooking.option.label,
          timeSlotName: campaign.radioBooking.timeSlot?.name ?? null,
          airDate: formatDateOnly(campaign.radioBooking.airDate),
          airTime: campaign.radioBooking.airTime,
          quantity: campaign.radioBooking.quantity,
          isAlcoholic: campaign.radioBooking.isAlcoholic,
          status: campaign.radioBooking.status,
          rejectionReason: campaign.radioBooking.rejectionReason,
          unitPrice: campaign.radioBooking.unitPrice.toString(),
          subtotal: campaign.radioBooking.subtotal.toString(),
          surchargeTotal: campaign.radioBooking.surchargeTotal.toString(),
          discountPercent: campaign.radioBooking.discountPercent.toString(),
          discountAmount: campaign.radioBooking.discountAmount.toString(),
          vatPercent: campaign.radioBooking.vatPercent.toString(),
          vatAmount: campaign.radioBooking.vatAmount.toString(),
          levyPercent: campaign.radioBooking.levyPercent.toString(),
          levyAmount: campaign.radioBooking.levyAmount.toString(),
          grandTotal: campaign.radioBooking.grandTotal.toString(),
          currency: campaign.radioBooking.currency,
          slotWasAlcoholOverride: campaign.radioBooking.slotWasAlcoholOverride,
          invoiceStatus:
            campaign.radioBooking.campaign.invoices[0]?.status ?? null,
        }
      : null,
  }));

  return <ModerationClient campaigns={data} />;
}
