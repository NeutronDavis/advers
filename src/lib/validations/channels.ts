import { z } from "zod";
import { isBillboardBillingUnit } from "@/lib/billboard-pricing";

export const CHANNEL_TYPE_VALUES = [
  "DIGITAL_BILLBOARD",
  "STATIC_BILLBOARD",
  "FM_RADIO",
  "TELEVISION",
  "NEWSPAPER",
  "PODCAST",
  "ADBOOSTERS",
  "INFLUENCER",
] as const;

export const channelTypeSchema = z.enum(CHANNEL_TYPE_VALUES);

export const BILLBOARD_CHANNELS = [
  "DIGITAL_BILLBOARD",
  "STATIC_BILLBOARD",
] as const;

export function isBillboardChannel(channel: string): boolean {
  return (BILLBOARD_CHANNELS as readonly string[]).includes(channel);
}

const requiredText = (label: string, min = 1) =>
  z.string().trim().min(min, `${label} is required.`);

const optionalText = z.preprocess(
  (value) =>
    typeof value === "string" && value.trim() === "" ? null : value,
  z.string().trim().nullable().optional()
);

const optionalInt = z.preprocess(
  (value) =>
    value === "" || value === null || value === undefined
      ? null
      : Number(value),
  z.number().int().min(0).nullable().optional()
);

const optionalOrientation = z.preprocess(
  (value) =>
    typeof value === "string" && value.trim() === "" ? null : value,
  z.enum(["PORTRAIT", "LANDSCAPE"]).nullable().optional()
);

const requiredInt = (label: string, min = 0) =>
  z.preprocess(
    (value) => (typeof value === "string" ? Number(value) : value),
    z.number().int().min(min, `${label} must be at least ${min}.`)
  );

export const channelInventorySchema = z
  .object({
    id: z.string().trim().optional(),
    channel: channelTypeSchema,
    name: requiredText("Placement name", 2),
    inventoryCode: optionalText,
    city: requiredText("City"),
    state: requiredText("State"),
    locationDetails: requiredText("Location details", 3),
    dimension: optionalText,
    orientation: optionalOrientation,
    imageUrl: optionalText,
    screenSpecs: optionalText,
    loopCapacity: optionalText,
    availableSlots: optionalInt,
    ratePerUnit: requiredInt("Rate", 0),
    unitType: requiredText("Billing unit"),
    vendorName: requiredText("Company name", 2),
    vendorContact: optionalText,
    status: z.enum(["OPERATIONAL", "INACTIVE", "MAINTENANCE"]).default("OPERATIONAL"),
  })
  .superRefine((data, ctx) => {
    if (!isBillboardChannel(data.channel)) {
      if (data.availableSlots === null || data.availableSlots === undefined) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["availableSlots"],
          message: "Available slots is required.",
        });
      }
      return;
    }
    if (!data.dimension || data.dimension.trim().length < 2) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["dimension"],
        message: "Board dimension is required for billboard placements (e.g. 14m x 8m).",
      });
    }
    if (!data.orientation) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["orientation"],
        message: "Choose whether the billboard is portrait or landscape.",
      });
    }
    if (!isBillboardBillingUnit(data.unitType)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["unitType"],
        message: "Billboard billing period must be per day, per week or per month.",
      });
    }
  });

export type ChannelInventoryInput = z.input<typeof channelInventorySchema>;

export const channelSlotSchema = z.object({
  id: z.string().trim().optional(),
  inventoryId: requiredText("Placement"),
  label: requiredText("Slot label", 2),
  startTime: optionalText,
  endTime: optionalText,
  daysOfWeek: optionalText,
  date: optionalText,
  rate: requiredInt("Slot rate", 0),
  unitType: requiredText("Billing unit"),
  capacity: requiredInt("Capacity", 1),
  booked: requiredInt("Booked", 0),
  status: z.enum(["AVAILABLE", "LIMITED", "UNAVAILABLE"]).default("AVAILABLE"),
});

export type ChannelSlotInput = z.input<typeof channelSlotSchema>;

export const channelSpecSchema = z.object({
  id: z.string().trim().optional(),
  channel: channelTypeSchema,
  fieldKey: z
    .string()
    .trim()
    .min(2, "Field key is required.")
    .max(60)
    .regex(
      /^[a-z0-9_]+$/,
      "Field key must use lowercase letters, numbers and underscores only."
    ),
  label: requiredText("Field label", 2),
  inputType: z.enum(["TEXT", "TEXTAREA", "NUMBER", "SELECT", "DATE", "FILE"]),
  required: z.boolean().default(false),
  options: optionalText,
  mediaKind: z
    .enum(["IMAGE", "VIDEO", "AUDIO", "DOCUMENT"])
    .nullable()
    .optional(),
  accept: optionalText,
  maxBytes: optionalInt,
  minWidth: optionalInt,
  maxWidth: optionalInt,
  minHeight: optionalInt,
  maxHeight: optionalInt,
  minDurationSec: optionalInt,
  maxDurationSec: optionalInt,
  helpText: optionalText,
  groupName: optionalText,
  sortOrder: requiredInt("Sort order", 0),
  active: z.boolean().default(true),
});

export type ChannelSpecInput = z.input<typeof channelSpecSchema>;

export const channelRateSchema = z
  .object({
    inventoryId: optionalText,
    slotId: optionalText,
    ratePerUnit: optionalInt,
    rate: optionalInt,
    unitType: optionalText,
  })
  .refine((data) => Boolean(data.inventoryId) !== Boolean(data.slotId), {
    message: "Choose either a placement or a slot, not both.",
  })
  .refine(
    (data) =>
      (data.ratePerUnit !== undefined && data.ratePerUnit !== null) ||
      (data.rate !== undefined && data.rate !== null) ||
      Boolean(data.unitType),
    { message: "Enter a new rate or billing unit." }
  );

export type ChannelRateInput = z.input<typeof channelRateSchema>;

export function parseSpecOptions(value: string | null | undefined): string | null {
  if (!value) return null;
  const parts = value
    .split(/[\n,]/)
    .map((part) => part.trim())
    .filter(Boolean);
  return parts.length > 0 ? JSON.stringify(parts) : null;
}
