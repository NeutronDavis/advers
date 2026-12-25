import type { Prisma, PrismaClient } from "@prisma/client";
import {
  calculateRadioQuote,
  dayTypeForDate,
  formatDateOnly,
  formatTimeHHMM,
  parseDateOnly,
  resolveRadioSlot,
  selectEffectiveRadioRate,
  type RadioAlcoholRuleDefinition,
  type RadioDayType,
  type RadioPricingMode,
  type RadioQuoteResult,
  type RadioRateDefinition,
  type RadioTimeSlotDefinition,
} from "@/lib/radio-pricing";
import {
  radioQuoteSchema,
  type RadioQuoteInput,
} from "@/lib/validations/radio";

type DbClient = PrismaClient | Prisma.TransactionClient;

export class RadioPricingError extends Error {
  code: string;
  status: number;

  constructor(message: string, code = "RADIO_PRICING_ERROR", status = 400) {
    super(message);
    this.name = "RadioPricingError";
    this.code = code;
    this.status = status;
  }
}

export interface RadioQuoteContext {
  station: {
    id: number;
    name: string;
    frequency: string | null;
    city: string | null;
    reachNote: string | null;
  };
  category: {
    id: number;
    code: string;
    name: string;
    pricingMode: RadioPricingMode;
    unitLabel: string | null;
  };
  option: {
    id: number;
    code: string;
    label: string;
  };
  timeSlot: {
    id: number;
    code: string;
    name: string;
    dayType: RadioDayType;
    startTime: string;
    endTime: string;
    tierLabel: string | null;
  } | null;
  dayType: RadioDayType | null;
  isFlat: boolean;
  isFlatByDay: boolean;
}

export interface PricedRadioAd {
  quote: RadioQuoteResult;
  context: RadioQuoteContext;
}

export function prismaTimeToHHMM(value: Date): string {
  const hours = value.getUTCHours();
  const minutes = value.getUTCMinutes();
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

export function prismaDateToDateOnly(value: Date): string {
  return formatDateOnly(value);
}

export function timeStringToPrismaDate(value: string): Date {
  const [hours, minutes] = formatTimeHHMM(value).split(":").map(Number);
  return new Date(Date.UTC(1970, 0, 1, hours, minutes, 0, 0));
}

/**
 * Resolves a full radio quote from live database tables.
 * Never trusts client-side prices and never hardcodes rates/fees.
 */
export async function priceRadioAd(
  db: DbClient,
  rawInput: RadioQuoteInput
): Promise<PricedRadioAd> {
  const parsed = radioQuoteSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new RadioPricingError(
      parsed.error.issues[0]?.message || "Invalid quote request.",
      "VALIDATION_ERROR",
      400
    );
  }
  const input = parsed.data;

  const station = await db.radioStation.findUnique({
    where: { id: input.station_id },
  });
  if (!station || !station.isActive) {
    throw new RadioPricingError(
      "The selected radio station is not available.",
      "STATION_UNAVAILABLE",
      404
    );
  }

  const option = await db.adCategoryOption.findUnique({
    where: { id: input.option_id },
    include: { category: true },
  });
  if (!option) {
    throw new RadioPricingError(
      "The selected advert option does not exist.",
      "OPTION_UNAVAILABLE",
      404
    );
  }

  const category = option.category;
  if (!category.isActive) {
    throw new RadioPricingError(
      "The selected advert category is not active.",
      "CATEGORY_UNAVAILABLE",
      404
    );
  }

  const stationCategory = await db.stationCategory.findUnique({
    where: {
      stationId_categoryId: {
        stationId: station.id,
        categoryId: category.id,
      },
    },
  });
  if (!stationCategory?.isAvailable) {
    throw new RadioPricingError(
      "This advert category is not available on the selected station.",
      "CATEGORY_UNAVAILABLE",
      404
    );
  }

  const pricingMode = category.pricingMode as RadioPricingMode;
  const isFlat = pricingMode === "FLAT" || pricingMode === "FLAT_BY_DAY";
  const isFlatByDay = pricingMode === "FLAT_BY_DAY";
  let resolvedSlot:
    | {
        slot: RadioTimeSlotDefinition;
        alcoholOverride: boolean;
      }
    | null = null;

  if (!isFlat) {
    const [timeSlots, alcoholRules] = await Promise.all([
      db.timeSlot.findMany({ orderBy: [{ sortOrder: "asc" }, { id: "asc" }] }),
      db.alcoholRule.findMany({
        where: {
          OR: [{ stationId: null }, { stationId: station.id }],
        },
      }),
    ]);

    const slotDefinitions: RadioTimeSlotDefinition[] = timeSlots.map((slot) => ({
      id: slot.id,
      code: slot.code,
      name: slot.name,
      dayType: slot.dayType as RadioDayType,
      startTime: prismaTimeToHHMM(slot.startTime),
      endTime: prismaTimeToHHMM(slot.endTime),
      tierLabel: slot.tierLabel,
      sortOrder: slot.sortOrder,
    }));

    const alcoholDefinitions: RadioAlcoholRuleDefinition[] = alcoholRules.map(
      (rule) => ({
        id: rule.id,
        stationId: rule.stationId,
        windowStart: prismaTimeToHHMM(rule.windowStart),
        windowEnd: prismaTimeToHHMM(rule.windowEnd),
        chargeAsSlotId: rule.chargeAsSlotId,
      })
    );

    resolvedSlot = resolveRadioSlot({
      stationId: station.id,
      airDate: input.air_date,
      airTime: input.air_time,
      isAlcoholic: input.is_alcoholic,
      timeSlots: slotDefinitions,
      alcoholRules: alcoholDefinitions,
    });

    if (!resolvedSlot) {
      throw new RadioPricingError(
        "No time slot matches the selected air date and air time.",
        "SLOT_UNAVAILABLE",
        409
      );
    }
  }

  const airDate = parseDateOnly(input.air_date);
  const effectiveFromFilter = { lte: airDate };
  const effectiveToFilter = { OR: [{ effectiveTo: null }, { effectiveTo: { gte: airDate } }] };
  const billingDayType: RadioDayType | null = isFlatByDay
    ? dayTypeForDate(input.air_date)
    : resolvedSlot?.slot.dayType ?? null;

  const rates = await db.adRate.findMany({
    where: {
      stationId: station.id,
      optionId: option.id,
      isActive: true,
      timeSlotId: isFlat ? null : resolvedSlot!.slot.id,
      ...(isFlatByDay
        ? { OR: [{ dayType: billingDayType! }, { dayType: null }] }
        : { dayType: null }),
      effectiveFrom: effectiveFromFilter,
      AND: [effectiveToFilter],
    },
    orderBy: [{ effectiveFrom: "desc" }, { id: "desc" }],
  });

  const rateDefinitions: RadioRateDefinition[] = rates.map((rate) => ({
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
  }));

  const effectiveRate = selectEffectiveRadioRate({
    stationId: station.id,
    optionId: option.id,
    timeSlotId: isFlat ? null : resolvedSlot!.slot.id,
    dayType: isFlatByDay ? billingDayType : null,
    airDate: input.air_date,
    rates: rateDefinitions,
  });
  if (!effectiveRate) {
    throw new RadioPricingError(
      isFlatByDay
        ? `This advert option has no active ${
            billingDayType === "WEEKEND" ? "weekend" : "weekday"
          } rate on the selected date.`
        : isFlat
          ? "This flat advert option has no active rate on the selected date."
          : "This time slot has no active rate for the selected option and date.",
      "SLOT_UNAVAILABLE",
      409
    );
  }

  const uniqueCodes = Array.from(new Set(input.surcharge_codes));
  const surchargeRows = uniqueCodes.length
    ? await db.surcharge.findMany({
        where: { code: { in: uniqueCodes }, isActive: true },
      })
    : [];
  const surchargeByCode = new Map(surchargeRows.map((row) => [row.code, row]));
  for (const code of uniqueCodes) {
    if (!surchargeByCode.has(code)) {
      throw new RadioPricingError(
        `Surcharge "${code}" is not available.`,
        "SURCHARGE_UNAVAILABLE",
        400
      );
    }
  }
  const surcharges = uniqueCodes.map((code) => {
    const row = surchargeByCode.get(code)!;
    return { code: row.code, name: row.name, percent: row.percent.toString() };
  });

  const [discountRows, taxRows] = await Promise.all([
    db.volumeDiscount.findMany({ orderBy: [{ minAmount: "asc" }, { id: "asc" }] }),
    db.taxSetting.findMany({ where: { code: { in: ["VAT", "NBC_LEVY"] } } }),
  ]);

  const taxMap = new Map(taxRows.map((row) => [row.code, row.percent.toString()]));
  if (!taxMap.has("VAT") || !taxMap.has("NBC_LEVY")) {
    throw new RadioPricingError(
      "Tax settings are incomplete (VAT and NBC levy must be configured).",
      "TAX_CONFIG_MISSING",
      500
    );
  }

  const quote = calculateRadioQuote({
    unitPrice: effectiveRate.price,
    quantity: input.quantity,
    surcharges,
    volumeDiscounts: discountRows.map((row) => ({
      id: row.id,
      minAmount: row.minAmount.toString(),
      maxAmount: row.maxAmount === null ? null : row.maxAmount.toString(),
      percent: row.percent.toString(),
    })),
    taxes: taxRows.map((row) => ({
      code: row.code,
      percent: row.percent.toString(),
    })),
    effectiveRate,
    resolvedSlot,
    dayType: billingDayType,
  });

  return {
    quote,
    context: {
      station: {
        id: station.id,
        name: station.name,
        frequency: station.frequency,
        city: station.city,
        reachNote: station.reachNote,
      },
      category: {
        id: category.id,
        code: category.code,
        name: category.name,
        pricingMode,
        unitLabel: category.unitLabel,
      },
      option: {
        id: option.id,
        code: option.code,
        label: option.label,
      },
      timeSlot: resolvedSlot
        ? {
            id: resolvedSlot.slot.id,
            code: resolvedSlot.slot.code,
            name: resolvedSlot.slot.name,
            dayType: resolvedSlot.slot.dayType,
            startTime: resolvedSlot.slot.startTime,
            endTime: resolvedSlot.slot.endTime,
            tierLabel: resolvedSlot.slot.tierLabel ?? null,
          }
        : null,
      dayType: billingDayType,
      isFlat,
      isFlatByDay,
    },
  };
}
