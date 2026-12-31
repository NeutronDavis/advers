import type { ChannelSpecField } from "@/lib/channel-specs";

export type BillboardBillingUnit = "per_day" | "per_week" | "per_month";

export const BILLBOARD_BILLING_UNITS: BillboardBillingUnit[] = [
  "per_day",
  "per_week",
  "per_month",
];

export interface BillboardPeriodMeta {
  unitType: BillboardBillingUnit;
  unitPriceLabel: string;
  quantityLabel: string;
  singular: string;
  plural: string;
  maxQuantity: number;
}

export interface BillboardQuote {
  valid: true;
  quantity: number;
  unitType: BillboardBillingUnit;
  ratePerUnit: number;
  total: number;
  duration: string;
}

export interface BillboardQuoteError {
  valid: false;
  error: string;
}

const PERIOD_META: Record<BillboardBillingUnit, BillboardPeriodMeta> = {
  per_day: {
    unitType: "per_day",
    unitPriceLabel: "per day",
    quantityLabel: "Number of days",
    singular: "day",
    plural: "days",
    maxQuantity: 365,
  },
  per_week: {
    unitType: "per_week",
    unitPriceLabel: "per week",
    quantityLabel: "Number of weeks",
    singular: "week",
    plural: "weeks",
    maxQuantity: 52,
  },
  per_month: {
    unitType: "per_month",
    unitPriceLabel: "per month",
    quantityLabel: "Number of months",
    singular: "month",
    plural: "months",
    maxQuantity: 24,
  },
};

export function isBillboardBillingUnit(
  value: string
): value is BillboardBillingUnit {
  return (BILLBOARD_BILLING_UNITS as string[]).includes(value);
}

export function getBillboardPeriodMeta(
  unitType: string
): BillboardPeriodMeta | null {
  return isBillboardBillingUnit(unitType) ? PERIOD_META[unitType] : null;
}

export function billboardDurationLabel(
  unitType: string,
  quantity: number
): string {
  const meta = getBillboardPeriodMeta(unitType);
  if (!meta) return `${quantity} × ${unitType.replace(/_/g, " ")}`;
  return `${quantity} ${quantity === 1 ? meta.singular : meta.plural}`;
}

export function calculateBillboardTotal(
  ratePerUnit: number,
  quantity: number
): number {
  if (!Number.isFinite(ratePerUnit) || ratePerUnit < 0) return 0;
  if (!Number.isInteger(quantity) || quantity < 1) return 0;
  const total = Math.round(ratePerUnit) * quantity;
  return Number.isSafeInteger(total) ? total : 0;
}

export function validateBillboardQuote(input: {
  unitType: string;
  ratePerUnit: number;
  quantity: unknown;
}): BillboardQuote | BillboardQuoteError {
  const meta = getBillboardPeriodMeta(input.unitType);
  if (!meta) {
    return {
      valid: false,
      error: "This billboard does not have a supported billing period.",
    };
  }
  const quantity = Number(input.quantity);
  if (!Number.isInteger(quantity) || quantity < 1) {
    return {
      valid: false,
      error: `Enter a valid number of ${meta.plural}.`,
    };
  }
  if (quantity > meta.maxQuantity) {
    return {
      valid: false,
      error: `The maximum booking duration is ${meta.maxQuantity} ${meta.plural}.`,
    };
  }
  if (!Number.isFinite(input.ratePerUnit) || input.ratePerUnit < 0) {
    return {
      valid: false,
      error: "This billboard does not have a valid rate.",
    };
  }
  const total = calculateBillboardTotal(input.ratePerUnit, quantity);
  if (total <= 0) {
    return {
      valid: false,
      error: "The billboard total could not be calculated.",
    };
  }
  return {
    valid: true,
    quantity,
    unitType: meta.unitType,
    ratePerUnit: Math.round(input.ratePerUnit),
    total,
    duration: billboardDurationLabel(meta.unitType, quantity),
  };
}

export function billboardCreativeRule(channelType: string): {
  kindLabel: string;
  accept: string;
  allowedKinds: Array<"IMAGE" | "VIDEO">;
} | null {
  if (channelType === "STATIC_BILLBOARD") {
    return {
      kindLabel: "image (JPEG, PNG or WebP)",
      accept: "image/jpeg,image/png,image/webp",
      allowedKinds: ["IMAGE"],
    };
  }
  if (channelType === "DIGITAL_BILLBOARD") {
    return {
      kindLabel: "image or video",
      accept:
        "image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime",
      allowedKinds: ["IMAGE", "VIDEO"],
    };
  }
  return null;
}

export function withBillboardCreativeRules(
  fields: ChannelSpecField[],
  channelType: string
): ChannelSpecField[] {
  const rule = billboardCreativeRule(channelType);
  if (!rule) return fields;
  return fields.map((field) =>
    field.inputType === "FILE"
      ? {
          ...field,
          accept: rule.accept,
          // Billboard kind rules allow IMAGE or VIDEO; validate explicitly below.
          mediaKind:
            channelType === "STATIC_BILLBOARD" ? "IMAGE" : undefined,
        }
      : field
  );
}
