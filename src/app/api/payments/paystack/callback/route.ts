import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { completeCampaignInvoicePayment } from "@/server/payments/campaign-payment";
import {
  isPaystackConfigured,
  verifyPaystackTransaction,
} from "@/server/payments/paystack";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const reference =
    request.nextUrl.searchParams.get("reference") ||
    request.nextUrl.searchParams.get("trxref");
  const baseUrl = request.nextUrl.origin;

  if (!reference) {
    return NextResponse.redirect(new URL("/portal/campaigns?payment=failed", baseUrl));
  }

  const payment = await prisma.payment.findUnique({
    where: { reference },
    include: { invoice: { include: { campaign: true } } },
  });
  const campaignId = payment?.invoice.campaign?.id;

  if (!payment?.invoice.campaign) {
    return NextResponse.redirect(new URL("/portal/campaigns?payment=failed", baseUrl));
  }

  try {
    if (!isPaystackConfigured()) {
      return NextResponse.redirect(
        new URL(`/portal/campaigns/${campaignId}?payment=failed`, baseUrl)
      );
    }
    const verified = await verifyPaystackTransaction(reference);
    const expectedKobo = Number(
      payment.amountMinor ?? BigInt(payment.invoice.amount) * BigInt(100)
    );
    if (
      verified.status !== "success" ||
      verified.reference !== reference ||
      verified.amount < expectedKobo
    ) {
      return NextResponse.redirect(
        new URL(`/portal/campaigns/${campaignId}?payment=failed`, baseUrl)
      );
    }
    await completeCampaignInvoicePayment(reference);
    return NextResponse.redirect(
      new URL(`/portal/campaigns/${campaignId}?payment=success`, baseUrl)
    );
  } catch (error) {
    console.error("Paystack callback failed:", error);
    return NextResponse.redirect(
      new URL(`/portal/campaigns/${campaignId}?payment=failed`, baseUrl)
    );
  }
}
