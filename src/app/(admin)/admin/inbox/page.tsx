import React from "react";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/auth";
import InboxClient, { DatabaseFeedbackDTO } from "./InboxClient";

export const dynamic = "force-dynamic";

export default async function AdminInboxPage() {
  const session = await requireStaff();

  // Query actual Feedback & Inquiry database items directly via Prisma
  const [feedbackItems, notifications] = await Promise.all([
    prisma.feedback.findMany({
      orderBy: { createdAt: "desc" },
    }),
    prisma.notification.findMany({
      where: { userId: session.id, channel: "IN_APP" },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
  ]);
  const adminAlerts = notifications.map((notification) => ({
    id: notification.id,
    event: notification.event,
    title: notification.title,
    body: notification.body,
    link: notification.link,
    readAt: notification.readAt ? notification.readAt.toISOString() : null,
    createdAt: notification.createdAt.toISOString(),
  }));

  const initialInquiries: DatabaseFeedbackDTO[] = feedbackItems.map((item) => ({
    id: item.id,
    name: item.name,
    email: item.email,
    phone: item.phone,
    company: item.company,
    type: item.type,
    status: item.status,
    message: item.message,
    packageInterest: item.packageInterest,
    source: item.source,
    internalNote: item.internalNote,
    attachmentUrl: item.attachmentUrl,
    attachmentName: item.attachmentName,
    attachmentMime: item.attachmentMime,
    attachmentKind: item.attachmentKind,
    attachmentBytes: item.attachmentBytes,
    attachmentAssetId: item.attachmentAssetId,
    createdAt: item.createdAt.toISOString(),
  }));

  return (
    <InboxClient initialInquiries={initialInquiries} adminAlerts={adminAlerts} />
  );
}
