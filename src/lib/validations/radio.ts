import { z } from "zod";

export const RADIO_TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;
export const RADIO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
export const RADIO_CODE_REGEX = /^[A-Z0-9_]+$/;

const dateOnlySchema = z
  .string()
  .trim()
  .regex(RADIO_DATE_REGEX, "Use a valid date in YYYY-MM-DD format.")
  .refine((value) => {
    const [year, month, day] = value.split("-").map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    return (
      date.getUTCFullYear() === year &&
      date.getUTCMonth() === month - 1 &&
      date.getUTCDate() === day
    );
  }, "Use a valid calendar date.");

const timeSchema = z
  .string()
  .trim()
  .regex(RADIO_TIME_REGEX, "Use a valid time in HH:MM format.");

const priceField = z
  .string()
  .trim()
  .regex(/^\d{1,12}(?:\.\d{1,2})?$/, "Price must be 0 or greater with at most 2 decimals.")
  .refine((value) => Number(value) >= 0, "Price cannot be negative.");

export const radioQuoteSchema = z.object({
  station_id: z.coerce.number().int().positive("Choose a station."),
  option_id: z.coerce.number().int().positive("Choose an option."),
  quantity: z.coerce
    .number()
    .int("Quantity must be a whole number.")
    .min(1, "Quantity must be at least 1.")
    .max(1000, "Quantity is too large."),
  air_date: dateOnlySchema,
  time_slot_id: z.coerce
    .number()
    .int()
    .positive("Choose a valid time slot.")
    .optional(),
  day_type: z.enum(["WEEKDAY", "WEEKEND"]).optional(),
  is_alcoholic: z.boolean().optional().default(false),
  surcharge_codes: z
    .array(z.string().trim().min(1).max(30))
    .max(20, "Too many surcharges selected.")
    .optional()
    .default([]),
});

export type RadioQuoteInput = z.input<typeof radioQuoteSchema>;

export const createRadioBookingSchema = radioQuoteSchema.extend({
  notes: z.string().trim().max(1000).optional(),
  media_asset_id: z.string().trim().min(1).optional(),
});

export type CreateRadioBookingInput = z.input<typeof createRadioBookingSchema>;

export const radioStationSchema = z.object({
  id: z.coerce.number().int().positive().optional(),
  name: z.string().trim().min(1, "Station name is required.").max(100),
  frequency: z.string().trim().max(20).nullable().optional(),
  city: z.string().trim().max(100).nullable().optional(),
  state: z.string().trim().max(100).nullable().optional(),
  reachNote: z.string().trim().max(255).nullable().optional(),
  logoUrl: z.string().trim().max(2048).nullable().optional(),
  isActive: z.boolean().optional().default(true),
});

export const radioCategorySchema = z.object({
  id: z.coerce.number().int().positive().optional(),
  code: z
    .string()
    .trim()
    .min(1, "Category code is required.")
    .max(30)
    .regex(RADIO_CODE_REGEX, "Use uppercase letters, numbers or underscores.")
    .transform((value) => value.toUpperCase()),
  name: z.string().trim().min(1, "Category name is required.").max(100),
  description: z.string().trim().max(500).nullable().optional(),
  unitLabel: z.string().trim().max(20).nullable().optional(),
  pricingMode: z.enum(["TIMED", "FLAT", "FLAT_BY_DAY"]),
  sortOrder: z.coerce.number().int().min(0).optional().default(0),
  isActive: z.boolean().optional().default(true),
});

export const radioCategoryOptionSchema = z
  .object({
    id: z.coerce.number().int().positive().optional(),
    categoryId: z.coerce.number().int().positive(),
    code: z
      .string()
      .trim()
      .min(1, "Option code is required.")
      .max(30)
      .regex(RADIO_CODE_REGEX, "Use uppercase letters, numbers or underscores.")
      .transform((value) => value.toUpperCase()),
    label: z.string().trim().min(1, "Option label is required.").max(50),
    valueFrom: z.coerce.number().int().min(0).nullable().optional(),
    valueTo: z.coerce.number().int().min(0).nullable().optional(),
    sortOrder: z.coerce.number().int().min(0).optional().default(0),
  })
  .refine(
    (value) =>
      value.valueFrom === null ||
      value.valueFrom === undefined ||
      value.valueTo === null ||
      value.valueTo === undefined ||
      value.valueTo >= value.valueFrom,
    "valueTo must be greater than or equal to valueFrom."
  );

export const radioTimeSlotSchema = z
  .object({
    id: z.coerce.number().int().positive().optional(),
    code: z
      .string()
      .trim()
      .min(1, "Slot code is required.")
      .max(20)
      .regex(RADIO_CODE_REGEX, "Use uppercase letters, numbers or underscores.")
      .transform((value) => value.toUpperCase()),
    name: z.string().trim().min(1, "Slot name is required.").max(50),
    dayType: z.enum(["WEEKDAY", "WEEKEND"]),
    startTime: timeSchema,
    endTime: timeSchema,
    tierLabel: z.string().trim().max(5).nullable().optional(),
    sortOrder: z.coerce.number().int().min(0).optional().default(0),
  })
  .refine((value) => value.startTime !== value.endTime, "Start and end times must differ.");

export const stationCategorySchema = z.object({
  stationId: z.coerce.number().int().positive(),
  categoryId: z.coerce.number().int().positive(),
  isAvailable: z.boolean(),
});

export const surchargeSchema = z.object({
  id: z.coerce.number().int().positive().optional(),
  code: z
    .string()
    .trim()
    .min(1, "Surcharge code is required.")
    .max(30)
    .regex(RADIO_CODE_REGEX, "Use uppercase letters, numbers or underscores.")
    .transform((value) => value.toUpperCase()),
  name: z.string().trim().min(1, "Surcharge name is required.").max(100),
  percent: z.coerce
    .number()
    .finite()
    .min(0, "Percent cannot be negative.")
    .max(100, "Percent cannot exceed 100."),
  isActive: z.boolean().optional().default(true),
});

export const volumeDiscountSchema = z
  .object({
    id: z.coerce.number().int().positive().optional(),
    minAmount: priceField,
    maxAmount: priceField.nullable().optional(),
    percent: z.coerce
      .number()
      .finite()
      .min(0, "Percent cannot be negative.")
      .max(100, "Percent cannot exceed 100."),
  })
  .refine(
    (value) => {
      const max = value.maxAmount ?? null;
      if (max === null) return true;
      return Number(max) >= Number(value.minAmount);
    },
    "maxAmount must be greater than or equal to minAmount."
  );

export const taxSettingSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, "Tax code is required.")
    .max(20)
    .regex(RADIO_CODE_REGEX, "Use uppercase letters, numbers or underscores.")
    .transform((value) => value.toUpperCase()),
  percent: z.coerce
    .number()
    .finite()
    .min(0, "Percent cannot be negative.")
    .max(100, "Percent cannot exceed 100."),
});

export const rateMatrixSchema = z.object({
  stationId: z.coerce.number().int().positive(),
  categoryId: z.coerce.number().int().positive(),
  effectiveFrom: dateOnlySchema,
  cells: z
    .array(
      z.object({
        optionId: z.coerce.number().int().positive(),
        timeSlotId: z.coerce.number().int().positive().nullable(),
        dayType: z.enum(["WEEKDAY", "WEEKEND"]).nullable().optional(),
        price: priceField.nullable(),
      })
    )
    .min(1),
});

export type RateMatrixInput = z.input<typeof rateMatrixSchema>;

export const radioBookingRejectSchema = z.object({
  bookingId: z.string().min(1),
  reason: z.string().trim().min(1, "Add a rejection reason.").max(1000),
});
