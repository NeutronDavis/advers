import React from "react";
import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasAcceptedCurrentLegalTerms, legalAcceptancePath } from "@/lib/legal";
import AdminShell from "./AdminShell";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireStaff();

  if (!hasAcceptedCurrentLegalTerms(user)) {
    redirect(legalAcceptancePath("/admin"));
  }
  const [newInquiryCount, unreadAlertCount] = await Promise.all([
    prisma.feedback.count({
      where: { status: "NEW" },
    }),
    prisma.notification.count({
      where: { userId: user.id, channel: "IN_APP", readAt: null },
    }),
  ]);
  const unreadInboxCount = newInquiryCount + unreadAlertCount;

  return (
    <AdminShell user={user} unreadInboxCount={unreadInboxCount}>
      {children}
    </AdminShell>
  );
}
