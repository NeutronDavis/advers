"use server";

import { createHash } from "crypto";
import { revalidatePath } from "next/cache";
import { CampaignStatus, ChannelType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { normalizeCampaignStatus } from "@/lib/campaign-status";
import { dispatchNotificationSafe, notifyAdmins } from "@/lib/notifications";
import { decimalToScaled, parseDateOnly } from "@/lib/radio-pricing";
import { MAX_MEDIA_BYTES, hasMp3Signature, isMp3Upload } from "@/lib/media";
import {
  createRadioBookingSchema,
  radioBookingRejectSchema,
  type CreateRadioBookingInput,
} from "@/lib/validations/radio";
import { priceRadioAd, RadioPricingError } from "@/server/radio/pricing";
import { enforceRateLimit } from "@/server/security/rate-limit";
import { deleteUploadedFile, saveUploadedFile } from "@/server/storage";

export type RadioBookingActionResult =
  | { success: true; campaignId?: string; invoiceId?: string }
  | { success: false; error: string };

export type RadioMediaUploadResult =
  | {
      success: true;
      asset: {
        id: string;
        url: string;
        name: string;
        mime: string;
        bytes: number;
      };
    }
  | { success: false; error: string };

export async function uploadRadioBookingAudioAction(
  formData: FormData
): Promise<RadioMediaUploadResult> {
  const session = await getSession();
  if (!session) {
    return { success: false, error: "Please sign in to upload media." };
  }
  if (!session.clientId) {
    return {
      success: false,
      error: "Complete your account setup before uploading radio media.",
    };
  }

  const limited = await enforceRateLimit(
    `radio-media-upload:${session.id}`,
    20,
    60_000
  );
  if (!limited.allowed) {
    return {
      success: false,
      error: `Too many uploads. Try again in ${Math.ceil(limited.retryAfterMs / 1000)}s.`,
    };
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return { success: false, error: "Choose an MP3 file to upload." };
  }
  if (file.size <= 0) {
    return { success: false, error: "The file is empty." };
  }
  const maxBytes = Number(process.env.MAX_MEDIA_BYTES ?? MAX_MEDIA_BYTES);
  if (file.size > maxBytes) {
    return {
      success: false,
      error: `File is too large. Maximum is ${Math.round(maxBytes / 1024 / 1024)} MB.`,
    };
  }
  if (!isMp3Upload(file.name, file.type)) {
    return {
      success: false,
      error: "Only MP3 audio files (.mp3, audio/mpeg) are accepted.",
    };
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  if (!hasMp3Signature(buffer)) {
    return {
      success: false,
      error: "The uploaded file is not a valid MP3 audio file.",
    };
  }

  const stored = await saveUploadedFile({
    buffer,
    originalName: file.name,
    userId: session.id,
  });

  try {
    const asset = await prisma.mediaAsset.create({
      data: {
        ownerId: session.id,
        kind: "AUDIO",
        storageKey: stored.storageKey,
        url: stored.url,
        mime: "audio/mpeg",
        bytes: file.size,
        metadataSource: "SERVER",
        checksum: createHash("sha256").update(buffer).digest("hex"),
        scanStatus: "PENDING",
        status: "VALIDATED",
      },
    });
    return {
      success: true,
      asset: {
        id: asset.id,
        url: asset.url,
        name: file.name,
        mime: asset.mime,
        bytes: asset.bytes,
      },
    };
  } catch (error) {
    await deleteUploadedFile(stored.storageKey);
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Could not save the radio media file.",
    };
  }
}

async function getStaffSession() {
  const session = await getSession();
  if (!session || (session.role !== "ADMIN" && session.role !== "STAFF")) {
    return null;
  }
  return session;
}

function revalidateBookingPaths(campaignId?: string) {
  revalidatePath("/admin/radio");
  revalidatePath("/admin/moderation");
  revalidatePath("/portal/campaigns");
  revalidatePath("/portal/dashboard");
  if (campaignId) revalidatePath(`/portal/campaigns/${campaignId}`);
}

export async function createRadioBookingAction(
  input: CreateRadioBookingInput
): Promise<RadioBookingActionResult> {
  const session = await getSession();
  if (!session) {
    return { success: false, error: "Please sign in to submit a radio booking." };
  }
  if (!session.clientId) {
    return {
      success: false,
      error: "Complete your account setup before submitting a radio booking.",
    };
  }

  const limited = await enforceRateLimit(
    `radio-booking:${session.id}`,
    20,
    60 * 60_000
  );
  if (!limited.allowed) {
    return {
      success: false,
      error: "Too many radio booking submissions. Try again later.",
    };
  }

  const parsed = createRadioBookingSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Invalid radio booking details.",
    };
  }
  const data = parsed.data;

  try {
    const result = await prisma.$transaction(async (tx) => {
      const mediaAsset = data.media_asset_id
        ? await tx.mediaAsset.findFirst({
            where: {
              id: data.media_asset_id,
              ownerId: session.id,
              kind: "AUDIO",
              mime: { in: ["audio/mpeg", "audio/mp3"] },
            },
          })
        : null;
      if (data.media_asset_id && !mediaAsset) {
        throw new RadioPricingError(
          "The uploaded MP3 could not be found. Please upload it again.",
          "MEDIA_UNAVAILABLE",
          400
        );
      }

      const priced = await priceRadioAd(tx, data);
      const { quote, context } = priced;
      const airDate = parseDateOnly(data.air_date);
      const totalMinor = BigInt(quote.grandTotalMinor);
      // Legacy whole-Naira columns use half-up rounded Naira; exact minor units
      // are preserved in budgetMinor and RadioBooking decimal snapshots.
      const budgetNaira = Number((totalMinor + BigInt(50)) / BigInt(100));

      const campaignName = `Radio Booking — ${context.station.name}${
        context.station.frequency ? ` ${context.station.frequency}` : ""
      } · ${context.category.name} (${context.option.label})`;

      const createdCampaign = await tx.campaign.create({
        data: {
          campaignNumber: `CAMP-RAD-${Date.now().toString().slice(-8)}-${Math.floor(
            Math.random() * 90 + 10
          )}`,
          name: campaignName,
          channel: ChannelType.FM_RADIO,
          status: CampaignStatus.UNDER_REVIEW,
          objective: "Radio advertisement booking",
          targetLocation: [context.station.name, context.station.frequency, context.station.city]
            .filter(Boolean)
            .join(" · "),
          budget: budgetNaira,
          currency: quote.currency,
          budgetMinor: totalMinor,
          duration: `${data.quantity} × ${context.option.label}${
            context.timeSlot ? ` · ${context.timeSlot.name}` : ""
          } · ${data.air_date}`,
          startDate: airDate,
          endDate: airDate,
          creativeAssetUrl: mediaAsset?.url ?? null,
          creativeAssetType: mediaAsset ? "MP3 Audio (audio/mpeg)" : null,
          productService: context.category.name,
          targetAudience: context.station.reachNote || null,
          notes:
            data.notes?.trim() ||
            `Radio booking submitted for ${context.station.name} on ${data.air_date}.`,
          channelConfigJson: JSON.stringify({
            type: "RADIO_BOOKING",
            station: context.station,
            category: context.category,
            option: context.option,
            timeSlot: context.timeSlot,
            dayType: context.dayType,
            airDate: data.air_date,
            quantity: data.quantity,
            isAlcoholic: data.is_alcoholic,
            surchargeCodes: data.surcharge_codes,
            mediaAssetId: mediaAsset?.id ?? null,
            quote,
          }),
          userId: session.id,
          clientId: session.clientId,
        },
      });

      const booking = await tx.radioBooking.create({
        data: {
          campaignId: createdCampaign.id,
          stationId: context.station.id,
          categoryId: context.category.id,
          optionId: context.option.id,
          timeSlotId: context.timeSlot?.id ?? null,
          airDate,
          quantity: data.quantity,
          isAlcoholic: data.is_alcoholic,
          status: "IN_REVIEW",
          unitPrice: quote.unitPrice,
          subtotal: quote.subtotal,
          surchargeTotal: quote.surchargeTotal,
          discountPercent: quote.discount.percent,
          discountAmount: quote.discount.amount,
          vatPercent: quote.vat.percent,
          vatAmount: quote.vat.amount,
          levyPercent: quote.levy.percent,
          levyAmount: quote.levy.amount,
          grandTotal: quote.grandTotal,
          currency: quote.currency,
          surchargesJson: JSON.stringify(quote.surcharges),
          rateSnapshotJson: JSON.stringify(quote.effectiveRate),
          slotWasAlcoholOverride: quote.resolvedSlot?.alcoholOverride ?? false,
          mediaAssetId: mediaAsset?.id ?? null,
        },
      });

      await tx.campaignStatusEvent.create({
        data: {
          campaignId: createdCampaign.id,
          toStatus: CampaignStatus.UNDER_REVIEW,
          actorId: session.id,
          note: "Radio booking submitted for review.",
        },
      });

      await tx.activityLog.create({
        data: {
          userId: session.id,
          clientId: session.clientId,
          action: "RADIO_BOOKING_SUBMITTED",
          description: `${session.name} submitted a radio booking for ${context.station.name}.`,
          metadata: JSON.stringify({
            campaignId: createdCampaign.id,
            bookingId: booking.id,
            stationId: context.station.id,
            optionId: context.option.id,
            airDate: data.air_date,
            timeSlotId: context.timeSlot?.id ?? null,
            mediaAssetId: mediaAsset?.id ?? null,
          }),
        },
      });

      return { campaignId: createdCampaign.id };
    }, { maxWait: 10000, timeout: 30000 });

    await notifyAdmins({
      event: "RADIO_BOOKING_SUBMITTED",
      title: "New radio booking submitted",
      body: `${session.name} submitted a radio booking for review.`,
      link: `/admin/moderation/${result.campaignId}`,
    });

    revalidateBookingPaths(result.campaignId);
    return { success: true, campaignId: result.campaignId };
  } catch (error) {
    if (error instanceof RadioPricingError) {
      return { success: false, error: error.message };
    }
    console.error("Radio booking creation failed:", error);
    return {
      success: false,
      error: "Could not submit the radio booking. Please try again.",
    };
  }
}

export async function approveRadioBookingAction(
  bookingId: string
): Promise<RadioBookingActionResult> {
  const session = await getStaffSession();
  if (!session) return { success: false, error: "Staff access required." };
  if (!bookingId?.trim()) return { success: false, error: "Invalid booking id." };

  const booking = await prisma.radioBooking.findUnique({
    where: { id: bookingId },
    include: {
      campaign: {
        include: { invoices: { orderBy: { createdAt: "desc" }, take: 5 } },
      },
      station: { select: { name: true } },
    },
  });
  if (!booking) return { success: false, error: "Radio booking not found." };
  const campaign = booking.campaign;
  if (campaign.archivedAt) {
    return { success: false, error: "Archived campaigns cannot be approved." };
  }

  if (booking.status === "PAID") {
    return { success: true, campaignId: campaign.id };
  }
  if (booking.status === "APPROVED") {
    const pendingInvoice = campaign.invoices.find((invoice) =>
      ["PENDING", "OVERDUE"].includes(invoice.status)
    );
    if (pendingInvoice) {
      return { success: true, campaignId: campaign.id, invoiceId: pendingInvoice.id };
    }
  }
  if (booking.status !== "IN_REVIEW") {
    return {
      success: false,
      error: "This booking cannot be approved from its current status.",
    };
  }
  if (!campaign.clientId) {
    return {
      success: false,
      error: "This radio booking is not linked to a client account.",
    };
  }

  const normalizedCampaignStatus = normalizeCampaignStatus(campaign.status);
  if (normalizedCampaignStatus !== "UNDER_REVIEW") {
    return {
      success: false,
      error: "Only bookings in review can be approved.",
    };
  }

  const existingOpenInvoice = campaign.invoices.find((invoice) =>
    ["PENDING", "OVERDUE"].includes(invoice.status)
  );
  if (existingOpenInvoice) {
    return {
      success: false,
      error: "This campaign already has an open invoice.",
    };
  }

  const grandTotalMinor = decimalToScaled(booking.grandTotal.toString(), 2);
  const amountNaira = Number((grandTotalMinor + BigInt(50)) / BigInt(100));
  const now = new Date();

  try {
    const invoice = await prisma.$transaction(async (tx) => {
      await tx.radioBooking.update({
        where: { id: booking.id },
        data: { status: "APPROVED", approvedAt: now },
      });

      await tx.campaign.update({
        where: { id: campaign.id },
        data: { status: CampaignStatus.AWAITING_PAYMENT },
      });

      const createdInvoice = await tx.invoice.create({
        data: {
          invoiceNumber: `RADIO-INV-${Date.now()}-${Math.floor(Math.random() * 900 + 100)}`,
          clientId: campaign.clientId!,
          campaignId: campaign.id,
          userId: campaign.userId,
          title: `Radio booking: ${booking.station.name} — ${campaign.name}`,
          amount: amountNaira,
          currency: booking.currency,
          amountMinor: grandTotalMinor,
          serviceType: "RADIO",
          status: "PENDING",
          dueDate: new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000),
        },
      });

      await tx.campaignStatusEvent.create({
        data: {
          campaignId: campaign.id,
          fromStatus: campaign.status,
          toStatus: CampaignStatus.AWAITING_PAYMENT,
          actorId: session.id,
          note: "Radio booking approved. Invoice issued for payment.",
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: session.id,
          action: "RADIO_BOOKING_APPROVED",
          targetType: "RadioBooking",
          targetId: booking.id,
          details: `Approved radio booking for ${booking.station.name}; invoice ${createdInvoice.invoiceNumber} issued for ${booking.currency} ${amountNaira.toLocaleString("en-NG")}.`,
        },
      });

      await tx.activityLog.create({
        data: {
          userId: campaign.userId,
          clientId: campaign.clientId,
          action: "RADIO_BOOKING_APPROVED",
          description: `${session.name} approved radio booking "${campaign.name}".`,
          metadata: JSON.stringify({
            campaignId: campaign.id,
            bookingId: booking.id,
            invoiceId: createdInvoice.id,
          }),
        },
      });

      return createdInvoice;
    }, { maxWait: 10000, timeout: 30000 });

    await dispatchNotificationSafe({
      userId: campaign.userId,
      event: "RADIO_BOOKING_APPROVED",
      title: "Radio booking approved",
      body: `Your radio booking for ${booking.station.name} has been approved. Pay invoice ${invoice.invoiceNumber} to confirm the scheduled campaign.`,
      link: `/portal/campaigns/${campaign.id}`,
    });

    revalidateBookingPaths(campaign.id);
    return {
      success: true,
      campaignId: campaign.id,
      invoiceId: invoice.id,
    };
  } catch (error) {
    console.error("Radio booking approval failed:", error);
    return {
      success: false,
      error: "Could not approve the radio booking. Please try again.",
    };
  }
}

export async function rejectRadioBookingAction(input: {
  bookingId: string;
  reason: string;
}): Promise<RadioBookingActionResult> {
  const session = await getStaffSession();
  if (!session) return { success: false, error: "Staff access required." };

  const parsed = radioBookingRejectSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Invalid rejection details.",
    };
  }
  const { bookingId, reason } = parsed.data;

  const booking = await prisma.radioBooking.findUnique({
    where: { id: bookingId },
    include: { campaign: true },
  });
  if (!booking) return { success: false, error: "Radio booking not found." };
  if (booking.status !== "IN_REVIEW") {
    return {
      success: false,
      error: "Only bookings in review can be rejected.",
    };
  }

  try {
    await prisma.$transaction(async (tx) => {
      await tx.radioBooking.update({
        where: { id: booking.id },
        data: { status: "REJECTED", rejectionReason: reason.trim() },
      });
      await tx.campaign.update({
        where: { id: booking.campaignId },
        data: { status: CampaignStatus.REJECTED },
      });
      await tx.campaignStatusEvent.create({
        data: {
          campaignId: booking.campaignId,
          fromStatus: booking.campaign.status,
          toStatus: CampaignStatus.REJECTED,
          actorId: session.id,
          note: `Radio booking rejected: ${reason.trim()}`,
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: session.id,
          action: "RADIO_BOOKING_REJECTED",
          targetType: "RadioBooking",
          targetId: booking.id,
          details: `Rejected radio booking: ${reason.trim()}`,
        },
      });
      await tx.activityLog.create({
        data: {
          userId: booking.campaign.userId,
          clientId: booking.campaign.clientId,
          action: "RADIO_BOOKING_REJECTED",
          description: `Radio booking "${booking.campaign.name}" was rejected.`,
          metadata: JSON.stringify({ campaignId: booking.campaignId, bookingId: booking.id }),
        },
      });
    }, { maxWait: 10000, timeout: 30000 });

    await dispatchNotificationSafe({
      userId: booking.campaign.userId,
      event: "RADIO_BOOKING_REJECTED",
      title: "Radio booking rejected",
      body: `Your radio booking was rejected: ${reason.trim()}`,
      link: `/portal/campaigns/${booking.campaignId}`,
    });

    revalidateBookingPaths(booking.campaignId);
    return { success: true, campaignId: booking.campaignId };
  } catch (error) {
    console.error("Radio booking rejection failed:", error);
    return {
      success: false,
      error: "Could not reject the radio booking. Please try again.",
    };
  }
}
