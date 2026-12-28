import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateRadioQuote,
  parseTimeMinutes,
  resolveRadioSlot,
  selectEffectiveRadioRate,
  selectVolumeDiscount,
  type RadioAlcoholRuleDefinition,
  type RadioRateDefinition,
  type RadioTimeSlotDefinition,
  type RadioVolumeDiscountDefinition,
} from "../radio-pricing";
import {
  canTransitionRadioBooking,
  radioBookingStatusLabel,
} from "../radio-status";
import {
  createRadioBookingSchema,
  radioCategorySchema,
  radioQuoteSchema,
  radioStationSchema,
  rateMatrixSchema,
  surchargeSchema,
  volumeDiscountSchema,
} from "../validations/radio";
import { hasMp3Signature, isMp3Upload } from "../media";

const TIME_SLOTS: RadioTimeSlotDefinition[] = [
  { id: 1, code: "MORNING", name: "Morning", dayType: "WEEKDAY", startTime: "05:00", endTime: "12:00", sortOrder: 1 },
  { id: 2, code: "AFTERNOON", name: "Afternoon", dayType: "WEEKDAY", startTime: "12:00", endTime: "16:00", sortOrder: 2 },
  { id: 3, code: "EVENING", name: "Evening", dayType: "WEEKDAY", startTime: "16:00", endTime: "22:00", sortOrder: 3 },
  { id: 4, code: "NIGHT", name: "Late evening/night", dayType: "WEEKDAY", startTime: "22:00", endTime: "05:00", sortOrder: 4 },
  { id: 5, code: "WEEKEND", name: "Weekend (all day)", dayType: "WEEKEND", startTime: "00:00", endTime: "23:59", sortOrder: 5 },
];

const ALCOHOL_RULES: RadioAlcoholRuleDefinition[] = [
  { id: 1, stationId: null, windowStart: "20:00", windowEnd: "23:59", chargeAsSlotId: 3 },
];

const DISCOUNTS: RadioVolumeDiscountDefinition[] = [
  { minAmount: "100000.00", maxAmount: "150000.00", percent: "1.00" },
  { minAmount: "150000.00", maxAmount: "300000.00", percent: "1.50" },
  { minAmount: "5000000.00", maxAmount: null, percent: "10.00" },
];

const RATE_BASE = {
  id: 1,
  stationId: 1,
  optionId: 1,
  timeSlotId: 1,
  price: "5875.00",
  currency: "NGN",
  effectiveFrom: "2026-01-01",
  effectiveTo: null,
  isActive: true,
};

test("parseTimeMinutes validates and parses HH:MM", () => {
  assert.equal(parseTimeMinutes("05:00"), 300);
  assert.equal(parseTimeMinutes("23:59:00"), 1439);
  assert.throws(() => parseTimeMinutes("25:00"));
});

test("slot resolution handles weekday, weekend and midnight-crossing night", () => {
  // 2026-12-21 is Monday; 2026-12-26 is Saturday.
  const weekdayMorning = resolveRadioSlot({
    stationId: 1,
    airDate: "2026-12-21",
    airTime: "09:30",
    isAlcoholic: false,
    timeSlots: TIME_SLOTS,
    alcoholRules: ALCOHOL_RULES,
  });
  assert.equal(weekdayMorning?.slot.code, "MORNING");
  assert.equal(weekdayMorning?.alcoholOverride, false);

  const nightBeforeMidnight = resolveRadioSlot({
    stationId: 1,
    airDate: "2026-12-21",
    airTime: "23:15",
    isAlcoholic: false,
    timeSlots: TIME_SLOTS,
    alcoholRules: ALCOHOL_RULES,
  });
  assert.equal(nightBeforeMidnight?.slot.code, "NIGHT");

  const nightAfterMidnight = resolveRadioSlot({
    stationId: 1,
    airDate: "2026-12-21",
    airTime: "02:30",
    isAlcoholic: false,
    timeSlots: TIME_SLOTS,
    alcoholRules: ALCOHOL_RULES,
  });
  assert.equal(nightAfterMidnight?.slot.code, "NIGHT");

  const weekend = resolveRadioSlot({
    stationId: 1,
    airDate: "2026-12-26",
    airTime: "11:00",
    isAlcoholic: false,
    timeSlots: TIME_SLOTS,
    alcoholRules: ALCOHOL_RULES,
  });
  assert.equal(weekend?.slot.code, "WEEKEND");
});

test("alcohol rule runs before normal slot resolution", () => {
  const weekdayLate = resolveRadioSlot({
    stationId: 1,
    airDate: "2026-12-21",
    airTime: "22:30",
    isAlcoholic: true,
    timeSlots: TIME_SLOTS,
    alcoholRules: ALCOHOL_RULES,
  });
  assert.equal(weekdayLate?.slot.code, "EVENING");
  assert.equal(weekdayLate?.alcoholOverride, true);

  // The same time without the alcohol flag resolves to NIGHT.
  const nonAlcoholic = resolveRadioSlot({
    stationId: 1,
    airDate: "2026-12-21",
    airTime: "22:30",
    isAlcoholic: false,
    timeSlots: TIME_SLOTS,
    alcoholRules: ALCOHOL_RULES,
  });
  assert.equal(nonAlcoholic?.slot.code, "NIGHT");
  assert.equal(nonAlcoholic?.alcoholOverride, false);

  // Weekend is not overridden by the weekday alcohol rule.
  const weekend = resolveRadioSlot({
    stationId: 1,
    airDate: "2026-12-26",
    airTime: "21:00",
    isAlcoholic: true,
    timeSlots: TIME_SLOTS,
    alcoholRules: ALCOHOL_RULES,
  });
  assert.equal(weekend?.slot.code, "WEEKEND");
  assert.equal(weekend?.alcoholOverride, false);
});

test("effective rate lookup handles flat null slot and effective date history", () => {
  const rates: RadioRateDefinition[] = [
    {
      ...RATE_BASE,
      id: 1,
      effectiveFrom: "2026-01-01",
      effectiveTo: "2026-06-30",
      price: "5000.00",
    },
    {
      ...RATE_BASE,
      id: 2,
      effectiveFrom: "2026-07-01",
      effectiveTo: null,
      price: "5875.00",
    },
    {
      ...RATE_BASE,
      id: 3,
      optionId: 2,
      timeSlotId: null,
      effectiveFrom: "2026-01-01",
      effectiveTo: null,
      price: "50000.00",
    },
  ];

  const historical = selectEffectiveRadioRate({
    stationId: 1,
    optionId: 1,
    timeSlotId: 1,
    airDate: "2026-03-10",
    rates,
  });
  assert.equal(historical?.id, 1);

  const current = selectEffectiveRadioRate({
    stationId: 1,
    optionId: 1,
    timeSlotId: 1,
    airDate: "2026-08-10",
    rates,
  });
  assert.equal(current?.id, 2);

  const flat = selectEffectiveRadioRate({
    stationId: 1,
    optionId: 2,
    timeSlotId: null,
    airDate: "2026-08-10",
    rates,
  });
  assert.equal(flat?.id, 3);

  const unavailable = selectEffectiveRadioRate({
    stationId: 1,
    optionId: 1,
    timeSlotId: 4,
    airDate: "2026-08-10",
    rates,
  });
  assert.equal(unavailable, null);
});

test("volume discount picks the highest matching minimum and supports open-ended range", () => {
  assert.equal(selectVolumeDiscount(BigInt("14999900"), DISCOUNTS)?.percent, "1.00");
  assert.equal(selectVolumeDiscount(BigInt("15000000"), DISCOUNTS)?.percent, "1.50");
  assert.equal(selectVolumeDiscount(BigInt("600000000"), DISCOUNTS)?.percent, "10.00");
  assert.equal(selectVolumeDiscount(BigInt("5000000"), DISCOUNTS), null);
});

test("quote calculation follows unit -> surcharges -> discount -> VAT & levy order", () => {
  const resolved = resolveRadioSlot({
    stationId: 1,
    airDate: "2026-12-21",
    airTime: "09:30",
    isAlcoholic: false,
    timeSlots: TIME_SLOTS,
    alcoholRules: ALCOHOL_RULES,
  });
  assert.ok(resolved);

  const quote = calculateRadioQuote({
    unitPrice: "5875.00",
    quantity: 30,
    surcharges: [],
    volumeDiscounts: DISCOUNTS,
    taxes: [
      { code: "VAT", percent: "7.50" },
      { code: "NBC_LEVY", percent: "1.50" },
    ],
    effectiveRate: RATE_BASE,
    resolvedSlot: resolved,
  });

  assert.equal(quote.subtotal, "176250.00");
  assert.equal(quote.surchargeTotal, "0.00");
  assert.equal(quote.discount.percent, "1.50");
  assert.equal(quote.discount.amount, "2643.75");
  assert.equal(quote.totalBeforeTax, "173606.25");
  assert.equal(quote.vat.amount, "13020.47");
  assert.equal(quote.levy.amount, "2604.09");
  assert.equal(quote.grandTotal, "189230.81");
  assert.equal(quote.resolvedSlot?.code, "MORNING");
});

test("quote calculation adds surcharges as percent of subtotal", () => {
  const quote = calculateRadioQuote({
    unitPrice: "5875.00",
    quantity: 2,
    surcharges: [{ code: "POLITICAL", name: "All political content", percent: "100" }],
    volumeDiscounts: DISCOUNTS,
    taxes: [
      { code: "VAT", percent: "7.50" },
      { code: "NBC_LEVY", percent: "1.50" },
    ],
    effectiveRate: RATE_BASE,
    resolvedSlot: null,
  });

  assert.equal(quote.subtotal, "11750.00");
  assert.equal(quote.surcharges[0]?.amount, "11750.00");
  assert.equal(quote.surchargeTotal, "11750.00");
  assert.equal(quote.discount.amount, "0.00");
  assert.equal(quote.totalBeforeTax, "23500.00");
  assert.equal(quote.vat.amount, "1762.50");
  assert.equal(quote.levy.amount, "352.50");
  assert.equal(quote.grandTotal, "25615.00");
});

test("validation rejects negative prices, invalid percents and bad times", () => {
  assert.equal(
    radioQuoteSchema.safeParse({
      station_id: 1,
      option_id: 1,
      quantity: 1,
      air_date: "2026-12-21",
      time_slot_id: 1,
      is_alcoholic: false,
      surcharge_codes: [],
    }).success,
    true
  );
  // Slot is optional at schema level (flat categories omit it).
  assert.equal(
    radioQuoteSchema.safeParse({
      station_id: 1,
      option_id: 1,
      quantity: 1,
      air_date: "2026-12-21",
    }).success,
    true
  );
  assert.equal(
    radioQuoteSchema.safeParse({
      station_id: 1,
      option_id: 1,
      quantity: 0,
      air_date: "2026-12-21",
    }).success,
    false
  );
  assert.equal(
    radioQuoteSchema.safeParse({
      station_id: 1,
      option_id: 1,
      quantity: 1,
      air_date: "2026-12-21",
      time_slot_id: 0,
    }).success,
    false
  );
  assert.equal(
    surchargeSchema.safeParse({ code: "TEST", name: "Test", percent: -1 }).success,
    false
  );
  assert.equal(
    volumeDiscountSchema.safeParse({
      minAmount: "-10",
      maxAmount: "100",
      percent: 2,
    }).success,
    false
  );
  assert.equal(radioStationSchema.safeParse({ name: "" }).success, false);
  assert.equal(
    radioStationSchema.safeParse({
      name: "Cool FM",
      frequency: "95.9",
      city: "Port Harcourt",
      state: "Rivers State",
    }).success,
    true
  );
});

test("FLAT_BY_DAY rate lookup selects weekday/weekend, prefers specific rows and supports legacy fallback", () => {
  const flatByDayRates: RadioRateDefinition[] = [
    {
      id: 10,
      stationId: 1,
      optionId: 5,
      timeSlotId: null,
      dayType: "WEEKDAY",
      price: "30000.00",
      effectiveFrom: "2026-01-01",
      effectiveTo: null,
      isActive: true,
    },
    {
      id: 11,
      stationId: 1,
      optionId: 5,
      timeSlotId: null,
      dayType: "WEEKEND",
      price: "40000.00",
      effectiveFrom: "2026-01-01",
      effectiveTo: null,
      isActive: true,
    },
    {
      id: 12,
      stationId: 1,
      optionId: 5,
      timeSlotId: null,
      dayType: null,
      price: "25000.00",
      effectiveFrom: "2026-01-01",
      effectiveTo: null,
      isActive: true,
    },
  ];

  // 2026-12-21 is Monday; 2026-12-26 is Saturday.
  const weekday = selectEffectiveRadioRate({
    stationId: 1,
    optionId: 5,
    timeSlotId: null,
    dayType: "WEEKDAY",
    airDate: "2026-12-21",
    rates: flatByDayRates,
  });
  assert.equal(weekday?.id, 10);
  assert.equal(weekday?.price, "30000.00");

  const weekend = selectEffectiveRadioRate({
    stationId: 1,
    optionId: 5,
    timeSlotId: null,
    dayType: "WEEKEND",
    airDate: "2026-12-26",
    rates: flatByDayRates,
  });
  assert.equal(weekend?.id, 11);
  assert.equal(weekend?.price, "40000.00");

  const legacyOnly = flatByDayRates.filter((rate) => rate.dayType === null);
  const legacyWeekend = selectEffectiveRadioRate({
    stationId: 1,
    optionId: 5,
    timeSlotId: null,
    dayType: "WEEKEND",
    airDate: "2026-12-26",
    rates: legacyOnly,
  });
  assert.equal(legacyWeekend?.id, 12);

  const weekdayOnly = flatByDayRates.filter((rate) => rate.dayType === "WEEKDAY");
  const crossDayLeak = selectEffectiveRadioRate({
    stationId: 1,
    optionId: 5,
    timeSlotId: null,
    dayType: "WEEKEND",
    airDate: "2026-12-26",
    rates: weekdayOnly,
  });
  assert.equal(crossDayLeak, null);

  const datedRates: RadioRateDefinition[] = [
    { ...flatByDayRates[0], id: 20, price: "28000.00", effectiveFrom: "2026-01-01", effectiveTo: "2026-06-30" },
    { ...flatByDayRates[0], id: 21, price: "30000.00", effectiveFrom: "2026-07-01", effectiveTo: null },
    flatByDayRates[1],
  ];
  const historicalWeekday = selectEffectiveRadioRate({
    stationId: 1,
    optionId: 5,
    timeSlotId: null,
    dayType: "WEEKDAY",
    airDate: "2026-03-10",
    rates: datedRates,
  });
  const currentWeekday = selectEffectiveRadioRate({
    stationId: 1,
    optionId: 5,
    timeSlotId: null,
    dayType: "WEEKDAY",
    airDate: "2026-08-10",
    rates: datedRates,
  });
  const currentWeekend = selectEffectiveRadioRate({
    stationId: 1,
    optionId: 5,
    timeSlotId: null,
    dayType: "WEEKEND",
    airDate: "2026-03-10",
    rates: datedRates,
  });
  assert.equal(historicalWeekday?.id, 20);
  assert.equal(currentWeekday?.id, 21);
  assert.equal(currentWeekend?.price, "40000.00");
});

test("FLAT_BY_DAY quote uses no time slot and carries weekday/weekend day type", () => {
  const weekdayRate: RadioRateDefinition = {
    ...RATE_BASE,
    id: 10,
    optionId: 5,
    timeSlotId: null,
    dayType: "WEEKDAY",
    price: "30000.00",
  };
  const quote = calculateRadioQuote({
    unitPrice: "30000.00",
    quantity: 2,
    surcharges: [],
    volumeDiscounts: DISCOUNTS,
    taxes: [
      { code: "VAT", percent: "7.50" },
      { code: "NBC_LEVY", percent: "1.50" },
    ],
    effectiveRate: weekdayRate,
    resolvedSlot: null,
    dayType: "WEEKDAY",
  });

  assert.equal(quote.resolvedSlot, null);
  assert.equal(quote.dayType, "WEEKDAY");
  assert.equal(quote.unitPrice, "30000.00");
  assert.equal(quote.effectiveRate.dayType, "WEEKDAY");
  assert.equal(quote.subtotal, "60000.00");
});

test("validation accepts FLAT_BY_DAY categories, day-type rate cells and media asset id", () => {
  assert.equal(
    radioCategorySchema.safeParse({
      code: "LIVE_APPEARANCE",
      name: "Live Appearance",
      description: "Live interview or guest appearance.",
      unitLabel: "mins",
      pricingMode: "FLAT_BY_DAY",
    }).success,
    true
  );
  assert.equal(
    radioCategorySchema.safeParse({
      code: "LIVE_APPEARANCE",
      name: "Live Appearance",
      pricingMode: "UNKNOWN",
    }).success,
    false
  );
  assert.equal(
    rateMatrixSchema.safeParse({
      stationId: 1,
      categoryId: 2,
      effectiveFrom: "2026-12-26",
      cells: [
        { optionId: 1, timeSlotId: null, dayType: "WEEKDAY", price: "30000" },
        { optionId: 1, timeSlotId: null, dayType: "WEEKEND", price: "40000" },
      ],
    }).success,
    true
  );
  assert.equal(
    rateMatrixSchema.safeParse({
      stationId: 1,
      categoryId: 2,
      effectiveFrom: "2026-12-26",
      cells: [{ optionId: 1, timeSlotId: null, dayType: "FRIDAY", price: "30000" }],
    }).success,
    false
  );
  assert.equal(
    radioQuoteSchema.safeParse({
      station_id: 1,
      option_id: 1,
      quantity: 1,
      air_date: "2026-12-21",
      day_type: "WEEKDAY",
    }).success,
    true
  );
  assert.equal(
    radioQuoteSchema.safeParse({
      station_id: 1,
      option_id: 1,
      quantity: 1,
      air_date: "2026-12-21",
      day_type: "FRIDAY",
    }).success,
    false
  );
  assert.equal(
    createRadioBookingSchema.safeParse({
      station_id: 1,
      option_id: 1,
      quantity: 1,
      air_date: "2026-12-21",
      time_slot_id: 1,
      day_type: "WEEKEND",
      is_alcoholic: false,
      surcharge_codes: [],
      media_asset_id: "asset-1",
    }).success,
    true
  );
});

test("MP3 upload helpers accept MP3 files and reject other formats", () => {
  assert.equal(isMp3Upload("jingle.mp3", "audio/mpeg"), true);
  assert.equal(isMp3Upload("JINGLE.MP3", "audio/mp3"), true);
  assert.equal(isMp3Upload("jingle.wav", "audio/wav"), false);
  assert.equal(isMp3Upload("jingle.mp3", "audio/wav"), false);
  assert.equal(isMp3Upload("jingle.mp4", "audio/mpeg"), false);
  assert.equal(hasMp3Signature(Buffer.from("ID3\x04\x00\x00\x00")), true);
  assert.equal(hasMp3Signature(Buffer.from([0xff, 0xfb, 0x90, 0x64])), true);
  assert.equal(hasMp3Signature(Buffer.from("RIFF")), false);
  assert.equal(hasMp3Signature(Buffer.alloc(0)), false);
});

test("radio booking status labels and transitions match the required flow", () => {
  assert.equal(radioBookingStatusLabel("IN_REVIEW"), "In Review");
  assert.equal(radioBookingStatusLabel("APPROVED"), "Approved");
  assert.equal(canTransitionRadioBooking("IN_REVIEW", "APPROVED"), true);
  assert.equal(canTransitionRadioBooking("IN_REVIEW", "REJECTED"), true);
  assert.equal(canTransitionRadioBooking("APPROVED", "PAID"), true);
  assert.equal(canTransitionRadioBooking("PAID", "IN_REVIEW"), false);
});
