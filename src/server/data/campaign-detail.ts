import { prisma } from "@/lib/prisma";
import type { AuthSessionUser } from "@/lib/types/dto";
import { campaignStatusLabel } from "@/lib/campaign-status";
import { CHANNEL_LABELS } from "@/lib/types/campaign";
import { formatDateOnly, formatTimeHHMM } from "@/lib/radio-pricing";
import { prismaTimeToHHMM } from "@/server/radio/pricing";

export interface CampaignDetailRadioBooking {
  id: string;
  status: string;
  rejectionReason: string | null;
  stationName: string;
  stationFrequency: string | null;
  stationCity: string | null;
  categoryName: string;
  optionCode: string;
  optionLabel: string;
  timeSlotName: string | null;
  timeSlotStart: string | null;
  timeSlotEnd: string | null;
  airDate: string;
  airTime: string | null;
  quantity: number;
  isAlcoholic: boolean;
  slotWasAlcoholOverride: boolean;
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
  surcharges: Array<{ code: string; name: string; percent: string; amount: string }>;
  mediaAsset: {
    id: string;
    url: string;
    mime: string;
    bytes: number;
  } | null;
  approvedAt: string | null;
  paidAt: string | null;
}

export interface CampaignDetailQuote {
  id: string;
  quoteNumber: string;
  title: string;
  amount: number;
  mediaCost: number;
  adversFee: number;
  productionCost: number;
  logisticsCost: number;
  smsCost: number;
  taxAmount: number;
  status: string;
  bookingReference: string | null;
  notes: string | null;
  expiresAt: string;
  sentAt: string;
}

export interface CampaignDetailInvoice {
  id: string;
  invoiceNumber: string;
  title: string;
  amount: number;
  status: string;
  dueDate: string;
  paidAt: string | null;
  createdAt: string;
}

export interface CampaignDetailProof {
  id: string;
  proofCode: string;
  type: string;
  fileUrl: string;
  caption: string | null;
  broadcastTimestamp: string | null;
  verifiedBy: string;
  verifiedAt: string;
}

export interface CampaignDetailEvent {
  id: string;
  fromStatus: string | null;
  toStatus: string;
  note: string | null;
  actorName: string | null;
  createdAt: string;
}

export interface CampaignDetailData {
  id: string;
  campaignNumber: string;
  name: string;
  status: string;
  statusLabel: string;
  createdAt: string;
  channel: string;
  objective: string;
  targetLocation: string;
  budget: number;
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
  businessProfileName: string | null;
  inventoryName: string | null;
  inventoryCity: string | null;
  inventoryRate: number | null;
  radioBooking: CampaignDetailRadioBooking | null;
  quotes: CampaignDetailQuote[];
  invoices: CampaignDetailInvoice[];
  proofs: CampaignDetailProof[];
  events: CampaignDetailEvent[];
}

export async function getCampaignDetail(
  id: string,
  user: AuthSessionUser
): Promise<CampaignDetailData | null> {
  const campaign = await prisma.campaign.findFirst({
    where: user.clientId
      ? { id, OR: [{ userId: user.id }, { clientId: user.clientId }] }
      : { id, userId: user.id },
    include: {
      businessProfile: { select: { name: true } },
      inventory: { select: { name: true, city: true, ratePerUnit: true } },
      radioBooking: {
        include: {
          station: { select: { name: true, frequency: true, city: true } },
          category: { select: { name: true } },
          option: { select: { code: true, label: true } },
          timeSlot: { select: { name: true, startTime: true, endTime: true } },
          mediaAsset: { select: { id: true, url: true, mime: true, bytes: true } },
        },
      },
      quotes: { orderBy: { createdAt: "desc" } },
      invoices: { orderBy: { createdAt: "desc" } },
      proofs: { orderBy: { createdAt: "desc" } },
      statusEvents: {
        orderBy: { createdAt: "asc" },
        include: { actor: { select: { name: true } } },
      },
    },
  });

  if (!campaign) return null;

  return {
    id: campaign.id,
    campaignNumber: campaign.campaignNumber,
    name: campaign.name,
    status: campaign.status,
    statusLabel: campaignStatusLabel(campaign.status),
    createdAt: campaign.createdAt.toISOString(),
    channel: CHANNEL_LABELS[campaign.channel] || campaign.channel,
    objective: campaign.objective,
    targetLocation: campaign.targetLocation,
    budget: campaign.budget,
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
    businessProfileName: campaign.businessProfile?.name || null,
    inventoryName: campaign.inventory?.name || null,
    inventoryCity: campaign.inventory?.city || null,
    inventoryRate: campaign.inventory?.ratePerUnit || null,
    radioBooking: campaign.radioBooking
      ? {
          id: campaign.radioBooking.id,
          status: campaign.radioBooking.status,
          rejectionReason: campaign.radioBooking.rejectionReason,
          stationName: campaign.radioBooking.station.name,
          stationFrequency: campaign.radioBooking.station.frequency,
          stationCity: campaign.radioBooking.station.city,
          categoryName: campaign.radioBooking.category.name,
          optionCode: campaign.radioBooking.option.code,
          optionLabel: campaign.radioBooking.option.label,
          timeSlotName: campaign.radioBooking.timeSlot?.name ?? null,
          timeSlotStart: campaign.radioBooking.timeSlot
            ? formatTimeHHMM(prismaTimeToHHMM(campaign.radioBooking.timeSlot.startTime))
            : null,
          timeSlotEnd: campaign.radioBooking.timeSlot
            ? formatTimeHHMM(prismaTimeToHHMM(campaign.radioBooking.timeSlot.endTime))
            : null,
          airDate: formatDateOnly(campaign.radioBooking.airDate),
          airTime: campaign.radioBooking.airTime ?? null,
          quantity: campaign.radioBooking.quantity,
          isAlcoholic: campaign.radioBooking.isAlcoholic,
          slotWasAlcoholOverride: campaign.radioBooking.slotWasAlcoholOverride,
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
          surcharges: (() => {
            try {
              const parsed = JSON.parse(campaign.radioBooking.surchargesJson);
              return Array.isArray(parsed)
                ? parsed.filter(
                    (item): item is { code: string; name: string; percent: string; amount: string } =>
                      item && typeof item === "object" && typeof item.code === "string"
                  )
                : [];
            } catch {
              return [];
            }
          })(),
          mediaAsset: campaign.radioBooking.mediaAsset
            ? {
                id: campaign.radioBooking.mediaAsset.id,
                url: campaign.radioBooking.mediaAsset.url,
                mime: campaign.radioBooking.mediaAsset.mime,
                bytes: campaign.radioBooking.mediaAsset.bytes,
              }
            : null,
          approvedAt: campaign.radioBooking.approvedAt
            ? campaign.radioBooking.approvedAt.toISOString()
            : null,
          paidAt: campaign.radioBooking.paidAt
            ? campaign.radioBooking.paidAt.toISOString()
            : null,
        }
      : null,
    quotes: campaign.quotes.map((quote) => ({
      id: quote.id,
      quoteNumber: quote.quoteNumber,
      title: quote.title,
      amount: quote.amount,
      mediaCost: quote.mediaCost,
      adversFee: quote.adversFee,
      productionCost: quote.productionCost,
      logisticsCost: quote.logisticsCost,
      smsCost: quote.smsCost,
      taxAmount: quote.taxAmount,
      status: quote.status,
      bookingReference: quote.bookingReference,
      notes: quote.notes,
      expiresAt: quote.expiresAt.toISOString(),
      sentAt: quote.sentAt.toISOString(),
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
    proofs: campaign.proofs.map((proof) => ({
      id: proof.id,
      proofCode: proof.proofCode,
      type: proof.type,
      fileUrl: proof.fileUrl,
      caption: proof.caption,
      broadcastTimestamp: proof.broadcastTimestamp
        ? proof.broadcastTimestamp.toISOString()
        : null,
      verifiedBy: proof.verifiedBy,
      verifiedAt: proof.verifiedAt.toISOString(),
    })),
    events: campaign.statusEvents.map((event) => ({
      id: event.id,
      fromStatus: event.fromStatus,
      toStatus: event.toStatus,
      note: event.note,
      actorName: event.actor?.name || null,
      createdAt: event.createdAt.toISOString(),
    })),
  };
}
