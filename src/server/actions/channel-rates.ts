"use server";

import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { getChannelTypeByMarketingLabel } from "@/lib/channels";
import type { ChannelRatePreview } from "@/lib/types/rates";

export type ChannelRatePreviewResult =
  | { success: true; preview: ChannelRatePreview | null }
  | { success: false; error: string };

export async function getRatePreviewAction(input: {
  channel: string;
  inventoryId?: string | null;
  mediaSlotId?: string | null;
}): Promise<ChannelRatePreviewResult> {
  const session = await getSession();
  if (!session) return { success: false, error: "Please sign in." };

  const channelType = getChannelTypeByMarketingLabel(input.channel || "");
  if (!channelType) return { success: true, preview: null };

  if (input.inventoryId) {
    const inventory = await prisma.mediaInventory.findFirst({
      where: {
        id: input.inventoryId,
        channel: channelType,
        status: "OPERATIONAL",
      },
      select: {
        id: true,
        name: true,
        vendorName: true,
        locationDetails: true,
        city: true,
        state: true,
        dimension: true,
        ratePerUnit: true,
        unitType: true,
      },
    });
    if (!inventory) return { success: true, preview: null };

    const slot = input.mediaSlotId
      ? await prisma.mediaSlot.findFirst({
          where: {
            id: input.mediaSlotId,
            inventoryId: inventory.id,
            status: { in: ["AVAILABLE", "LIMITED"] },
          },
          select: {
            id: true,
            label: true,
            rate: true,
            unitType: true,
            capacity: true,
            booked: true,
          },
        })
      : null;

    const usableSlot = slot && slot.booked < slot.capacity ? slot : null;
    const location = `${inventory.locationDetails} · ${inventory.city}, ${inventory.state}`;

    return {
      success: true,
      preview: {
        scope: usableSlot ? "slot" : "inventory",
        label: usableSlot ? usableSlot.label : inventory.name,
        placementName: inventory.name,
        company: inventory.vendorName,
        location,
        dimension: inventory.dimension,
        rate: usableSlot ? usableSlot.rate : inventory.ratePerUnit,
        maxRate: null,
        unitType: usableSlot ? usableSlot.unitType : inventory.unitType,
        slotLabel: usableSlot?.label ?? null,
        count: 1,
      },
    };
  }

  const rows = await prisma.mediaInventory.findMany({
    where: { channel: channelType, status: "OPERATIONAL" },
    select: { ratePerUnit: true, unitType: true },
  });
  if (rows.length === 0) return { success: true, preview: null };

  const rates = rows.map((row) => row.ratePerUnit);
  const minRate = Math.min(...rates);
  const maxRate = Math.max(...rates);
  const unitTypes = Array.from(new Set(rows.map((row) => row.unitType)));

  return {
    success: true,
    preview: {
      scope: "channel",
      label: `${rows.length} active placement${rows.length === 1 ? "" : "s"}`,
      placementName: null,
      company: null,
      location: null,
      dimension: null,
      rate: minRate,
      maxRate: maxRate > minRate ? maxRate : null,
      unitType: unitTypes.length === 1 ? unitTypes[0] : null,
      slotLabel: null,
      count: rows.length,
    },
  };
}
