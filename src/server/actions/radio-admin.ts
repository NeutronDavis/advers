"use server";

import { createHash } from "crypto";
import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import type { MediaAssetDTO } from "@/lib/media";
import {
  decimalToScaled,
  formatDateOnly,
  minorToMoneyString,
  parseDateOnly,
} from "@/lib/radio-pricing";
import { inspectImage } from "@/server/media/inspect";
import { timeStringToPrismaDate } from "@/server/radio/pricing";
import { deleteUploadedFile, saveUploadedFile } from "@/server/storage";
import {
  radioCategoryOptionSchema,
  radioCategorySchema,
  radioStationSchema,
  radioTimeSlotSchema,
  rateMatrixSchema,
  stationCategorySchema,
  surchargeSchema,
  taxSettingSchema,
  volumeDiscountSchema,
  type RateMatrixInput,
} from "@/lib/validations/radio";

export type RadioAdminResult =
  | { success: true }
  | { success: false; error: string };

async function requireAdminSession() {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") return null;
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
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}

function revalidateRadioPaths() {
  revalidatePath("/admin/radio");
  revalidatePath("/admin/inventory");
  revalidatePath("/admin/moderation");
  revalidatePath("/portal/channels/fm-radio");
  revalidatePath("/portal/channels/fm-radio/[partnerId]", "page");
  revalidatePath("/portal/campaigns");
}

// ==========================================
// Stations
// ==========================================

export async function saveRadioStationAction(input: unknown): Promise<RadioAdminResult> {
  const session = await requireAdminSession();
  if (!session) return { success: false, error: "Admin access required." };

  const parsed = radioStationSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || "Invalid station details." };
  }
  const data = parsed.data;

  try {
    const payload = {
      name: data.name,
      frequency: data.frequency?.trim() ? data.frequency.trim() : null,
      city: data.city?.trim() ? data.city.trim() : null,
      state: data.state?.trim() ? data.state.trim() : null,
      reachNote: data.reachNote?.trim() ? data.reachNote.trim() : null,
      logoUrl: data.logoUrl?.trim() ? data.logoUrl.trim() : null,
      isActive: data.isActive ?? true,
    };

    const station = data.id
      ? await prisma.radioStation.update({ where: { id: data.id }, data: payload })
      : await prisma.radioStation.create({ data: payload });

    await prisma.auditLog.create({
      data: {
        actorId: session.id,
        action: data.id ? "RADIO_STATION_UPDATED" : "RADIO_STATION_CREATED",
        targetType: "RadioStation",
        targetId: String(station.id),
        details: `${data.id ? "Updated" : "Created"} radio station ${station.name}.`,
      },
    });
    revalidateRadioPaths();
    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: errorMessage(error, "Could not save the radio station."),
    };
  }
}

export type RadioStationLogoUploadResult =
  | { success: true; asset: MediaAssetDTO }
  | { success: false; error: string };

const MAX_STATION_LOGO_BYTES = 5 * 1024 * 1024;
const STATION_LOGO_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"];

export async function uploadRadioStationLogoAction(
  formData: FormData
): Promise<RadioStationLogoUploadResult> {
  const session = await requireAdminSession();
  if (!session) return { success: false, error: "Admin access required." };

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return { success: false, error: "Choose a logo image to upload." };
  }
  if (file.size <= 0) {
    return { success: false, error: "The logo file is empty." };
  }
  if (file.size > MAX_STATION_LOGO_BYTES) {
    return { success: false, error: "Logo image must be 5 MB or smaller." };
  }
  const mime = file.type.toLowerCase();
  if (!STATION_LOGO_MIME_TYPES.includes(mime)) {
    return {
      success: false,
      error: "Use a JPEG, PNG or WebP image for the station logo.",
    };
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  let dimensions: { width: number; height: number };
  try {
    dimensions = await inspectImage(buffer);
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Invalid image file.",
    };
  }

  let stored: Awaited<ReturnType<typeof saveUploadedFile>>;
  try {
    stored = await saveUploadedFile({
      buffer,
      originalName: file.name,
      userId: session.id,
    });
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "Could not upload the logo.",
    };
  }

  try {
    const asset = await prisma.mediaAsset.create({
      data: {
        ownerId: session.id,
        kind: "IMAGE",
        storageKey: stored.storageKey,
        url: stored.url,
        mime,
        bytes: file.size,
        width: dimensions.width,
        height: dimensions.height,
        durationSec: null,
        metadataSource: "SERVER",
        checksum: createHash("sha256").update(buffer).digest("hex"),
        scanStatus: "PENDING",
        status: "VALIDATED",
      },
    });
    return {
      success: true,
      asset: {
        id: asset.id,
        url: asset.url,
        kind: "IMAGE",
        mime: asset.mime,
        bytes: asset.bytes,
        width: asset.width,
        height: asset.height,
        durationSec: asset.durationSec,
      },
    };
  } catch (error) {
    await deleteUploadedFile(stored.storageKey);
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "Could not save the station logo.",
    };
  }
}

export async function deleteRadioStationAction(id: number): Promise<RadioAdminResult> {
  const session = await requireAdminSession();
  if (!session) return { success: false, error: "Admin access required." };
  if (!Number.isInteger(id) || id <= 0) {
    return { success: false, error: "Invalid station id." };
  }

  const [rates, bookings] = await Promise.all([
    prisma.adRate.count({ where: { stationId: id } }),
    prisma.radioBooking.count({ where: { stationId: id } }),
  ]);
  if (rates > 0 || bookings > 0) {
    return {
      success: false,
      error: "This station has rates or bookings. Deactivate it instead of deleting it.",
    };
  }

  try {
    const station = await prisma.radioStation.findUnique({ where: { id } });
    if (!station) return { success: false, error: "Station not found." };
    await prisma.radioStation.delete({ where: { id } });
    await prisma.auditLog.create({
      data: {
        actorId: session.id,
        action: "RADIO_STATION_DELETED",
        targetType: "RadioStation",
        targetId: String(id),
        details: `Deleted radio station ${station.name}.`,
      },
    });
    revalidateRadioPaths();
    return { success: true };
  } catch (error) {
    return { success: false, error: errorMessage(error, "Could not delete the radio station.") };
  }
}

/** Toggles station-category availability. */
export async function setStationCategoryAvailabilityAction(
  input: unknown
): Promise<RadioAdminResult> {
  const session = await requireAdminSession();
  if (!session) return { success: false, error: "Admin access required." };
  const parsed = stationCategorySchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || "Invalid availability data." };
  }
  const { stationId, categoryId, isAvailable } = parsed.data;

  try {
    await prisma.stationCategory.upsert({
      where: { stationId_categoryId: { stationId, categoryId } },
      update: { isAvailable },
      create: { stationId, categoryId, isAvailable },
    });
    await prisma.auditLog.create({
      data: {
        actorId: session.id,
        action: "RADIO_STATION_CATEGORY_UPDATED",
        targetType: "StationCategory",
        targetId: `${stationId}:${categoryId}`,
        details: `Station ${stationId} category ${categoryId} availability set to ${isAvailable}.`,
      },
    });
    revalidateRadioPaths();
    return { success: true };
  } catch (error) {
    return { success: false, error: errorMessage(error, "Could not update availability.") };
  }
}

// ==========================================
// Categories & options
// ==========================================

export async function saveRadioCategoryAction(input: unknown): Promise<RadioAdminResult> {
  const session = await requireAdminSession();
  if (!session) return { success: false, error: "Admin access required." };
  const parsed = radioCategorySchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || "Invalid category details." };
  }
  const data = parsed.data;
  try {
    const payload = {
      code: data.code,
      name: data.name,
      description: data.description?.trim() ? data.description.trim() : null,
      unitLabel: data.unitLabel?.trim() ? data.unitLabel.trim() : null,
      pricingMode: data.pricingMode,
      sortOrder: data.sortOrder ?? 0,
      isActive: data.isActive ?? true,
    };
    const category = data.id
      ? await prisma.adCategory.update({ where: { id: data.id }, data: payload })
      : await prisma.adCategory.create({ data: payload });
    await prisma.auditLog.create({
      data: {
        actorId: session.id,
        action: data.id ? "RADIO_CATEGORY_UPDATED" : "RADIO_CATEGORY_CREATED",
        targetType: "AdCategory",
        targetId: String(category.id),
        details: `${data.id ? "Updated" : "Created"} radio category ${category.code}.`,
      },
    });
    revalidateRadioPaths();
    return { success: true };
  } catch (error) {
    return { success: false, error: errorMessage(error, "Could not save the radio category.") };
  }
}

export async function deleteRadioCategoryAction(id: number): Promise<RadioAdminResult> {
  const session = await requireAdminSession();
  if (!session) return { success: false, error: "Admin access required." };
  if (!Number.isInteger(id) || id <= 0) {
    return { success: false, error: "Invalid category id." };
  }
  try {
    const category = await prisma.adCategory.findUnique({
      where: { id },
      include: { options: { select: { id: true } } },
    });
    if (!category) return { success: false, error: "Category not found." };
    const optionIds = category.options.map((option) => option.id);
    const [rateCount, bookingCount] = await Promise.all([
      optionIds.length
        ? prisma.adRate.count({ where: { optionId: { in: optionIds } } })
        : Promise.resolve(0),
      prisma.radioBooking.count({ where: { categoryId: id } }),
    ]);
    if (rateCount > 0 || bookingCount > 0) {
      return {
        success: false,
        error: "This category is referenced by rates or bookings. Deactivate it instead.",
      };
    }
    await prisma.adCategory.delete({ where: { id } });
    await prisma.auditLog.create({
      data: {
        actorId: session.id,
        action: "RADIO_CATEGORY_DELETED",
        targetType: "AdCategory",
        targetId: String(id),
        details: `Deleted radio category ${category.code}.`,
      },
    });
    revalidateRadioPaths();
    return { success: true };
  } catch (error) {
    return { success: false, error: errorMessage(error, "Could not delete the radio category.") };
  }
}

export async function saveRadioCategoryOptionAction(input: unknown): Promise<RadioAdminResult> {
  const session = await requireAdminSession();
  if (!session) return { success: false, error: "Admin access required." };
  const parsed = radioCategoryOptionSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || "Invalid option details." };
  }
  const data = parsed.data;
  try {
    const category = await prisma.adCategory.findUnique({ where: { id: data.categoryId } });
    if (!category) return { success: false, error: "Category not found." };
    const payload = {
      categoryId: data.categoryId,
      code: data.code,
      label: data.label,
      valueFrom: data.valueFrom ?? null,
      valueTo: data.valueTo ?? null,
      sortOrder: data.sortOrder ?? 0,
    };
    const option = data.id
      ? await prisma.adCategoryOption.update({ where: { id: data.id }, data: payload })
      : await prisma.adCategoryOption.create({ data: payload });
    await prisma.auditLog.create({
      data: {
        actorId: session.id,
        action: data.id ? "RADIO_OPTION_UPDATED" : "RADIO_OPTION_CREATED",
        targetType: "AdCategoryOption",
        targetId: String(option.id),
        details: `${data.id ? "Updated" : "Created"} radio option ${option.code}.`,
      },
    });
    revalidateRadioPaths();
    return { success: true };
  } catch (error) {
    return { success: false, error: errorMessage(error, "Could not save the category option.") };
  }
}

export async function deleteRadioCategoryOptionAction(id: number): Promise<RadioAdminResult> {
  const session = await requireAdminSession();
  if (!session) return { success: false, error: "Admin access required." };
  if (!Number.isInteger(id) || id <= 0) {
    return { success: false, error: "Invalid option id." };
  }
  try {
    const option = await prisma.adCategoryOption.findUnique({ where: { id } });
    if (!option) return { success: false, error: "Option not found." };
    const [rateCount, bookingCount] = await Promise.all([
      prisma.adRate.count({ where: { optionId: id } }),
      prisma.radioBooking.count({ where: { optionId: id } }),
    ]);
    if (rateCount > 0 || bookingCount > 0) {
      return {
        success: false,
        error: "This option is referenced by rates or bookings and cannot be deleted.",
      };
    }
    await prisma.adCategoryOption.delete({ where: { id } });
    await prisma.auditLog.create({
      data: {
        actorId: session.id,
        action: "RADIO_OPTION_DELETED",
        targetType: "AdCategoryOption",
        targetId: String(id),
        details: `Deleted radio option ${option.code}.`,
      },
    });
    revalidateRadioPaths();
    return { success: true };
  } catch (error) {
    return { success: false, error: errorMessage(error, "Could not delete the category option.") };
  }
}

// ==========================================
// Time slots
// ==========================================

export async function saveRadioTimeSlotAction(input: unknown): Promise<RadioAdminResult> {
  const session = await requireAdminSession();
  if (!session) return { success: false, error: "Admin access required." };
  const parsed = radioTimeSlotSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || "Invalid time slot details." };
  }
  const data = parsed.data;
  try {
    const payload = {
      code: data.code,
      name: data.name,
      dayType: data.dayType,
      startTime: timeStringToPrismaDate(data.startTime),
      endTime: timeStringToPrismaDate(data.endTime),
      tierLabel: data.tierLabel?.trim() ? data.tierLabel.trim() : null,
      sortOrder: data.sortOrder ?? 0,
    };
    const slot = data.id
      ? await prisma.timeSlot.update({ where: { id: data.id }, data: payload })
      : await prisma.timeSlot.create({ data: payload });
    await prisma.auditLog.create({
      data: {
        actorId: session.id,
        action: data.id ? "RADIO_TIMESLOT_UPDATED" : "RADIO_TIMESLOT_CREATED",
        targetType: "TimeSlot",
        targetId: String(slot.id),
        details: `${data.id ? "Updated" : "Created"} radio time slot ${slot.code}.`,
      },
    });
    revalidateRadioPaths();
    return { success: true };
  } catch (error) {
    return { success: false, error: errorMessage(error, "Could not save the time slot.") };
  }
}

export async function deleteRadioTimeSlotAction(id: number): Promise<RadioAdminResult> {
  const session = await requireAdminSession();
  if (!session) return { success: false, error: "Admin access required." };
  if (!Number.isInteger(id) || id <= 0) {
    return { success: false, error: "Invalid time slot id." };
  }
  try {
    const slot = await prisma.timeSlot.findUnique({ where: { id } });
    if (!slot) return { success: false, error: "Time slot not found." };
    const [rateCount, ruleCount, bookingCount] = await Promise.all([
      prisma.adRate.count({ where: { timeSlotId: id } }),
      prisma.alcoholRule.count({ where: { chargeAsSlotId: id } }),
      prisma.radioBooking.count({ where: { timeSlotId: id } }),
    ]);
    if (rateCount > 0 || ruleCount > 0 || bookingCount > 0) {
      return {
        success: false,
        error: "This time slot is referenced by rates, alcohol rules or bookings.",
      };
    }
    await prisma.timeSlot.delete({ where: { id } });
    await prisma.auditLog.create({
      data: {
        actorId: session.id,
        action: "RADIO_TIMESLOT_DELETED",
        targetType: "TimeSlot",
        targetId: String(id),
        details: `Deleted radio time slot ${slot.code}.`,
      },
    });
    revalidateRadioPaths();
    return { success: true };
  } catch (error) {
    return { success: false, error: errorMessage(error, "Could not delete the time slot.") };
  }
}

// ==========================================
// Surcharges
// ==========================================

export async function saveSurchargeAction(input: unknown): Promise<RadioAdminResult> {
  const session = await requireAdminSession();
  if (!session) return { success: false, error: "Admin access required." };
  const parsed = surchargeSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || "Invalid surcharge details." };
  }
  const data = parsed.data;
  try {
    const payload = {
      code: data.code,
      name: data.name,
      percent: Number(data.percent).toFixed(2),
      isActive: data.isActive ?? true,
    };
    const surcharge = data.id
      ? await prisma.surcharge.update({ where: { id: data.id }, data: payload })
      : await prisma.surcharge.create({ data: payload });
    await prisma.auditLog.create({
      data: {
        actorId: session.id,
        action: data.id ? "RADIO_SURCHARGE_UPDATED" : "RADIO_SURCHARGE_CREATED",
        targetType: "Surcharge",
        targetId: String(surcharge.id),
        details: `${data.id ? "Updated" : "Created"} surcharge ${surcharge.code}.`,
      },
    });
    revalidateRadioPaths();
    return { success: true };
  } catch (error) {
    return { success: false, error: errorMessage(error, "Could not save the surcharge.") };
  }
}

export async function deleteSurchargeAction(id: number): Promise<RadioAdminResult> {
  const session = await requireAdminSession();
  if (!session) return { success: false, error: "Admin access required." };
  if (!Number.isInteger(id) || id <= 0) {
    return { success: false, error: "Invalid surcharge id." };
  }
  try {
    const surcharge = await prisma.surcharge.findUnique({ where: { id } });
    if (!surcharge) return { success: false, error: "Surcharge not found." };
    await prisma.surcharge.delete({ where: { id } });
    await prisma.auditLog.create({
      data: {
        actorId: session.id,
        action: "RADIO_SURCHARGE_DELETED",
        targetType: "Surcharge",
        targetId: String(id),
        details: `Deleted surcharge ${surcharge.code}.`,
      },
    });
    revalidateRadioPaths();
    return { success: true };
  } catch (error) {
    return { success: false, error: errorMessage(error, "Could not delete the surcharge.") };
  }
}

// ==========================================
// Volume discounts
// ==========================================

function rangesOverlap(
  aMin: bigint,
  aMax: bigint | null,
  bMin: bigint,
  bMax: bigint | null
): boolean {
  const aEndsBeforeB = aMax !== null && aMax <= bMin;
  const bEndsBeforeA = bMax !== null && bMax <= aMin;
  return !(aEndsBeforeB || bEndsBeforeA);
}

export async function saveVolumeDiscountAction(input: unknown): Promise<RadioAdminResult> {
  const session = await requireAdminSession();
  if (!session) return { success: false, error: "Admin access required." };
  const parsed = volumeDiscountSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || "Invalid discount details." };
  }
  const data = parsed.data;
  try {
    const minMinor = decimalToScaled(data.minAmount, 2);
    const maxMinor =
      data.maxAmount === null || data.maxAmount === undefined || data.maxAmount === ""
        ? null
        : decimalToScaled(data.maxAmount, 2);

    const others = await prisma.volumeDiscount.findMany();
    for (const other of others) {
      if (data.id && other.id === data.id) continue;
      const otherMin = decimalToScaled(other.minAmount.toString(), 2);
      const otherMax =
        other.maxAmount === null ? null : decimalToScaled(other.maxAmount.toString(), 2);
      if (rangesOverlap(minMinor, maxMinor, otherMin, otherMax)) {
        return {
          success: false,
          error: "This discount range overlaps an existing volume discount bracket.",
        };
      }
    }

    const payload = {
      minAmount: minorToMoneyString(minMinor),
      maxAmount: maxMinor === null ? null : minorToMoneyString(maxMinor),
      percent: Number(data.percent).toFixed(2),
    };
    const discount = data.id
      ? await prisma.volumeDiscount.update({ where: { id: data.id }, data: payload })
      : await prisma.volumeDiscount.create({ data: payload });

    await prisma.auditLog.create({
      data: {
        actorId: session.id,
        action: data.id ? "RADIO_DISCOUNT_UPDATED" : "RADIO_DISCOUNT_CREATED",
        targetType: "VolumeDiscount",
        targetId: String(discount.id),
        details: `${data.id ? "Updated" : "Created"} volume discount ${payload.minAmount}-${payload.maxAmount ?? "∞"} (${payload.percent}%).`,
      },
    });
    revalidateRadioPaths();
    return { success: true };
  } catch (error) {
    return { success: false, error: errorMessage(error, "Could not save the volume discount.") };
  }
}

export async function deleteVolumeDiscountAction(id: number): Promise<RadioAdminResult> {
  const session = await requireAdminSession();
  if (!session) return { success: false, error: "Admin access required." };
  if (!Number.isInteger(id) || id <= 0) {
    return { success: false, error: "Invalid discount id." };
  }
  try {
    const discount = await prisma.volumeDiscount.findUnique({ where: { id } });
    if (!discount) return { success: false, error: "Discount not found." };
    await prisma.volumeDiscount.delete({ where: { id } });
    await prisma.auditLog.create({
      data: {
        actorId: session.id,
        action: "RADIO_DISCOUNT_DELETED",
        targetType: "VolumeDiscount",
        targetId: String(id),
        details: "Deleted volume discount bracket.",
      },
    });
    revalidateRadioPaths();
    return { success: true };
  } catch (error) {
    return { success: false, error: errorMessage(error, "Could not delete the volume discount.") };
  }
}

// ==========================================
// Tax settings
// ==========================================

export async function saveTaxSettingAction(input: unknown): Promise<RadioAdminResult> {
  const session = await requireAdminSession();
  if (!session) return { success: false, error: "Admin access required." };
  const parsed = taxSettingSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || "Invalid tax setting." };
  }
  const data = parsed.data;
  try {
    await prisma.taxSetting.upsert({
      where: { code: data.code },
      update: { percent: Number(data.percent).toFixed(2) },
      create: { code: data.code, percent: Number(data.percent).toFixed(2) },
    });
    await prisma.auditLog.create({
      data: {
        actorId: session.id,
        action: "RADIO_TAX_UPDATED",
        targetType: "TaxSetting",
        targetId: data.code,
        details: `Set ${data.code} to ${Number(data.percent).toFixed(2)}%.`,
      },
    });
    revalidateRadioPaths();
    return { success: true };
  } catch (error) {
    return { success: false, error: errorMessage(error, "Could not save the tax setting.") };
  }
}

export async function deleteTaxSettingAction(code: string): Promise<RadioAdminResult> {
  const session = await requireAdminSession();
  if (!session) return { success: false, error: "Admin access required." };
  const normalized = code.trim().toUpperCase();
  if (!normalized) return { success: false, error: "Invalid tax code." };
  if (normalized === "VAT" || normalized === "NBC_LEVY") {
    return {
      success: false,
      error: "VAT and NBC_LEVY are required for radio quotes and cannot be deleted.",
    };
  }
  try {
    await prisma.taxSetting.delete({ where: { code: normalized } });
    await prisma.auditLog.create({
      data: {
        actorId: session.id,
        action: "RADIO_TAX_DELETED",
        targetType: "TaxSetting",
        targetId: normalized,
        details: `Deleted tax setting ${normalized}.`,
      },
    });
    revalidateRadioPaths();
    return { success: true };
  } catch (error) {
    return { success: false, error: errorMessage(error, "Could not delete the tax setting.") };
  }
}

// ==========================================
// Rate matrix
// ==========================================

function normalizePriceString(value: string): string {
  return minorToMoneyString(decimalToScaled(value, 2));
}

function dayBefore(date: Date): Date {
  return new Date(date.getTime() - 24 * 60 * 60 * 1000);
}

export async function saveRadioRateMatrixAction(
  input: RateMatrixInput
): Promise<RadioAdminResult> {
  const session = await requireAdminSession();
  if (!session) return { success: false, error: "Admin access required." };

  const parsed = rateMatrixSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || "Invalid rate matrix." };
  }
  const data = parsed.data;

  let effectiveDate: Date;
  try {
    effectiveDate = parseDateOnly(data.effectiveFrom);
  } catch {
    return { success: false, error: "Enter a valid effective date." };
  }
  const effectiveStr = formatDateOnly(effectiveDate);

  const [station, category, timeSlots] = await Promise.all([
    prisma.radioStation.findUnique({ where: { id: data.stationId } }),
    prisma.adCategory.findUnique({
      where: { id: data.categoryId },
      include: { options: true },
    }),
    prisma.timeSlot.findMany({ select: { id: true } }),
  ]);
  if (!station) return { success: false, error: "Station not found." };
  if (!category) return { success: false, error: "Category not found." };

  const optionMap = new Map(category.options.map((option) => [option.id, option]));
  const timeSlotIds = new Set(timeSlots.map((slot) => slot.id));
  const seenCells = new Set<string>();

  for (const cell of data.cells) {
    if (!optionMap.has(cell.optionId)) {
      return { success: false, error: "A matrix cell references an option outside this category." };
    }
    const cellDayType = cell.dayType ?? null;
    const key = `${cell.optionId}:${cell.timeSlotId ?? "FLAT"}:${cellDayType ?? "ALL"}`;
    if (seenCells.has(key)) {
      return { success: false, error: "Duplicate cells were submitted for the rate matrix." };
    }
    seenCells.add(key);

    if (category.pricingMode === "FLAT") {
      if (cell.timeSlotId !== null) {
        return { success: false, error: "Flat categories must not be assigned to a time slot." };
      }
      if (cellDayType !== null) {
        return { success: false, error: "Flat categories must not be assigned a day type." };
      }
    }
    if (category.pricingMode === "FLAT_BY_DAY") {
      if (cell.timeSlotId !== null) {
        return {
          success: false,
          error: "Day-priced flat categories must not be assigned to a time slot.",
        };
      }
      if (cellDayType !== "WEEKDAY" && cellDayType !== "WEEKEND") {
        return {
          success: false,
          error: "Day-priced flat categories require a weekday or weekend day type.",
        };
      }
    }
    if (category.pricingMode === "TIMED") {
      if (cell.timeSlotId === null) {
        return { success: false, error: "Timed categories require a time slot for every rate." };
      }
      if (!timeSlotIds.has(cell.timeSlotId)) {
        return { success: false, error: "A matrix cell references an unknown time slot." };
      }
      if (cellDayType !== null) {
        return {
          success: false,
          error: "Timed categories must not be assigned a weekday or weekend day type.",
        };
      }
    }
  }

  try {
    let changedCount = 0;
    let endedCount = 0;
    const errors: string[] = [];

    await prisma.$transaction(async (tx) => {
      for (const cell of data.cells) {
        const option = optionMap.get(cell.optionId)!;
        const timeSlotId = category.pricingMode === "TIMED" ? cell.timeSlotId : null;
        const dayType =
          category.pricingMode === "FLAT_BY_DAY" ? (cell.dayType ?? null) : null;
        const newPrice =
          cell.price === null ? null : normalizePriceString(cell.price);

        const activeRows = await tx.adRate.findMany({
          where: {
            stationId: station.id,
            optionId: cell.optionId,
            timeSlotId,
            dayType,
            isActive: true,
          },
          orderBy: [{ effectiveFrom: "desc" }, { id: "desc" }],
        });

        const currentRow = activeRows.find((row) => {
          const from = formatDateOnly(row.effectiveFrom);
          const to = row.effectiveTo ? formatDateOnly(row.effectiveTo) : null;
          return from <= effectiveStr && (to === null || to >= effectiveStr);
        });
        const futureRow = activeRows.find(
          (row) => formatDateOnly(row.effectiveFrom) > effectiveStr
        );

        if (newPrice !== null) {
          if (currentRow) {
            const currentPrice = normalizePriceString(currentRow.price.toString());
            if (currentPrice === newPrice) {
              continue;
            }
            if (formatDateOnly(currentRow.effectiveFrom) === effectiveStr) {
              errors.push(
                `A rate for ${option.label} already starts on ${effectiveStr}. Choose a later effective date to change the price.`
              );
              throw new Error(errors[errors.length - 1]);
            }
            if (futureRow) {
              errors.push(
                `A future rate for ${option.label} already starts on ${formatDateOnly(futureRow.effectiveFrom)}. Choose an earlier effective date or end that scheduled rate first.`
              );
              throw new Error(errors[errors.length - 1]);
            }
            await tx.adRate.update({
              where: { id: currentRow.id },
              data: { effectiveTo: dayBefore(effectiveDate) },
            });
            await tx.adRate.create({
              data: {
                stationId: station.id,
                optionId: cell.optionId,
                timeSlotId,
                dayType,
                price: newPrice,
                currency: "NGN",
                effectiveFrom: effectiveDate,
                effectiveTo: null,
                isActive: true,
              },
            });
            changedCount += 1;
            endedCount += 1;
          } else {
            const sameDateRow = await tx.adRate.findFirst({
              where: {
                stationId: station.id,
                optionId: cell.optionId,
                timeSlotId,
                dayType,
                effectiveFrom: effectiveDate,
              },
            });
            if (sameDateRow) {
              errors.push(
                `A rate row already exists for ${option.label} on ${effectiveStr}. Choose a different effective date.`
              );
              throw new Error(errors[errors.length - 1]);
            }
            if (futureRow) {
              errors.push(
                `A future rate for ${option.label} already starts on ${formatDateOnly(futureRow.effectiveFrom)}. Choose an effective date before that scheduled rate.`
              );
              throw new Error(errors[errors.length - 1]);
            }
            await tx.adRate.create({
              data: {
                stationId: station.id,
                optionId: cell.optionId,
                timeSlotId,
                dayType,
                price: newPrice,
                currency: "NGN",
                effectiveFrom: effectiveDate,
                effectiveTo: null,
                isActive: true,
              },
            });
            changedCount += 1;
          }
        } else if (currentRow) {
          if (formatDateOnly(currentRow.effectiveFrom) === effectiveStr) {
            await tx.adRate.update({
              where: { id: currentRow.id },
              data: { isActive: false },
            });
          } else {
            await tx.adRate.update({
              where: { id: currentRow.id },
              data: { effectiveTo: dayBefore(effectiveDate) },
            });
          }
          endedCount += 1;
        }
      }
    }, { maxWait: 10000, timeout: 30000 });

    await prisma.auditLog.create({
      data: {
        actorId: session.id,
        action: "RADIO_RATE_MATRIX_SAVED",
        targetType: "AdRate",
        targetId: `${station.id}:${category.id}`,
        details: `Saved radio rate matrix for ${station.name} / ${category.code} effective ${effectiveStr}; rates created/changed=${changedCount}, ended=${endedCount}.`,
      },
    });
    revalidateRadioPaths();
    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: errorMessage(error, "Could not save the rate matrix."),
    };
  }
}
