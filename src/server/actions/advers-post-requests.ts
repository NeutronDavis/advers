"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { notifyAdmins } from "@/lib/notifications";

const RequestSchema = z.object({
  name: z.string().trim().min(2, "Enter your name."),
  email: z.string().trim().email("Enter a valid email address."),
  phone: z.string().trim().optional(),
  company: z.string().trim().optional(),
  product: z.string().trim().min(2, "Tell us what product or service you want to advertise."),
  message: z.string().trim().min(10, "Tell us a little more about your request."),
});

export type AdversPostRequestInput = z.input<typeof RequestSchema>;

export type AdversPostRequestResult =
  | { success: true; id: string }
  | { success: false; error: string };

export async function submitAdversPostRequestAction(
  input: AdversPostRequestInput
): Promise<AdversPostRequestResult> {
  const session = await getSession();
  if (!session) {
    return { success: false, error: "Please sign in to request advertising." };
  }

  const parsed = RequestSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Check the request details.",
    };
  }
  const data = parsed.data;

  try {
    const feedback = await prisma.feedback.create({
      data: {
        type: "ADVERS_POST_REQUEST",
        status: "NEW",
        name: data.name,
        email: data.email || session.email,
        phone: data.phone || null,
        company: data.company || null,
        message: `Product / service: ${data.product}\n\nRequest details:\n${data.message}`,
        packageInterest: "ADVERS Posts advertising request",
        source: "ADVERS_POSTS_REQUEST",
      },
    });

    await notifyAdmins({
      event: "ADVERS_POST_REQUEST",
      title: "New ADVERS Posts advertising request",
      body: `${data.name}${
        data.company ? ` (${data.company})` : ""
      } requested to advertise "${data.product}" inside the app.`,
      link: "/admin/inbox",
    });

    // Also create email-channel notification records for admins (simulated mail
    // alongside the Admin Inbox Feedback message).
    const admins = await prisma.user.findMany({
      where: { role: "ADMIN" },
      select: { id: true },
    });
    if (admins.length > 0) {
      await prisma.notification.createMany({
        data: admins.map((admin) => ({
          userId: admin.id,
          event: "ADVERS_POST_REQUEST_EMAIL",
          title: "ADVERS Posts advertising request",
          body: `${data.name} (${data.email}) requested to advertise "${data.product}".`,
          link: "/admin/inbox",
          channel: "EMAIL" as const,
          readAt: new Date(),
        })),
      });
    }

    revalidatePath("/admin/inbox");
    revalidatePath("/admin", "layout");
    return { success: true, id: feedback.id };
  } catch (error) {
    console.error(
      "ADVERS Post request failed:",
      error instanceof Error ? error.message : error
    );
    return {
      success: false,
      error: "Could not send your request. Please try again.",
    };
  }
}
