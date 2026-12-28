import { prisma } from "@/lib/prisma";
import {
  formatDateOnly,
  formatTimeHHMM,
  type RadioDayType,
  type RadioPricingMode,
} from "@/lib/radio-pricing";
import { prismaTimeToHHMM } from "@/server/radio/pricing";

export interface RadioStationCardView {
  id: number;
  name: string;
  frequency: string | null;
  city: string | null;
  state: string | null;
  reachNote: string | null;
  logoUrl: string | null;
  categoriesCount: number;
}

export interface RadioClientOptionView {
  id: number;
  code: string;
  label: string;
  valueFrom: number | null;
  valueTo: number | null;
  sortOrder: number;
}

export interface RadioClientCategoryView {
  id: number;
  code: string;
  name: string;
  description: string | null;
  unitLabel: string | null;
  pricingMode: RadioPricingMode;
  sortOrder: number;
  options: RadioClientOptionView[];
}

export interface RadioClientTimeSlotView {
  id: number;
  code: string;
  name: string;
  dayType: RadioDayType;
  startTime: string;
  endTime: string;
  tierLabel: string | null;
  sortOrder: number;
}

export interface RadioClientRateView {
  id: number;
  optionId: number;
  timeSlotId: number | null;
  dayType: RadioDayType | null;
  price: string;
  effectiveFrom: string;
  effectiveTo: string | null;
}

export interface RadioClientSurchargeView {
  code: string;
  name: string;
  percent: string;
}

export interface RadioClientStationDetail {
  station: {
    id: number;
    name: string;
    frequency: string | null;
    city: string | null;
    state: string | null;
    reachNote: string | null;
    logoUrl: string | null;
  };
  categories: RadioClientCategoryView[];
  timeSlots: RadioClientTimeSlotView[];
  rates: RadioClientRateView[];
  surcharges: RadioClientSurchargeView[];
  alcoholRules: Array<{
    id: number;
    stationId: number | null;
    windowStart: string;
    windowEnd: string;
    chargeAsSlotId: number;
  }>;
}

export async function getRadioStationsForClient(): Promise<RadioStationCardView[]> {
  const stations = await prisma.radioStation.findMany({
    where: { isActive: true },
    include: {
      stationCategories: {
        where: { isAvailable: true },
        include: { category: { select: { id: true, isActive: true } } },
      },
    },
    orderBy: { name: "asc" },
  });

  return stations.map((station) => ({
    id: station.id,
    name: station.name,
    frequency: station.frequency,
    city: station.city,
    state: station.state ?? null,
    reachNote: station.reachNote,
    logoUrl: station.logoUrl ?? null,
    categoriesCount: station.stationCategories.filter(
      (row) => row.category.isActive
    ).length,
  }));
}

export async function getRadioStationCatalogForClient(
  stationId: number
): Promise<RadioClientStationDetail | null> {
  const station = await prisma.radioStation.findFirst({
    where: { id: stationId, isActive: true },
    include: {
      stationCategories: {
        include: {
          category: {
            include: {
              options: { orderBy: [{ sortOrder: "asc" }, { id: "asc" }] },
            },
          },
        },
      },
      alcoholRules: true,
    },
  });
  if (!station) return null;

  const [timeSlots, rates, surcharges] = await Promise.all([
    prisma.timeSlot.findMany({ orderBy: [{ sortOrder: "asc" }, { id: "asc" }] }),
    prisma.adRate.findMany({
      where: { stationId, isActive: true },
      orderBy: [{ effectiveFrom: "desc" }, { id: "desc" }],
    }),
    prisma.surcharge.findMany({
      where: { isActive: true },
      orderBy: [{ name: "asc" }, { code: "asc" }],
    }),
  ]);

  const categories = station.stationCategories
    .filter((row) => row.isAvailable && row.category.isActive)
    .map((row) => row.category)
    .sort(
      (a, b) =>
        a.sortOrder - b.sortOrder ||
        a.name.localeCompare(b.name)
    )
    .map((category) => ({
      id: category.id,
      code: category.code,
      name: category.name,
      description: category.description ?? null,
      unitLabel: category.unitLabel,
      pricingMode: category.pricingMode as RadioPricingMode,
      sortOrder: category.sortOrder,
      options: category.options.map((option) => ({
        id: option.id,
        code: option.code,
        label: option.label,
        valueFrom: option.valueFrom,
        valueTo: option.valueTo,
        sortOrder: option.sortOrder,
      })),
    }));

  return {
    station: {
      id: station.id,
      name: station.name,
      frequency: station.frequency,
      city: station.city,
      state: station.state ?? null,
      reachNote: station.reachNote,
      logoUrl: station.logoUrl ?? null,
    },
    categories,
    timeSlots: timeSlots.map((slot) => ({
      id: slot.id,
      code: slot.code,
      name: slot.name,
      dayType: slot.dayType as RadioDayType,
      startTime: prismaTimeToHHMM(slot.startTime),
      endTime: prismaTimeToHHMM(slot.endTime),
      tierLabel: slot.tierLabel,
      sortOrder: slot.sortOrder,
    })),
    rates: rates.map((rate) => ({
      id: rate.id,
      optionId: rate.optionId,
      timeSlotId: rate.timeSlotId,
      dayType: (rate.dayType as RadioDayType | null) ?? null,
      price: rate.price.toString(),
      effectiveFrom: formatDateOnly(rate.effectiveFrom),
      effectiveTo: rate.effectiveTo ? formatDateOnly(rate.effectiveTo) : null,
    })),
    surcharges: surcharges.map((surcharge) => ({
      code: surcharge.code,
      name: surcharge.name,
      percent: surcharge.percent.toString(),
    })),
    alcoholRules: station.alcoholRules.map((rule) => ({
      id: rule.id,
      stationId: rule.stationId,
      windowStart: prismaTimeToHHMM(rule.windowStart),
      windowEnd: prismaTimeToHHMM(rule.windowEnd),
      chargeAsSlotId: rule.chargeAsSlotId,
    })),
  };
}

// ==========================================
// Admin radio data
// ==========================================

export interface AdminRadioStationView {
  id: number;
  name: string;
  frequency: string | null;
  city: string | null;
  state: string | null;
  reachNote: string | null;
  logoUrl: string | null;
  isActive: boolean;
  categoryIds: number[];
}

export interface AdminRadioCategoryView {
  id: number;
  code: string;
  name: string;
  description: string | null;
  unitLabel: string | null;
  pricingMode: RadioPricingMode;
  sortOrder: number;
  isActive: boolean;
  options: Array<{
    id: number;
    code: string;
    label: string;
    valueFrom: number | null;
    valueTo: number | null;
    sortOrder: number;
  }>;
}

export interface AdminRadioTimeSlotView {
  id: number;
  code: string;
  name: string;
  dayType: RadioDayType;
  startTime: string;
  endTime: string;
  tierLabel: string | null;
  sortOrder: number;
}

export interface AdminRadioRateView {
  id: number;
  stationId: number;
  optionId: number;
  timeSlotId: number | null;
  dayType: RadioDayType | null;
  price: string;
  currency: string;
  effectiveFrom: string;
  effectiveTo: string | null;
  isActive: boolean;
}

export interface AdminRadioSurchargeView {
  id: number;
  code: string;
  name: string;
  percent: string;
  isActive: boolean;
}

export interface AdminRadioDiscountView {
  id: number;
  minAmount: string;
  maxAmount: string | null;
  percent: string;
}

export interface AdminRadioTaxView {
  code: string;
  percent: string;
}

export interface AdminRadioBookingSurchargeLine {
  code: string;
  name: string;
  percent: string;
  amount: string;
  amountMinor?: string;
}

export interface AdminRadioBookingView {
  id: string;
  campaignId: string;
  campaignNumber: string;
  campaignName: string;
  campaignStatus: string;
  advertiserName: string;
  advertiserEmail: string | null;
  stationId: number;
  stationName: string;
  stationFrequency: string | null;
  stationCity: string | null;
  categoryName: string;
  optionLabel: string;
  timeSlotName: string | null;
  airDate: string;
  airTime: string | null;
  quantity: number;
  isAlcoholic: boolean;
  status: string;
  rejectionReason: string | null;
  unitPrice: string;
  subtotal: string;
  surchargeTotal: string;
  discountPercent: string;
  discountAmount: string;
  vatPercent: string;
  vatAmount: string;
  levyPercent: string;
  levyAmount: string;
  grandTotal: string;
  currency: string;
  surcharges: AdminRadioBookingSurchargeLine[];
  slotWasAlcoholOverride: boolean;
  createdAt: string;
  approvedAt: string | null;
  paidAt: string | null;
  invoice: {
    id: string;
    invoiceNumber: string;
    amount: number;
    status: string;
  } | null;
  mediaAsset: {
    id: string;
    url: string;
    mime: string;
    bytes: number;
  } | null;
}

export interface AdminRadioData {
  stations: AdminRadioStationView[];
  categories: AdminRadioCategoryView[];
  timeSlots: AdminRadioTimeSlotView[];
  stationCategories: Array<{
    stationId: number;
    categoryId: number;
    isAvailable: boolean;
  }>;
  rates: AdminRadioRateView[];
  surcharges: AdminRadioSurchargeView[];
  discounts: AdminRadioDiscountView[];
  taxes: AdminRadioTaxView[];
  alcoholRules: Array<{
    id: number;
    stationId: number | null;
    windowStart: string;
    windowEnd: string;
    chargeAsSlotId: number;
    chargeAsSlotName: string;
  }>;
  bookings: AdminRadioBookingView[];
}

function parseSurchargesJson(value: string): AdminRadioBookingSurchargeLine[] {
  try {
    const parsed = JSON.parse(value);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is AdminRadioBookingSurchargeLine =>
        item &&
        typeof item === "object" &&
        typeof item.code === "string" &&
        typeof item.name === "string"
    );
  } catch {
    return [];
  }
}

export async function getAdminRadioData(): Promise<AdminRadioData> {
  const [
    stations,
    categories,
    timeSlots,
    stationCategories,
    rates,
    surcharges,
    discounts,
    taxes,
    alcoholRules,
    bookings,
  ] = await Promise.all([
    prisma.radioStation.findMany({ orderBy: [{ name: "asc" }] }),
    prisma.adCategory.findMany({
      include: { options: { orderBy: [{ sortOrder: "asc" }, { id: "asc" }] } },
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    }),
    prisma.timeSlot.findMany({ orderBy: [{ sortOrder: "asc" }, { id: "asc" }] }),
    prisma.stationCategory.findMany(),
    prisma.adRate.findMany({
      where: { isActive: true },
      orderBy: [{ effectiveFrom: "desc" }, { id: "desc" }],
    }),
    prisma.surcharge.findMany({ orderBy: [{ code: "asc" }] }),
    prisma.volumeDiscount.findMany({ orderBy: [{ minAmount: "asc" }] }),
    prisma.taxSetting.findMany({ orderBy: [{ code: "asc" }] }),
    prisma.alcoholRule.findMany({
      include: { chargeAsSlot: { select: { name: true } } },
      orderBy: [{ id: "asc" }],
    }),
    prisma.radioBooking.findMany({
      include: {
        station: { select: { name: true, frequency: true, city: true } },
        category: { select: { name: true } },
        option: { select: { label: true } },
        timeSlot: { select: { name: true } },
        mediaAsset: { select: { id: true, url: true, mime: true, bytes: true } },
        campaign: {
          include: {
            client: { select: { name: true } },
            user: { select: { name: true, email: true } },
            invoices: { orderBy: { createdAt: "desc" }, take: 1 },
          },
        },
      },
      orderBy: [{ createdAt: "desc" }],
      take: 250,
    }),
  ]);

  const stationCategoriesByStation = new Map<number, number[]>();
  for (const row of stationCategories) {
    if (!row.isAvailable) continue;
    const list = stationCategoriesByStation.get(row.stationId) || [];
    list.push(row.categoryId);
    stationCategoriesByStation.set(row.stationId, list);
  }

  return {
    stations: stations.map((station) => ({
      id: station.id,
      name: station.name,
      frequency: station.frequency,
      city: station.city,
      state: station.state ?? null,
      reachNote: station.reachNote,
      logoUrl: station.logoUrl ?? null,
      isActive: station.isActive,
      categoryIds: stationCategoriesByStation.get(station.id) || [],
    })),
    categories: categories.map((category) => ({
      id: category.id,
      code: category.code,
      name: category.name,
      description: category.description ?? null,
      unitLabel: category.unitLabel,
      pricingMode: category.pricingMode as RadioPricingMode,
      sortOrder: category.sortOrder,
      isActive: category.isActive,
      options: category.options.map((option) => ({
        id: option.id,
        code: option.code,
        label: option.label,
        valueFrom: option.valueFrom,
        valueTo: option.valueTo,
        sortOrder: option.sortOrder,
      })),
    })),
    timeSlots: timeSlots.map((slot) => ({
      id: slot.id,
      code: slot.code,
      name: slot.name,
      dayType: slot.dayType as RadioDayType,
      startTime: prismaTimeToHHMM(slot.startTime),
      endTime: prismaTimeToHHMM(slot.endTime),
      tierLabel: slot.tierLabel,
      sortOrder: slot.sortOrder,
    })),
    stationCategories: stationCategories.map((row) => ({
      stationId: row.stationId,
      categoryId: row.categoryId,
      isAvailable: row.isAvailable,
    })),
    rates: rates.map((rate) => ({
      id: rate.id,
      stationId: rate.stationId,
      optionId: rate.optionId,
      timeSlotId: rate.timeSlotId,
      dayType: (rate.dayType as RadioDayType | null) ?? null,
      price: rate.price.toString(),
      currency: rate.currency,
      effectiveFrom: formatDateOnly(rate.effectiveFrom),
      effectiveTo: rate.effectiveTo ? formatDateOnly(rate.effectiveTo) : null,
      isActive: rate.isActive,
    })),
    surcharges: surcharges.map((row) => ({
      id: row.id,
      code: row.code,
      name: row.name,
      percent: row.percent.toString(),
      isActive: row.isActive,
    })),
    discounts: discounts.map((row) => ({
      id: row.id,
      minAmount: row.minAmount.toString(),
      maxAmount: row.maxAmount === null ? null : row.maxAmount.toString(),
      percent: row.percent.toString(),
    })),
    taxes: taxes.map((row) => ({ code: row.code, percent: row.percent.toString() })),
    alcoholRules: alcoholRules.map((rule) => ({
      id: rule.id,
      stationId: rule.stationId,
      windowStart: formatTimeHHMM(prismaTimeToHHMM(rule.windowStart)),
      windowEnd: formatTimeHHMM(prismaTimeToHHMM(rule.windowEnd)),
      chargeAsSlotId: rule.chargeAsSlotId,
      chargeAsSlotName: rule.chargeAsSlot.name,
    })),
    bookings: bookings.map((booking) => {
      const latestInvoice = booking.campaign.invoices[0] ?? null;
      return {
        id: booking.id,
        campaignId: booking.campaignId,
        campaignNumber: booking.campaign.campaignNumber,
        campaignName: booking.campaign.name,
        campaignStatus: booking.campaign.status,
        advertiserName:
          booking.campaign.client?.name ||
          booking.campaign.user?.name ||
          "Advertiser",
        advertiserEmail: booking.campaign.user?.email ?? null,
        stationId: booking.stationId,
        stationName: booking.station.name,
        stationFrequency: booking.station.frequency,
        stationCity: booking.station.city,
        categoryName: booking.category.name,
        optionLabel: booking.option.label,
        timeSlotName: booking.timeSlot?.name ?? null,
        airDate: formatDateOnly(booking.airDate),
        airTime: booking.airTime ?? null,
        quantity: booking.quantity,
        isAlcoholic: booking.isAlcoholic,
        status: booking.status,
        rejectionReason: booking.rejectionReason,
        unitPrice: booking.unitPrice.toString(),
        subtotal: booking.subtotal.toString(),
        surchargeTotal: booking.surchargeTotal.toString(),
        discountPercent: booking.discountPercent.toString(),
        discountAmount: booking.discountAmount.toString(),
        vatPercent: booking.vatPercent.toString(),
        vatAmount: booking.vatAmount.toString(),
        levyPercent: booking.levyPercent.toString(),
        levyAmount: booking.levyAmount.toString(),
        grandTotal: booking.grandTotal.toString(),
        currency: booking.currency,
        surcharges: parseSurchargesJson(booking.surchargesJson),
        slotWasAlcoholOverride: booking.slotWasAlcoholOverride,
        createdAt: booking.createdAt.toISOString(),
        approvedAt: booking.approvedAt ? booking.approvedAt.toISOString() : null,
        paidAt: booking.paidAt ? booking.paidAt.toISOString() : null,
        invoice: latestInvoice
          ? {
              id: latestInvoice.id,
              invoiceNumber: latestInvoice.invoiceNumber,
              amount: latestInvoice.amount,
              status: latestInvoice.status,
            }
          : null,
        mediaAsset: booking.mediaAsset
          ? {
              id: booking.mediaAsset.id,
              url: booking.mediaAsset.url,
              mime: booking.mediaAsset.mime,
              bytes: booking.mediaAsset.bytes,
            }
          : null,
      };
    }),
  };
}

export async function getRadioBookingByCampaignId(campaignId: string) {
  return prisma.radioBooking.findUnique({ where: { campaignId } });
}
