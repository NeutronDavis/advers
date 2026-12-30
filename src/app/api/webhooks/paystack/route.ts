import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { completeCampaignInvoicePayment } from "@/server/payments/campaign-payment";
import { verifyPaystackWebhookSignature } from "@/server/payments/paystack";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-paystack-signature");
  if (!verifyPaystackWebhookSignature(rawBody, signature)) {
    return NextResponse.json({ error: "Invalid signature." }, { status: 401 });
  }

  let payload: {
    event?: string;
    data?: { reference?: string; status?: string; amount?: number };
  };
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const event = payload.event;
  const reference = payload.data?.reference;
  if (event !== "charge.success" || !reference) {
    return NextResponse.json({ received: true, ignored: true });
  }

  try {
    const payment = await prisma.payment.findUnique({
      where: { reference },
      include: { invoice: true },
    });
    if (!payment) {
      return NextResponse.json({ received: true, ignored: true });
    }
    const expectedKobo = Number(
      payment.amountMinor ?? BigInt(payment.invoice.amount) * BigInt(100)
    );
    if (
      typeof payload.data?.amount === "number" &&
      payload.data.amount < expectedKobo
    ) {
      return NextResponse.json({ received: true, ignored: true });
    }
    const result = await completeCampaignInvoicePayment(reference);
    return NextResponse.json({ received: true, ...result });
  } catch (error) {
    console.error("Paystack webhook processing failed:", error);
    return NextResponse.json({ error: "Webhook processing failed." }, { status: 500 });
  }
}
