import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { enforceRateLimit } from "@/server/security/rate-limit";
import { priceRadioAd, RadioPricingError } from "@/server/radio/pricing";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json(
      { success: false, error: "Please sign in to request a quote." },
      { status: 401 }
    );
  }

  const limited = await enforceRateLimit(`radio-quote:${session.id}`, 120, 60_000);
  if (!limited.allowed) {
    return NextResponse.json(
      { success: false, error: "Too many quote requests. Try again shortly." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, error: "Invalid JSON body." },
      { status: 400 }
    );
  }

  try {
    const priced = await priceRadioAd(
      prisma,
      body as Parameters<typeof priceRadioAd>[1]
    );
    return NextResponse.json({
      success: true,
      data: {
        ...priced.quote,
        station: priced.context.station,
        category: priced.context.category,
        option: priced.context.option,
      },
    });
  } catch (error) {
    if (error instanceof RadioPricingError) {
      return NextResponse.json(
        { success: false, error: error.message, code: error.code },
        { status: error.status }
      );
    }
    console.error("Radio quote failed:", error);
    return NextResponse.json(
      { success: false, error: "Could not calculate the radio advert quote." },
      { status: 500 }
    );
  }
}
