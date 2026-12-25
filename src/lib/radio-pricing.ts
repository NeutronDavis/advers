/**
 * Pure radio adverts pricing and time-slot helpers.
 *
 * All money and percentage calculations are exact scaled-integer operations:
 * - money values are stored/scaled in kobo (2 decimal places)
 * - percentages are stored/scaled in basis points where 100% = 10000
 *
 * No rate, slot, surcharge, discount or tax value is hardcoded here; callers
 * must load them from the database and pass them in.
 */

export type RadioDayType = "WEEKDAY" | "WEEKEND";
export type RadioPricingMode = "TIMED" | "FLAT" | "FLAT_BY_DAY";

export interface RadioTimeSlotDefinition {
  id: number;
  code: string;
  name: string;
  dayType: RadioDayType;
  /** HH:MM or HH:MM:SS */
  startTime: string;
  /** HH:MM or HH:MM:SS */
  endTime: string;
  tierLabel?: string | null;
  sortOrder?: number;
}

export interface RadioAlcoholRuleDefinition {
  id: number;
  stationId: number | null;
  windowStart: string;
  windowEnd: string;
  chargeAsSlotId: number;
}

export interface RadioRateDefinition {
  id: number;
  stationId: number;
  optionId: number;
  timeSlotId: number | null;
  dayType?: RadioDayType | null;
  price: string | number;
  currency?: string;
  effectiveFrom: string | Date;
  effectiveTo: string | Date | null;
  isActive: boolean;
}

export interface RadioSurchargeDefinition {
  code: string;
  name: string;
  percent: string | number;
}

export interface RadioVolumeDiscountDefinition {
  id?: number;
  minAmount: string | number;
  maxAmount: string | number | null;
  percent: string | number;
}

export interface RadioTaxDefinition {
  code: string;
  percent: string | number;
}

export interface ResolvedRadioSlot {
  slot: RadioTimeSlotDefinition;
  alcoholOverride: boolean;
}

export interface RadioQuoteSurchargeLine {
  code: string;
  name: string;
  percent: string;
  amount: string;
  amountMinor: string;
}

export interface RadioQuoteTaxLine {
  code: string;
  percent: string;
  amount: string;
  amountMinor: string;
}

export interface RadioQuoteResult {
  currency: "NGN";
  unitPrice: string;
  unitPriceMinor: string;
  quantity: number;
  subtotal: string;
  subtotalMinor: string;
  resolvedSlot: {
    id: number;
    code: string;
    name: string;
    dayType: RadioDayType;
    startTime: string;
    endTime: string;
    alcoholOverride: boolean;
  } | null;
  dayType: RadioDayType | null;
  surcharges: RadioQuoteSurchargeLine[];
  surchargeTotal: string;
  surchargeTotalMinor: string;
  discount: {
    percent: string;
    amount: string;
    amountMinor: string;
    minAmount: string | null;
    maxAmount: string | null;
  };
  totalBeforeTax: string;
  totalBeforeTaxMinor: string;
  vat: {
    percent: string;
    amount: string;
    amountMinor: string;
  };
  levy: {
    percent: string;
    amount: string;
    amountMinor: string;
  };
  grandTotal: string;
  grandTotalMinor: string;
  effectiveRate: {
    id: number;
    price: string;
    effectiveFrom: string;
    effectiveTo: string | null;
    timeSlotId: number | null;
    dayType: RadioDayType | null;
  };
}

const PERCENT_SCALE = BigInt(10000);
const MONEY_SCALE = BigInt(100); // 2 decimal places (kobo)

/** Parses an HH:MM (or HH:MM:SS) time string into minutes since midnight. */
export function parseTimeMinutes(value: string): number {
  const match = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(value.trim());
  if (!match) {
    throw new Error(`Invalid time value: ${value}`);
  }
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
    throw new Error(`Invalid time value: ${value}`);
  }
  return hours * 60 + minutes;
}

/** Normalizes HH:MM:SS to HH:MM for UI and date/time inputs. */
export function formatTimeHHMM(value: string): string {
  const total = parseTimeMinutes(value);
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

/** Returns ISO day of week: Monday=1 ... Sunday=7. */
export function isoDayOfWeek(airDate: string | Date): number {
  const date = parseDateOnly(airDate);
  const day = date.getUTCDay();
  return day === 0 ? 7 : day;
}

export function dayTypeForDate(airDate: string | Date): RadioDayType {
  return isoDayOfWeek(airDate) >= 6 ? "WEEKEND" : "WEEKDAY";
}

export function parseDateOnly(value: string | Date): Date {
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) throw new Error("Invalid date.");
    return new Date(
      Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate())
    );
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value.trim());
  if (!match) throw new Error(`Invalid date: ${value}`);
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new Error(`Invalid date: ${value}`);
  }
  return date;
}

export function formatDateOnly(value: string | Date): string {
  const date = parseDateOnly(value);
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(
    2,
    "0"
  )}-${String(date.getUTCDate()).padStart(2, "0")}`;
}

function isWithinInclusiveWindow(
  minutes: number,
  windowStart: number,
  windowEnd: number
): boolean {
  if (windowStart <= windowEnd) {
    return minutes >= windowStart && minutes <= windowEnd;
  }
  return minutes >= windowStart || minutes <= windowEnd;
}

function isWithinSlotWindow(
  minutes: number,
  startMinutes: number,
  endMinutes: number,
  dayType: RadioDayType
): boolean {
  // SQL seeds WEEKEND as 00:00-23:59; treat that as the full day through 23:59.
  const effectiveEnd =
    dayType === "WEEKEND" && endMinutes === 23 * 60 + 59
      ? 24 * 60
      : endMinutes;

  if (startMinutes <= effectiveEnd) {
    return minutes >= startMinutes && minutes < effectiveEnd;
  }
  // Crosses midnight (e.g. NIGHT 22:00-05:00).
  return minutes >= startMinutes || minutes < effectiveEnd;
}

/**
 * Resolves the time slot for an air date/time.
 * The alcohol rule is applied before normal slot resolution.
 */
export function resolveRadioSlot(input: {
  stationId: number;
  airDate: string | Date;
  airTime: string;
  isAlcoholic: boolean;
  timeSlots: RadioTimeSlotDefinition[];
  alcoholRules: RadioAlcoholRuleDefinition[];
}): ResolvedRadioSlot | null {
  const minutes = parseTimeMinutes(input.airTime);
  const isoDay = isoDayOfWeek(input.airDate);

  if (input.isAlcoholic && isoDay <= 5) {
    const matchingRule = input.alcoholRules.find((rule) => {
      if (rule.stationId !== null && rule.stationId !== input.stationId) {
        return false;
      }
      const start = parseTimeMinutes(rule.windowStart);
      const end = parseTimeMinutes(rule.windowEnd);
      return isWithinInclusiveWindow(minutes, start, end);
    });
    if (matchingRule) {
      const slot = input.timeSlots.find(
        (item) => item.id === matchingRule.chargeAsSlotId
      );
      if (slot) return { slot, alcoholOverride: true };
      return null;
    }
  }

  const dayType = isoDay >= 6 ? "WEEKEND" : "WEEKDAY";
  const candidates = input.timeSlots
    .filter((slot) => slot.dayType === dayType)
    .slice()
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));

  for (const slot of candidates) {
    const start = parseTimeMinutes(slot.startTime);
    const end = parseTimeMinutes(slot.endTime);
    if (isWithinSlotWindow(minutes, start, end, dayType)) {
      return { slot, alcoholOverride: false };
    }
  }

  return null;
}

/**
 * Selects the currently effective active rate row for a station/option/slot.
 * A row with timeSlotId = NULL is the flat rate.
 */
export function selectEffectiveRadioRate(input: {
  stationId: number;
  optionId: number;
  timeSlotId: number | null;
  dayType?: RadioDayType | null;
  airDate: string | Date;
  rates: RadioRateDefinition[];
}): RadioRateDefinition | null {
  const airDate = formatDateOnly(input.airDate);
  const requestedDayType = input.dayType ?? null;
  const matching = input.rates.filter((rate) => {
    if (!rate.isActive) return false;
    if (rate.stationId !== input.stationId) return false;
    if (rate.optionId !== input.optionId) return false;
    if (rate.timeSlotId !== input.timeSlotId) return false;

    const rateDayType = rate.dayType ?? null;
    if (requestedDayType === null) {
      if (rateDayType !== null) return false;
    } else if (rateDayType !== requestedDayType && rateDayType !== null) {
      // Legacy flat rates (dayType = null) remain a fallback until a
      // day-specific rate exists for the requested day type.
      return false;
    }

    const from = formatDateOnly(rate.effectiveFrom);
    if (from > airDate) return false;
    if (rate.effectiveTo && formatDateOnly(rate.effectiveTo) < airDate) {
      return false;
    }
    return true;
  });

  matching.sort((a, b) => {
    if (requestedDayType !== null) {
      const aSpecific = a.dayType === requestedDayType ? 1 : 0;
      const bSpecific = b.dayType === requestedDayType ? 1 : 0;
      if (aSpecific !== bSpecific) return bSpecific - aSpecific;
    }
    const fromDiff =
      formatDateOnly(b.effectiveFrom).localeCompare(formatDateOnly(a.effectiveFrom));
    if (fromDiff !== 0) return fromDiff;
    return b.id - a.id;
  });

  return matching[0] ?? null;
}

/** Parses a non-negative decimal value into scaled BigInt units. */
export function decimalToScaled(
  value: string | number,
  decimals = 2
): bigint {
  const raw =
    typeof value === "number" ? value.toString() : value.trim().replace(/,/g, "");
  if (!/^-?\d+(?:\.\d+)?$/.test(raw)) {
    throw new Error(`Invalid decimal value: ${String(value)}`);
  }
  const negative = raw.startsWith("-");
  const unsigned = raw.replace(/^[+-]/, "");
  const [whole, fraction = ""] = unsigned.split(".");
  if (fraction.length > decimals) {
    const trimmed = fraction.slice(decimals);
    if (/[1-9]/.test(trimmed)) {
      throw new Error(
        `Too many decimal places for value ${String(value)} (max ${decimals}).`
      );
    }
  }
  const padded = (fraction + "0".repeat(decimals)).slice(0, decimals);
  const scale = BigInt(10) ** BigInt(decimals);
  const amount = BigInt(whole || "0") * scale + BigInt(padded || "0");
  return negative ? -amount : amount;
}

/** Parses a percentage into basis points: 7.5% -> 750, 100% -> 10000. */
export function percentToBasisPoints(value: string | number): bigint {
  return decimalToScaled(value, 2);
}

export function moneyToMinor(value: string | number): bigint {
  return decimalToScaled(value, 2);
}

export function minorToDecimalString(minor: bigint, decimals = 2): string {
  const scale = BigInt(10) ** BigInt(decimals);
  const negative = minor < BigInt(0);
  const abs = negative ? -minor : minor;
  const whole = abs / scale;
  const fraction = (abs % scale).toString().padStart(decimals, "0");
  return `${negative ? "-" : ""}${whole}.${fraction}`;
}

export function minorToMoneyString(minor: bigint): string {
  return minorToDecimalString(minor, 2);
}

export function percentFromBasisPoints(bp: bigint): string {
  return minorToDecimalString(bp, 2);
}

function applyPercentHalfUp(amountMinor: bigint, percentBp: bigint): bigint {
  if (percentBp === BigInt(0)) return BigInt(0);
  const product = amountMinor * percentBp;
  // Non-negative financial values: add half divisor for half-up rounding.
  if (product >= BigInt(0)) {
    return (product + PERCENT_SCALE / BigInt(2)) / PERCENT_SCALE;
  }
  return -((-product + PERCENT_SCALE / BigInt(2)) / PERCENT_SCALE);
}

/** Selects the volume discount matching a post-surcharge total. */
export function selectVolumeDiscount(
  totalMinor: bigint,
  discounts: RadioVolumeDiscountDefinition[]
): RadioVolumeDiscountDefinition | null {
  const matching = discounts.filter((discount) => {
    const min = moneyToMinor(discount.minAmount);
    const max =
      discount.maxAmount === null ? null : moneyToMinor(discount.maxAmount);
    if (totalMinor < min) return false;
    if (max !== null && totalMinor > max) return false;
    return true;
  });

  // Overlapping boundaries: highest min_amount wins (e.g. 150,000 -> 1.5% tier).
  matching.sort((a, b) => {
    const diff = moneyToMinor(b.minAmount) - moneyToMinor(a.minAmount);
    return diff > BigInt(0) ? 1 : diff < BigInt(0) ? -1 : 0;
  });
  return matching[0] ?? null;
}

export function calculateRadioQuote(input: {
  unitPrice: string | number;
  quantity: number;
  surcharges: RadioSurchargeDefinition[];
  volumeDiscounts: RadioVolumeDiscountDefinition[];
  taxes: RadioTaxDefinition[];
  effectiveRate: RadioRateDefinition;
  resolvedSlot: ResolvedRadioSlot | null;
  dayType?: RadioDayType | null;
}): RadioQuoteResult {
  if (!Number.isInteger(input.quantity) || input.quantity < 1) {
    throw new Error("Quantity must be a positive whole number.");
  }

  const unitPriceMinor = moneyToMinor(input.unitPrice);
  if (unitPriceMinor < BigInt(0)) throw new Error("Unit price cannot be negative.");

  const subtotalMinor = unitPriceMinor * BigInt(input.quantity);

  let surchargeTotalMinor = BigInt(0);
  const surchargeLines = input.surcharges.map((surcharge) => {
    const percentBp = percentToBasisPoints(surcharge.percent);
    const amountMinor = applyPercentHalfUp(subtotalMinor, percentBp);
    surchargeTotalMinor += amountMinor;
    return {
      code: surcharge.code,
      name: surcharge.name,
      percent: percentFromBasisPoints(percentBp),
      amount: minorToMoneyString(amountMinor),
      amountMinor: amountMinor.toString(),
    };
  });

  const totalAfterSurchargesMinor = subtotalMinor + surchargeTotalMinor;
  const discount = selectVolumeDiscount(
    totalAfterSurchargesMinor,
    input.volumeDiscounts
  );
  const discountBp = discount
    ? percentToBasisPoints(discount.percent)
    : BigInt(0);
  const discountAmountMinor = applyPercentHalfUp(
    totalAfterSurchargesMinor,
    discountBp
  );
  const totalBeforeTaxMinor = totalAfterSurchargesMinor - discountAmountMinor;

  const vatSetting = input.taxes.find((tax) => tax.code === "VAT");
  const levySetting = input.taxes.find((tax) => tax.code === "NBC_LEVY");
  const vatBp = vatSetting ? percentToBasisPoints(vatSetting.percent) : BigInt(0);
  const levyBp = levySetting ? percentToBasisPoints(levySetting.percent) : BigInt(0);
  const vatMinor = applyPercentHalfUp(totalBeforeTaxMinor, vatBp);
  const levyMinor = applyPercentHalfUp(totalBeforeTaxMinor, levyBp);
  const grandTotalMinor = totalBeforeTaxMinor + vatMinor + levyMinor;

  return {
    currency: "NGN",
    unitPrice: minorToMoneyString(unitPriceMinor),
    unitPriceMinor: unitPriceMinor.toString(),
    quantity: input.quantity,
    subtotal: minorToMoneyString(subtotalMinor),
    subtotalMinor: subtotalMinor.toString(),
    resolvedSlot: input.resolvedSlot
      ? {
          id: input.resolvedSlot.slot.id,
          code: input.resolvedSlot.slot.code,
          name: input.resolvedSlot.slot.name,
          dayType: input.resolvedSlot.slot.dayType,
          startTime: formatTimeHHMM(input.resolvedSlot.slot.startTime),
          endTime: formatTimeHHMM(input.resolvedSlot.slot.endTime),
          alcoholOverride: input.resolvedSlot.alcoholOverride,
        }
      : null,
    dayType:
      input.dayType ??
      input.effectiveRate.dayType ??
      input.resolvedSlot?.slot.dayType ??
      null,
    surcharges: surchargeLines,
    surchargeTotal: minorToMoneyString(surchargeTotalMinor),
    surchargeTotalMinor: surchargeTotalMinor.toString(),
    discount: {
      percent: percentFromBasisPoints(discountBp),
      amount: minorToMoneyString(discountAmountMinor),
      amountMinor: discountAmountMinor.toString(),
      minAmount: discount ? minorToMoneyString(moneyToMinor(discount.minAmount)) : null,
      maxAmount:
        discount && discount.maxAmount !== null
          ? minorToMoneyString(moneyToMinor(discount.maxAmount))
          : null,
    },
    totalBeforeTax: minorToMoneyString(totalBeforeTaxMinor),
    totalBeforeTaxMinor: totalBeforeTaxMinor.toString(),
    vat: {
      percent: percentFromBasisPoints(vatBp),
      amount: minorToMoneyString(vatMinor),
      amountMinor: vatMinor.toString(),
    },
    levy: {
      percent: percentFromBasisPoints(levyBp),
      amount: minorToMoneyString(levyMinor),
      amountMinor: levyMinor.toString(),
    },
    grandTotal: minorToMoneyString(grandTotalMinor),
    grandTotalMinor: grandTotalMinor.toString(),
    effectiveRate: {
      id: input.effectiveRate.id,
      price: minorToMoneyString(unitPriceMinor),
      effectiveFrom: formatDateOnly(input.effectiveRate.effectiveFrom),
      effectiveTo: input.effectiveRate.effectiveTo
        ? formatDateOnly(input.effectiveRate.effectiveTo)
        : null,
      timeSlotId: input.effectiveRate.timeSlotId,
      dayType: input.effectiveRate.dayType ?? null,
    },
  };
}
