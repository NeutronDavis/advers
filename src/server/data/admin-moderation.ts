import { prisma } from "@/lib/prisma";
import { campaignStatusLabel } from "@/lib/campaign-status";
import { CHANNEL_LABELS } from "@/lib/types/campaign";
import { formatDateOnly, formatTimeHHMM } from "@/lib/radio-pricing";
import { prismaTimeToHHMM } from "@/server/radio/pricing";

export interface AdminModerationMediaView {
  id: string;
  kind: string;
  mime: string;
  url: string;
  storageKey: string;
  bytes: number;
  width: number | null;
  height: number | null;
  durationSec: number | null;
  fieldKey: string | null;
  source: "CAMPAIGN" | "RADIO_BOOKING";
  createdAt: string;
}

export interface AdminCampaignModerationDetail {
  id: string;
  campaignNumber: string;
  name: string;
  status: string;
  statusLabel: string;
  channel: string;
  objective: string;
  targetLocation: string;
  budget: number;
  currency: string;
  duration: string;
  startDate: string | null;
  endDate: string | null;
  productService: string | null;
  targetAudience: string | null;
  contactName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  notes: string | null;
  creativeAssetUrl: string | null;
  creativeAssetType: string | null;
  archivedAt: string | null;
  createdAt: string;
  clientName: string;
  businessProfileName: string | null;
  inventoryName: string | null;
  inventoryCity: string | null;
  media: AdminModerationMediaView[];
  radioBooking: {
    id: string;
    status: string;
    rejectionReason: string | null;
    stationName: string;
    stationFrequency: string | null;
    stationCity: string | null;
    stationState: string | null;
    categoryName: string;
    optionLabel: string;
    timeSlotName: string | null;
    timeSlotWindow: string | null;
    airDate: string;
    airTime: string | null;
    quantity: number;
    isAlcoholic: boolean;
    unitPrice: string;
    subtotal: string;
    surchargeTotal: string;
    discountPercent: string;
    discountAmount: string;
    vatPercent: string;
    vatAmount: string;
    levyPercent: string;
    levyAmount: string;
    grandTotal: string;
    currency: string;
    slotWasAlcoholOverride: boolean;
  } | null;
  quotes: Array<{
    id: string;
    quoteNumber: string;
    title: string;
    amount: number;
    status: string;
    sentAt: string;
    expiresAt: string;
    notes: string | null;
  }>;
  invoices: Array<{
    id: string;
    invoiceNumber: string;
    title: string;
    amount: number;
    status: string;
    dueDate: string;
    paidAt: string | null;
    createdAt: string;
  }>;
  statusEvents: Array<{
    id: string;
    fromStatus: string | null;
    toStatus: string;
    note: string | null;
    actorName: string | null;
    createdAt: string;
  }>;
}

export async function getAdminCampaignModerationDetail(
  campaignId: string
): Promise<AdminCampaignModerationDetail | null> {
  const campaign = await prisma.campaign.findUnique({
    where: { id: campaignId },
    include: {
      client: { select: { name: true } },
      businessProfile: { select: { name: true } },
      inventory: { select: { name: true, city: true } },
      mediaAssets: {
        include: { asset: true },
        orderBy: { sortOrder: "asc" },
      },
      radioBooking: {
        include: {
          station: { select: { name: true, frequency: true, city: true, state: true } },
          category: { select: { name: true } },
          option: { select: { code: true, label: true } },
          timeSlot: { select: { name: true, startTime: true, endTime: true } },
          mediaAsset: true,
        },
      },
      quotes: { orderBy: { createdAt: "desc" } },
      invoices: { orderBy: { createdAt: "desc" } },
      statusEvents: {
        orderBy: { createdAt: "asc" },
        include: { actor: { select: { name: true } } },
      },
    },
  });
  if (!campaign) return null;

  const media: AdminModerationMediaView[] = campaign.mediaAssets.map((link) => ({
    id: link.asset.id,
    kind: link.asset.kind,
    mime: link.asset.mime,
    url: link.asset.url,
    storageKey: link.asset.storageKey,
    bytes: link.asset.bytes,
    width: link.asset.width,
    height: link.asset.height,
    durationSec: link.asset.durationSec,
    fieldKey: link.fieldKey,
    source: "CAMPAIGN",
    createdAt: link.asset.createdAt.toISOString(),
  }));

  const radioMedia = campaign.radioBooking?.mediaAsset;
  if (radioMedia && !media.some((item) => item.id === radioMedia.id)) {
    media.push({
      id: radioMedia.id,
      kind: radioMedia.kind,
      mime: radioMedia.mime,
      url: radioMedia.url,
      storageKey: radioMedia.storageKey,
      bytes: radioMedia.bytes,
      width: radioMedia.width,
      height: radioMedia.height,
      durationSec: radioMedia.durationSec,
      fieldKey: null,
      source: "RADIO_BOOKING",
      createdAt: radioMedia.createdAt.toISOString(),
    });
  }

  const booking = campaign.radioBooking;
  return {
    id: campaign.id,
    campaignNumber: campaign.campaignNumber,
    name: campaign.name,
    status: campaign.status,
    statusLabel: campaignStatusLabel(campaign.status),
    channel: CHANNEL_LABELS[campaign.channel] || campaign.channel,
    objective: campaign.objective,
    targetLocation: campaign.targetLocation,
    budget: campaign.budget,
    currency: campaign.currency,
    duration: campaign.duration,
    startDate: campaign.startDate ? campaign.startDate.toISOString() : null,
    endDate: campaign.endDate ? campaign.endDate.toISOString() : null,
    productService: campaign.productService,
    targetAudience: campaign.targetAudience,
    contactName: campaign.contactName,
    contactEmail: campaign.contactEmail,
    contactPhone: campaign.contactPhone,
    notes: campaign.notes,
    creativeAssetUrl: campaign.creativeAssetUrl,
    creativeAssetType: campaign.creativeAssetType,
    archivedAt: campaign.archivedAt ? campaign.archivedAt.toISOString() : null,
    createdAt: campaign.createdAt.toISOString(),
    clientName: campaign.client?.name || campaign.contactName || "Advertiser",
    businessProfileName: campaign.businessProfile?.name ?? null,
    inventoryName: campaign.inventory?.name ?? null,
    inventoryCity: campaign.inventory?.city ?? null,
    media,
    radioBooking: booking
      ? {
          id: booking.id,
          status: booking.status,
          rejectionReason: booking.rejectionReason,
          stationName: booking.station.name,
          stationFrequency: booking.station.frequency,
          stationCity: booking.station.city,
          stationState: booking.station.state ?? null,
          categoryName: booking.category.name,
          optionLabel: booking.option.label,
          timeSlotName: booking.timeSlot?.name ?? null,
          timeSlotWindow: booking.timeSlot
            ? `${formatTimeHHMM(prismaTimeToHHMM(booking.timeSlot.startTime))}–${formatTimeHHMM(
                prismaTimeToHHMM(booking.timeSlot.endTime)
              )}`
            : null,
          airDate: formatDateOnly(booking.airDate),
          airTime: booking.airTime ?? null,
          quantity: booking.quantity,
          isAlcoholic: booking.isAlcoholic,
          unitPrice: booking.unitPrice.toString(),
          subtotal: booking.subtotal.toString(),
          surchargeTotal: booking.surchargeTotal.toString(),
          discountPercent: booking.discountPercent.toString(),
          discountAmount: booking.discountAmount.toString(),
          vatPercent: booking.vatPercent.toString(),
          vatAmount: booking.vatAmount.toString(),
          levyPercent: booking.levyPercent.toString(),
          levyAmount: booking.levyAmount.toString(),
          grandTotal: booking.grandTotal.toString(),
          currency: booking.currency,
          slotWasAlcoholOverride: booking.slotWasAlcoholOverride,
        }
      : null,
    quotes: campaign.quotes.map((quote) => ({
      id: quote.id,
      quoteNumber: quote.quoteNumber,
      title: quote.title,
      amount: quote.amount,
      status: quote.status,
      sentAt: quote.sentAt.toISOString(),
      expiresAt: quote.expiresAt.toISOString(),
      notes: quote.notes,
    })),
    invoices: campaign.invoices.map((invoice) => ({
      id: invoice.id,
      invoiceNumber: invoice.invoiceNumber,
      title: invoice.title,
      amount: invoice.amount,
      status: invoice.status,
      dueDate: invoice.dueDate.toISOString(),
      paidAt: invoice.paidAt ? invoice.paidAt.toISOString() : null,
      createdAt: invoice.createdAt.toISOString(),
    })),
    statusEvents: campaign.statusEvents.map((event) => ({
      id: event.id,
      fromStatus: event.fromStatus,
      toStatus: event.toStatus,
      note: event.note,
      actorName: event.actor?.name ?? null,
      createdAt: event.createdAt.toISOString(),
    })),
  };
}
