import { prisma } from "@/lib/prisma";
import {
  CHANNEL_CATALOG,
  type ChannelTypeValue,
} from "@/lib/channels";
import { DEFAULT_CHANNEL_SPECS } from "@/lib/channel-specs";

export interface AdminChannelSlotDTO {
  id: string;
  inventoryId: string;
  label: string;
  startTime: string | null;
  endTime: string | null;
  daysOfWeek: string | null;
  date: string | null;
  rate: number;
  unitType: string;
  capacity: number;
  booked: number;
  status: string;
}

export interface AdminChannelInventoryDTO {
  id: string;
  inventoryCode: string;
  name: string;
  channel: ChannelTypeValue;
  city: string;
  state: string;
  locationDetails: string;
  screenSpecs: string | null;
  dimension: string | null;
  orientation: string | null;
  imageUrl: string | null;
  loopCapacity: string | null;
  availableSlots: number;
  ratePerUnit: number;
  unitType: string;
  vendorName: string;
  vendorContact: string | null;
  status: string;
  campaignsCount: number;
  slots: AdminChannelSlotDTO[];
  updatedAt: string;
}

export interface AdminChannelSpecDTO {
  id: string | null;
  channel: ChannelTypeValue;
  fieldKey: string;
  label: string;
  inputType: string;
  required: boolean;
  options: string | null;
  mediaKind: string | null;
  accept: string | null;
  maxBytes: number | null;
  minWidth: number | null;
  maxWidth: number | null;
  minHeight: number | null;
  maxHeight: number | null;
  minDurationSec: number | null;
  maxDurationSec: number | null;
  helpText: string | null;
  groupName: string;
  sortOrder: number;
  active: boolean;
  isDefault: boolean;
}

export interface AdminRadioSummary {
  stations: number;
  activeStations: number;
  categories: number;
  activeCategories: number;
}

export interface AdminChannelsData {
  inventories: AdminChannelInventoryDTO[];
  specsByChannel: Record<string, AdminChannelSpecDTO[]>;
  radio: AdminRadioSummary;
}

function mapSlot(slot: {
  id: string;
  inventoryId: string;
  label: string;
  startTime: string | null;
  endTime: string | null;
  daysOfWeek: string | null;
  date: Date | null;
  rate: number;
  unitType: string;
  capacity: number;
  booked: number;
  status: string;
}): AdminChannelSlotDTO {
  return {
    id: slot.id,
    inventoryId: slot.inventoryId,
    label: slot.label,
    startTime: slot.startTime,
    endTime: slot.endTime,
    daysOfWeek: slot.daysOfWeek,
    date: slot.date ? slot.date.toISOString().slice(0, 10) : null,
    rate: slot.rate,
    unitType: slot.unitType,
    capacity: slot.capacity,
    booked: slot.booked,
    status: slot.status,
  };
}

export async function getAdminChannelsData(): Promise<AdminChannelsData> {
  const [inventories, specRows, stations, activeStations, categories, activeCategories] =
    await Promise.all([
      prisma.mediaInventory.findMany({
        include: {
          slots: { orderBy: [{ date: "asc" }, { startTime: "asc" }, { label: "asc" }] },
          _count: { select: { campaigns: true } },
        },
        orderBy: [{ channel: "asc" }, { city: "asc" }, { name: "asc" }],
      }),
      prisma.channelSpec.findMany({
        orderBy: [{ channel: "asc" }, { sortOrder: "asc" }, { fieldKey: "asc" }],
      }),
      prisma.radioStation.count(),
      prisma.radioStation.count({ where: { isActive: true } }),
      prisma.adCategory.count(),
      prisma.adCategory.count({ where: { isActive: true } }),
    ]);

  const mappedInventories: AdminChannelInventoryDTO[] = inventories.map((item) => ({
    id: item.id,
    inventoryCode: item.inventoryCode,
    name: item.name,
    channel: item.channel as ChannelTypeValue,
    city: item.city,
    state: item.state,
    locationDetails: item.locationDetails,
    screenSpecs: item.screenSpecs,
    dimension: item.dimension,
    orientation: item.orientation,
    imageUrl: item.imageUrl,
    loopCapacity: item.loopCapacity,
    availableSlots: item.availableSlots,
    ratePerUnit: item.ratePerUnit,
    unitType: item.unitType,
    vendorName: item.vendorName,
    vendorContact: item.vendorContact,
    status: item.status,
    campaignsCount: item._count.campaigns,
    slots: item.slots.map(mapSlot),
    updatedAt: item.updatedAt.toISOString(),
  }));

  const specsByChannel: Record<string, AdminChannelSpecDTO[]> = {};
  const rowsByChannel = new Map<string, typeof specRows>();
  for (const row of specRows) {
    const list = rowsByChannel.get(row.channel) ?? [];
    list.push(row);
    rowsByChannel.set(row.channel, list);
  }

  for (const catalog of CHANNEL_CATALOG) {
    const channel = catalog.channelType;
    const rows = rowsByChannel.get(channel);
    if (rows && rows.length > 0) {
      specsByChannel[channel] = rows.map((row) => ({
        id: row.id,
        channel: row.channel as ChannelTypeValue,
        fieldKey: row.fieldKey,
        label: row.label,
        inputType: row.inputType,
        required: row.required,
        options: row.optionsJson,
        mediaKind: row.mediaKind,
        accept: row.accept,
        maxBytes: row.maxBytes,
        minWidth: row.minWidth,
        maxWidth: row.maxWidth,
        minHeight: row.minHeight,
        maxHeight: row.maxHeight,
        minDurationSec: row.minDurationSec,
        maxDurationSec: row.maxDurationSec,
        helpText: row.helpText,
        groupName: row.groupName,
        sortOrder: row.sortOrder,
        active: row.active,
        isDefault: false,
      }));
    } else {
      specsByChannel[channel] = DEFAULT_CHANNEL_SPECS[channel].map((field) => ({
        id: null,
        channel,
        fieldKey: field.key,
        label: field.label,
        inputType: field.inputType,
        required: field.required,
        options: field.options ? JSON.stringify(field.options) : null,
        mediaKind: field.mediaKind ?? null,
        accept: field.accept ?? null,
        maxBytes: field.maxBytes ?? null,
        minWidth: field.minWidth ?? null,
        maxWidth: field.maxWidth ?? null,
        minHeight: field.minHeight ?? null,
        maxHeight: field.maxHeight ?? null,
        minDurationSec: field.minDurationSec ?? null,
        maxDurationSec: field.maxDurationSec ?? null,
        helpText: field.help ?? null,
        groupName: field.groupName,
        sortOrder: field.sortOrder,
        active: true,
        isDefault: true,
      }));
    }
  }

  return {
    inventories: mappedInventories,
    specsByChannel,
    radio: {
      stations,
      activeStations,
      categories,
      activeCategories,
    },
  };
}
