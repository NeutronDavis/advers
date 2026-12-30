import { CampaignStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { dispatchNotificationSafe } from "@/lib/notifications";

export interface CompletePaymentResult {
  alreadyProcessed: boolean;
  invoiceId: string;
  campaignId: string;
}

/**
 * Marks a pending campaign invoice paid after Paystack verification/webhook.
 * Idempotent: repeated callbacks/webhooks for the same reference are safe.
 */
export async function completeCampaignInvoicePayment(
  reference: string
): Promise<CompletePaymentResult> {
  const payment = await prisma.payment.findUnique({
    where: { reference },
    include: {
      invoice: {
        include: { campaign: true },
      },
    },
  });
  if (!payment) {
    throw new Error(`Payment reference "${reference}" was not found.`);
  }
  const invoice = payment.invoice;
  const campaign = invoice.campaign;
  if (!campaign) {
    throw new Error("Payment is not linked to a campaign invoice.");
  }

  if (payment.status === "SUCCESS" && invoice.status === "PAID") {
    return {
      alreadyProcessed: true,
      invoiceId: invoice.id,
      campaignId: campaign.id,
    };
  }

  const now = new Date();
  await prisma.$transaction(async (tx) => {
    await tx.payment.update({
      where: { id: payment.id },
      data: { status: "SUCCESS" },
    });

    await tx.invoice.update({
      where: { id: invoice.id },
      data: { status: "PAID", paidAt: now },
    });

    const wasConfirmed =
      campaign.status === CampaignStatus.CONFIRMED ||
      campaign.status === CampaignStatus.IN_PROGRESS ||
      campaign.status === CampaignStatus.COMPLETED;

    if (!wasConfirmed) {
      await tx.campaign.update({
        where: { id: campaign.id },
        data: { status: CampaignStatus.CONFIRMED },
      });
      await tx.campaignStatusEvent.create({
        data: {
          campaignId: campaign.id,
          fromStatus: campaign.status,
          toStatus: CampaignStatus.CONFIRMED,
          actorId: null,
          note: "Payment received via Paystack. Campaign confirmed.",
        },
      });
    }

    await tx.radioBooking.updateMany({
      where: { campaignId: campaign.id },
      data: { status: "PAID", paidAt: now },
    });

    const ledgerReference = `LEDGER-CAMPAIGN-${invoice.id}`;
    const existingLedger = await tx.ledgerEntry.findUnique({
      where: { reference: ledgerReference },
      select: { id: true },
    });
    if (!existingLedger) {
      await tx.ledgerEntry.create({
        data: {
          type: "CAMPAIGN_PAYMENT",
          status: "HELD",
          payerId: campaign.userId,
          grossAmount: invoice.amount,
          feeAmount: 0,
          netAmount: invoice.amount,
          reference: ledgerReference,
          campaignId: campaign.id,
          metadataJson: JSON.stringify({
            invoiceId: invoice.id,
            paymentReference: reference,
            provider: "paystack",
          }),
        },
      });
    }

    await tx.activityLog.create({
      data: {
        userId: campaign.userId,
        clientId: campaign.clientId,
        action: "CAMPAIGN_PAYMENT_SUCCESS",
        description: `Paystack payment completed for invoice ${invoice.invoiceNumber} on "${campaign.name}".`,
        metadata: JSON.stringify({
          campaignId: campaign.id,
          invoiceId: invoice.id,
          reference,
        }),
      },
    });
  }, { maxWait: 10000, timeout: 30000 });

  await dispatchNotificationSafe({
    userId: campaign.userId,
    event: "CAMPAIGN_PAYMENT_RECEIVED",
    title: "Payment received — campaign confirmed",
    body: `Your payment for invoice ${invoice.invoiceNumber} on "${campaign.name}" was received. Your campaign is now confirmed.`,
    link: `/portal/campaigns/${campaign.id}`,
  });

  return {
    alreadyProcessed: false,
    invoiceId: invoice.id,
    campaignId: campaign.id,
  };
}
