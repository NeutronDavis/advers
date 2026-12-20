"use server";

import { revalidatePath } from "next/cache";
import { CampaignStatus, ChannelType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { normalizeCampaignStatus } from "@/lib/campaign-status";
import { dispatchNotificationSafe } from "@/lib/notifications";
import { decimalToScaled, parseDateOnly } from "@/lib/radio-pricing";
import {
  createRadioBookingSchema,
  radioBookingRejectSchema,
  type CreateRadioBookingInput,
} from "@/lib/validations/radio";
import { priceRadioAd, RadioPricingError } from "@/server/radio/pricing";
import { enforceRateLimit } from "@/server/security/rate-limit";

export type RadioBookingActionResult =
  | { success: true; campaignId?: string; invoiceId?: string }
  | { success: false; error: string };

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
          duration: `${data.quantity} × ${context.option.label} · ${data.air_date} ${data.air_time}`,
          startDate: airDate,
          endDate: airDate,
          productService: context.category.name,
          targetAudience: context.station.reachNote || null,
          notes:
            data.notes?.trim() ||
            `Radio booking submitted for ${context.station.name} on ${data.air_date} at ${data.air_time}.`,
          channelConfigJson: JSON.stringify({
            type: "RADIO_BOOKING",
            station: context.station,
            category: context.category,
            option: context.option,
            timeSlot: context.timeSlot,
            airDate: data.air_date,
            airTime: data.air_time,
            quantity: data.quantity,
            isAlcoholic: data.is_alcoholic,
            surchargeCodes: data.surcharge_codes,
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
          airTime: data.air_time,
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
            airTime: data.air_time,
          }),
        },
      });

      return { campaignId: createdCampaign.id };
    }, { maxWait: 10000, timeout: 30000 });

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
