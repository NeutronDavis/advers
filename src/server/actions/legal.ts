"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { PRIVACY_VERSION, TERMS_VERSION } from "@/content/legal";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { safeNextPath } from "@/lib/legal";

export type LegalAcceptState = { error?: string } | undefined;

async function requestContext() {
  const headerList = await headers();
  const forwarded = headerList.get("x-forwarded-for");
  return {
    ipAddress: forwarded?.split(",")[0]?.trim().slice(0, 100) ?? null,
    userAgent: headerList.get("user-agent")?.slice(0, 250) ?? null,
  };
}

/**
 * Records acceptance of the versions currently published.
 *
 * A user may accept slightly before the stated effective date. The accepted
 * version is stored on the audit row, so it is always clear which text was
 * presented when consent was given.
 */
export async function acceptLegalTermsAction(
  _prevState: LegalAcceptState,
  formData: FormData
): Promise<LegalAcceptState> {
  const session = await getSession();
  if (!session) {
    return { error: "Your session has expired. Please sign in again." };
  }

  if (formData.get("accept") !== "on") {
    return {
      error: "Please confirm that you accept the Terms of Service and Privacy Policy.",
    };
  }

  const next = safeNextPath(formData.get("next"), "/portal/dashboard");
  const now = new Date();
  const context = await requestContext();

  await prisma.$transaction([
    prisma.user.update({
      where: { id: session.id },
      data: {
        termsAcceptedAt: now,
        termsVersion: TERMS_VERSION,
        privacyAcceptedAt: now,
        privacyVersion: PRIVACY_VERSION,
      },
    }),
    prisma.legalAcceptance.createMany({
      data: [
        {
          userId: session.id,
          document: "TERMS",
          version: TERMS_VERSION,
          source: "RE_ACCEPTANCE",
          acceptedAt: now,
          ...context,
        },
        {
          userId: session.id,
          document: "PRIVACY",
          version: PRIVACY_VERSION,
          source: "RE_ACCEPTANCE",
          acceptedAt: now,
          ...context,
        },
      ],
    }),
    prisma.activityLog.create({
      data: {
        userId: session.id,
        clientId: session.clientId ?? null,
        action: "LEGAL_ACCEPTED",
        description: `${session.name} accepted Terms v${TERMS_VERSION} and Privacy v${PRIVACY_VERSION}.`,
      },
    }),
  ]);

  redirect(next);
}
