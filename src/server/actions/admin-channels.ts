"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import {
  channelInventorySchema,
  channelRateSchema,
  channelSlotSchema,
  channelSpecSchema,
  isBillboardChannel,
  parseSpecOptions,
  type ChannelInventoryInput,
  type ChannelRateInput,
  type ChannelSlotInput,
  type ChannelSpecInput,
} from "@/lib/validations/channels";

export type AdminChannelResult =
  | { success: true; id?: string; message?: string }
  | { success: false; error: string };

async function getStaffSession() {
  const session = await getSession();
  if (!session || (session.role !== "ADMIN" && session.role !== "STAFF")) {
    return null;
  }
  return session;
}

function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      return "A record with those unique details already exists.";
    }
    if (error.code === "P2025") {
      return "The record no longer exists.";
    }
  }
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

function revalidateChannelPaths() {
  revalidatePath("/admin/channels");
  revalidatePath("/admin/inventory");
  revalidatePath("/admin/moderation");
  revalidatePath("/portal/channels", "layout");
  revalidatePath("/portal/explore");
  revalidatePath("/portal/dashboard");
  revalidatePath("/portal/campaigns");
}

const CHANNEL_CODE_PREFIX: Record<string, string> = {
  DIGITAL_BILLBOARD: "DOOH",
  STATIC_BILLBOARD: "OOH",
  FM_RADIO: "RAD",
  TELEVISION: "TV",
  NEWSPAPER: "PRESS",
  PODCAST: "POD",
  ADBOOSTERS: "BOOST",
  INFLUENCER: "INF",
};

function generateInventoryCode(channel: string): string {
  const prefix = CHANNEL_CODE_PREFIX[channel] ?? "INV";
  const stamp = Date.now().toString(36).toUpperCase().slice(-6);
  const random = Math.floor(Math.random() * 900 + 100);
  return `INV-${prefix}-${stamp}${random}`;
}

export async function saveChannelInventoryAction(
  input: ChannelInventoryInput
): Promise<AdminChannelResult> {
  const session = await getStaffSession();
  if (!session) return { success: false, error: "Staff access required." };

  const parsed = channelInventorySchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Check the placement details.",
    };
  }
  const data = parsed.data;

  try {
    if (data.id) {
      const existing = await prisma.mediaInventory.findUnique({
        where: { id: data.id },
      });
      if (!existing) return { success: false, error: "Placement not found." };

      const updated = await prisma.mediaInventory.update({
        where: { id: data.id },
        data: {
          channel: data.channel,
          name: data.name,
          ...(data.inventoryCode ? { inventoryCode: data.inventoryCode } : {}),
          city: data.city,
          state: data.state,
          locationDetails: data.locationDetails,
          dimension: data.dimension ?? null,
          orientation: isBillboardChannel(data.channel)
            ? data.orientation ?? null
            : null,
          imageUrl: data.imageUrl ?? null,
          screenSpecs: data.screenSpecs ?? null,
          loopCapacity: data.loopCapacity ?? null,
          availableSlots: data.availableSlots ?? existing.availableSlots,
          ratePerUnit: data.ratePerUnit,
          unitType: data.unitType,
          vendorName: data.vendorName,
          vendorContact: data.vendorContact ?? null,
          status: data.status,
        },
      });
      await prisma.auditLog.create({
        data: {
          actorId: session.id,
          action: "CHANNEL_INVENTORY_UPDATED",
          targetType: "MediaInventory",
          targetId: updated.id,
          details: `Updated ${data.channel} placement "${updated.name}" (${updated.inventoryCode}) at ₦${updated.ratePerUnit.toLocaleString("en-NG")} ${updated.unitType}.`,
        },
      });
      revalidateChannelPaths();
      return { success: true, id: updated.id, message: "Placement updated." };
    }

    const created = await prisma.mediaInventory.create({
      data: {
        inventoryCode: data.inventoryCode || generateInventoryCode(data.channel),
        channel: data.channel,
        name: data.name,
        city: data.city,
        state: data.state,
        locationDetails: data.locationDetails,
        dimension: data.dimension ?? null,
        orientation: isBillboardChannel(data.channel)
          ? data.orientation ?? null
          : null,
        imageUrl: data.imageUrl ?? null,
        screenSpecs: data.screenSpecs ?? null,
        loopCapacity: data.loopCapacity ?? null,
        availableSlots: data.availableSlots ?? 1,
        ratePerUnit: data.ratePerUnit,
        unitType: data.unitType,
        vendorName: data.vendorName,
        vendorContact: data.vendorContact ?? null,
        status: data.status,
      },
    });
    await prisma.auditLog.create({
      data: {
        actorId: session.id,
        action: "CHANNEL_INVENTORY_CREATED",
        targetType: "MediaInventory",
        targetId: created.id,
        details: `Added ${data.channel} placement "${created.name}" (${created.inventoryCode}) at ₦${created.ratePerUnit.toLocaleString("en-NG")} ${created.unitType}.`,
      },
    });
    revalidateChannelPaths();
    return { success: true, id: created.id, message: "Placement created." };
  } catch (error) {
    return { success: false, error: errorMessage(error, "Could not save placement.") };
  }
}

export async function deleteChannelInventoryAction(
  id: string
): Promise<AdminChannelResult> {
  const session = await getStaffSession();
  if (!session) return { success: false, error: "Staff access required." };
  const placementId = typeof id === "string" ? id.trim() : "";
  if (!placementId) return { success: false, error: "Invalid placement id." };

  try {
    const existing = await prisma.mediaInventory.findUnique({
      where: { id: placementId },
      include: { _count: { select: { campaigns: true } } },
    });
    if (!existing) return { success: false, error: "Placement not found." };

    if (existing._count.campaigns > 0) {
      await prisma.mediaInventory.update({
        where: { id: existing.id },
        data: { status: "INACTIVE" },
      });
      await prisma.auditLog.create({
        data: {
          actorId: session.id,
          action: "CHANNEL_INVENTORY_DEACTIVATED",
          targetType: "MediaInventory",
          targetId: existing.id,
          details: `Deactivated placement "${existing.name}" (${existing.inventoryCode}) because ${existing._count.campaigns} campaign(s) reference it.`,
        },
      });
      revalidateChannelPaths();
      return {
        success: true,
        id: existing.id,
        message: "Placement has linked campaigns, so it was deactivated instead of deleted.",
      };
    }

    await prisma.mediaInventory.delete({ where: { id: existing.id } });
    await prisma.auditLog.create({
      data: {
        actorId: session.id,
        action: "CHANNEL_INVENTORY_DELETED",
        targetType: "MediaInventory",
        targetId: existing.id,
        details: `Deleted placement "${existing.name}" (${existing.inventoryCode}).`,
      },
    });
    revalidateChannelPaths();
    return { success: true, message: "Placement deleted." };
  } catch (error) {
    return { success: false, error: errorMessage(error, "Could not remove placement.") };
  }
}

export async function saveChannelSlotAction(
  input: ChannelSlotInput
): Promise<AdminChannelResult> {
  const session = await getStaffSession();
  if (!session) return { success: false, error: "Staff access required." };

  const parsed = channelSlotSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Check the slot details.",
    };
  }
  const data = parsed.data;
  if (data.booked > data.capacity) {
    return { success: false, error: "Booked count cannot exceed capacity." };
  }

  try {
    const inventory = await prisma.mediaInventory.findUnique({
      where: { id: data.inventoryId },
      select: { id: true, name: true, channel: true },
    });
    if (!inventory) return { success: false, error: "Placement not found." };
    if (isBillboardChannel(inventory.channel)) {
      return {
        success: false,
        error: "Billboard placements do not use time slots.",
      };
    }

    const slotData = {
      inventoryId: data.inventoryId,
      label: data.label,
      startTime: data.startTime ?? null,
      endTime: data.endTime ?? null,
      daysOfWeek: data.daysOfWeek ?? null,
      date: data.date ? new Date(data.date) : null,
      rate: data.rate,
      unitType: data.unitType,
      capacity: data.capacity,
      booked: data.booked,
      status: data.status,
    };

    if (data.id) {
      const existing = await prisma.mediaSlot.findUnique({ where: { id: data.id } });
      if (!existing) return { success: false, error: "Slot not found." };
      const updated = await prisma.mediaSlot.update({
        where: { id: data.id },
        data: slotData,
      });
      await prisma.auditLog.create({
        data: {
          actorId: session.id,
          action: "CHANNEL_SLOT_UPDATED",
          targetType: "MediaSlot",
          targetId: updated.id,
          details: `Updated slot "${updated.label}" for "${inventory.name}" at ₦${updated.rate.toLocaleString("en-NG")} ${updated.unitType}.`,
        },
      });
      revalidateChannelPaths();
      return { success: true, id: updated.id, message: "Slot updated." };
    }

    const created = await prisma.mediaSlot.create({ data: slotData });
    await prisma.auditLog.create({
      data: {
        actorId: session.id,
        action: "CHANNEL_SLOT_CREATED",
        targetType: "MediaSlot",
        targetId: created.id,
        details: `Added slot "${created.label}" for "${inventory.name}" at ₦${created.rate.toLocaleString("en-NG")} ${created.unitType}.`,
      },
    });
    revalidateChannelPaths();
    return { success: true, id: created.id, message: "Slot created." };
  } catch (error) {
    return { success: false, error: errorMessage(error, "Could not save slot.") };
  }
}

export async function deleteChannelSlotAction(
  id: string
): Promise<AdminChannelResult> {
  const session = await getStaffSession();
  if (!session) return { success: false, error: "Staff access required." };
  const slotId = typeof id === "string" ? id.trim() : "";
  if (!slotId) return { success: false, error: "Invalid slot id." };

  try {
    const existing = await prisma.mediaSlot.findUnique({
      where: { id: slotId },
      include: {
        inventory: { select: { channel: true } },
        _count: { select: { campaigns: true } },
      },
    });
    if (!existing) return { success: false, error: "Slot not found." };
    if (isBillboardChannel(existing.inventory.channel)) {
      return {
        success: false,
        error: "Billboard placements do not use time slots.",
      };
    }

    if (existing._count.campaigns > 0) {
      await prisma.mediaSlot.update({
        where: { id: existing.id },
        data: { status: "UNAVAILABLE" },
      });
      await prisma.auditLog.create({
        data: {
          actorId: session.id,
          action: "CHANNEL_SLOT_UNAVAILABLE",
          targetType: "MediaSlot",
          targetId: existing.id,
          details: `Marked slot "${existing.label}" unavailable because ${existing._count.campaigns} campaign(s) reference it.`,
        },
      });
      revalidateChannelPaths();
      return {
        success: true,
        id: existing.id,
        message: "Slot has linked campaigns, so it was marked unavailable instead of deleted.",
      };
    }

    await prisma.mediaSlot.delete({ where: { id: existing.id } });
    await prisma.auditLog.create({
      data: {
        actorId: session.id,
        action: "CHANNEL_SLOT_DELETED",
        targetType: "MediaSlot",
        targetId: existing.id,
        details: `Deleted slot "${existing.label}".`,
      },
    });
    revalidateChannelPaths();
    return { success: true, message: "Slot deleted." };
  } catch (error) {
    return { success: false, error: errorMessage(error, "Could not remove slot.") };
  }
}

export async function saveChannelSpecAction(
  input: ChannelSpecInput
): Promise<AdminChannelResult> {
  const session = await getStaffSession();
  if (!session) return { success: false, error: "Staff access required." };

  const parsed = channelSpecSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Check the upload spec details.",
    };
  }
  const data = parsed.data;
  const specData = {
    channel: data.channel,
    fieldKey: data.fieldKey,
    label: data.label,
    inputType: data.inputType,
    required: data.required,
    optionsJson: parseSpecOptions(data.options),
    mediaKind: data.mediaKind ?? null,
    accept: data.accept ?? null,
    maxBytes: data.maxBytes ?? null,
    minWidth: data.minWidth ?? null,
    maxWidth: data.maxWidth ?? null,
    minHeight: data.minHeight ?? null,
    maxHeight: data.maxHeight ?? null,
    minDurationSec: data.minDurationSec ?? null,
    maxDurationSec: data.maxDurationSec ?? null,
    helpText: data.helpText ?? null,
    groupName: data.groupName?.trim() || "Channel requirements",
    sortOrder: data.sortOrder,
    active: data.active,
  };

  try {
    const existingByKey = await prisma.channelSpec.findUnique({
      where: {
        channel_fieldKey: { channel: data.channel, fieldKey: data.fieldKey },
      },
    });
    if (data.id && existingByKey && existingByKey.id !== data.id) {
      return {
        success: false,
        error: "Another spec already uses that field key for this channel.",
      };
    }

    if (data.id) {
      const existing = await prisma.channelSpec.findUnique({ where: { id: data.id } });
      if (!existing) return { success: false, error: "Spec not found." };
      const updated = await prisma.channelSpec.update({
        where: { id: data.id },
        data: specData,
      });
      await prisma.auditLog.create({
        data: {
          actorId: session.id,
          action: "CHANNEL_SPEC_UPDATED",
          targetType: "ChannelSpec",
          targetId: updated.id,
          details: `Updated ${data.channel} upload spec "${updated.fieldKey}" (${updated.label}).`,
        },
      });
      revalidateChannelPaths();
      return { success: true, id: updated.id, message: "Upload spec updated." };
    }

    if (existingByKey) {
      const updated = await prisma.channelSpec.update({
        where: { id: existingByKey.id },
        data: specData,
      });
      await prisma.auditLog.create({
        data: {
          actorId: session.id,
          action: "CHANNEL_SPEC_UPDATED",
          targetType: "ChannelSpec",
          targetId: updated.id,
          details: `Updated ${data.channel} upload spec "${updated.fieldKey}" (${updated.label}).`,
        },
      });
      revalidateChannelPaths();
      return { success: true, id: updated.id, message: "Upload spec updated." };
    }

    const created = await prisma.channelSpec.create({ data: specData });
    await prisma.auditLog.create({
      data: {
        actorId: session.id,
        action: "CHANNEL_SPEC_CREATED",
        targetType: "ChannelSpec",
        targetId: created.id,
        details: `Added ${data.channel} upload spec "${created.fieldKey}" (${created.label}).`,
      },
    });
    revalidateChannelPaths();
    return { success: true, id: created.id, message: "Upload spec created." };
  } catch (error) {
    return { success: false, error: errorMessage(error, "Could not save upload spec.") };
  }
}

export async function deleteChannelSpecAction(
  id: string
): Promise<AdminChannelResult> {
  const session = await getStaffSession();
  if (!session) return { success: false, error: "Staff access required." };
  const specId = typeof id === "string" ? id.trim() : "";
  if (!specId) {
    return {
      success: false,
      error: "This default spec is not saved yet. Edit it to save an override first.",
    };
  }

  try {
    const existing = await prisma.channelSpec.findUnique({ where: { id: specId } });
    if (!existing) return { success: false, error: "Spec not found." };
    await prisma.channelSpec.delete({ where: { id: existing.id } });
    await prisma.auditLog.create({
      data: {
        actorId: session.id,
        action: "CHANNEL_SPEC_DELETED",
        targetType: "ChannelSpec",
        targetId: existing.id,
        details: `Deleted ${existing.channel} upload spec "${existing.fieldKey}".`,
      },
    });
    revalidateChannelPaths();
    return { success: true, message: "Upload spec deleted." };
  } catch (error) {
    return { success: false, error: errorMessage(error, "Could not delete upload spec.") };
  }
}

export async function updateChannelRateAction(
  input: ChannelRateInput
): Promise<AdminChannelResult> {
  const session = await getStaffSession();
  if (!session) return { success: false, error: "Staff access required." };

  const parsed = channelRateSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Check the rate details.",
    };
  }
  const data = parsed.data;

  try {
    if (data.inventoryId) {
      const inventory = await prisma.mediaInventory.findUnique({
        where: { id: data.inventoryId },
      });
      if (!inventory) return { success: false, error: "Placement not found." };
      const rate = data.ratePerUnit ?? inventory.ratePerUnit;
      const unitType = data.unitType || inventory.unitType;
      const updated = await prisma.mediaInventory.update({
        where: { id: inventory.id },
        data: { ratePerUnit: rate, unitType },
      });
      await prisma.auditLog.create({
        data: {
          actorId: session.id,
          action: "CHANNEL_RATE_UPDATED",
          targetType: "MediaInventory",
          targetId: updated.id,
          details: `Updated rate for "${updated.name}" to ₦${updated.ratePerUnit.toLocaleString("en-NG")} ${updated.unitType}.`,
        },
      });
      revalidateChannelPaths();
      return { success: true, id: updated.id, message: "Rate updated." };
    }

    if (data.slotId) {
      const slot = await prisma.mediaSlot.findUnique({
        where: { id: data.slotId },
        include: { inventory: { select: { name: true } } },
      });
      if (!slot) return { success: false, error: "Slot not found." };
      const rate = data.rate ?? slot.rate;
      const unitType = data.unitType || slot.unitType;
      const updated = await prisma.mediaSlot.update({
        where: { id: slot.id },
        data: { rate, unitType },
      });
      await prisma.auditLog.create({
        data: {
          actorId: session.id,
          action: "CHANNEL_RATE_UPDATED",
          targetType: "MediaSlot",
          targetId: updated.id,
          details: `Updated slot "${updated.label}" (${slot.inventory.name}) rate to ₦${updated.rate.toLocaleString("en-NG")} ${updated.unitType}.`,
        },
      });
      revalidateChannelPaths();
      return { success: true, id: updated.id, message: "Slot rate updated." };
    }

    return { success: false, error: "Choose a placement or slot." };
  } catch (error) {
    return { success: false, error: errorMessage(error, "Could not update rate.") };
  }
}
