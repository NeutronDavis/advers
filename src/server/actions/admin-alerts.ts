"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";

export type MarkAlertsResult =
  | { success: true }
  | { success: false; error: string };

export async function markAdminAlertsReadAction(): Promise<MarkAlertsResult> {
  const session = await getSession();
  if (!session || (session.role !== "ADMIN" && session.role !== "STAFF")) {
    return { success: false, error: "Staff access required." };
  }
  try {
    await prisma.notification.updateMany({
      where: { userId: session.id, channel: "IN_APP", readAt: null },
      data: { readAt: new Date() },
    });
    revalidatePath("/admin/inbox");
    revalidatePath("/admin", "layout");
    return { success: true };
  } catch (error) {
    console.error(
      "Could not mark admin alerts as read:",
      error instanceof Error ? error.message : error
    );
    return { success: false, error: "Could not update alerts." };
  }
}
