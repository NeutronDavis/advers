import {
  PrismaClient,
  RadioDayType,
  RadioPricingMode,
} from "@prisma/client";

function timeValue(hhmm: string): Date {
  const [hours, minutes] = hhmm.split(":").map(Number);
  return new Date(Date.UTC(1970, 0, 1, hours, minutes, 0, 0));
}

export async function seedRadioAdverts(prisma: PrismaClient): Promise<void> {
  console.log("📻 Seeding radio adverts catalogue...");

  const now = new Date();
  const effectiveDate = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  );

  // 1. Stations
  const stationSeed = [
    {
      name: "Cool FM",
      frequency: "95.9",
      city: "Port Harcourt",
      state: "Rivers State",
      reachNote: "PH, Ahoada, Degema, Yenagoa, Aba, Uyo, Owerri (~14m)",
    },
    {
      name: "Wazobia FM",
      frequency: "94.1",
      city: "Port Harcourt",
      state: "Rivers State",
      reachNote: "PH, Ahoada, Degema, Yenagoa, Aba, Uyo, Owerri (~14m)",
    },
    {
      name: "Nigeria Info",
      frequency: "92.3",
      city: "Port Harcourt",
      state: "Rivers State",
      reachNote: "PH, Ahoada, Degema, Yenagoa, Aba, Uyo, Owerri (~14m)",
    },
    {
      name: "Kids FM",
      frequency: "101.7",
      city: "Port Harcourt",
      state: "Rivers State",
      reachNote: "PH, Ahoada, Degema, Yenagoa, Aba, Uyo, Owerri (~14m)",
    },
  ];

  const stations = new Map<string, { id: number; name: string }>();
  for (const station of stationSeed) {
    let record = await prisma.radioStation.findFirst({
      where: {
        name: station.name,
        city: station.city,
        OR: [{ state: station.state }, { state: null }],
      },
    });
    if (!record) {
      record = await prisma.radioStation.create({
        data: { ...station, isActive: true },
      });
    } else if (!record.state) {
      record = await prisma.radioStation.update({
        where: { id: record.id },
        data: { state: station.state },
      });
    }
    stations.set(station.name, { id: record.id, name: record.name });
  }

  // 2. Categories
  const categorySeed: Array<{
    code: string;
    name: string;
    description: string;
    unitLabel: string | null;
    pricingMode: RadioPricingMode;
    sortOrder: number;
  }> = [
    {
      code: "SPOT",
      name: "Spot",
      description:
        "Short recorded radio commercials aired as 15, 30, 45 or 60 second spots.",
      unitLabel: "secs",
      pricingMode: "TIMED",
      sortOrder: 1,
    },
    {
      code: "HYPE",
      name: "Hype",
      description:
        "Energetic live hype mentions delivered by an on-air presenter.",
      unitLabel: "mins",
      pricingMode: "TIMED",
      sortOrder: 2,
    },
    {
      code: "SPONSORSHIP",
      name: "Program Sponsorship",
      description:
        "Brand sponsorship of a radio programme or show segment.",
      unitLabel: "mins",
      pricingMode: "TIMED",
      sortOrder: 3,
    },
    {
      code: "PRERECORDED",
      name: "Pre-recorded Program",
      description:
        "Pre-recorded sponsored programme content supplied by the advertiser.",
      unitLabel: "mins",
      pricingMode: "TIMED",
      sortOrder: 4,
    },
    {
      code: "ANNOUNCEMENT",
      name: "Announcement",
      description:
        "Community or public announcements read by an on-air presenter.",
      unitLabel: "words",
      pricingMode: "TIMED",
      sortOrder: 5,
    },
    {
      code: "LIVE_APPEARANCE",
      name: "Live Appearance",
      description:
        "Live interview, guest appearance or branded segment with an on-air presenter, priced per weekday or weekend.",
      unitLabel: "mins",
      pricingMode: "FLAT_BY_DAY",
      sortOrder: 6,
    },
    {
      code: "TIME_CHECK",
      name: "Time Check",
      description: "Branded time check read at the top of the hour.",
      unitLabel: null,
      pricingMode: "FLAT",
      sortOrder: 7,
    },
    {
      code: "NEWS_MENTION",
      name: "News Mention",
      description: "Brand mention within a station news bulletin.",
      unitLabel: null,
      pricingMode: "FLAT",
      sortOrder: 8,
    },
    {
      code: "NEWS_COVERAGE",
      name: "News Coverage",
      description: "News coverage or report featuring the brand or event.",
      unitLabel: null,
      pricingMode: "FLAT",
      sortOrder: 9,
    },
    {
      code: "OUTDOOR_BC",
      name: "Outdoor Broadcast",
      description: "Outdoor broadcast or live activation coverage per hour.",
      unitLabel: "per hour",
      pricingMode: "FLAT",
      sortOrder: 10,
    },
    {
      code: "JINGLE_PROD",
      name: "Jingle Production",
      description: "Custom jingle or audio creative production by the station.",
      unitLabel: null,
      pricingMode: "FLAT",
      sortOrder: 11,
    },
    {
      code: "OBITUARY",
      name: "Obituary Jingle",
      description: "Obituary announcement jingle read on air.",
      unitLabel: null,
      pricingMode: "FLAT",
      sortOrder: 12,
    },
  ];

  const categories = new Map<string, { id: number; pricingMode: RadioPricingMode }>();
  for (const category of categorySeed) {
    const record = await prisma.adCategory.upsert({
      where: { code: category.code },
      update:
        category.code === "LIVE_APPEARANCE"
          ? {
              name: category.name,
              description: category.description,
              unitLabel: category.unitLabel,
              pricingMode: category.pricingMode,
              sortOrder: category.sortOrder,
              isActive: true,
            }
          : {},
      create: { ...category, isActive: true },
    });
    await prisma.adCategory.updateMany({
      where: { code: category.code, description: null },
      data: { description: category.description },
    });
    categories.set(record.code, {
      id: record.id,
      pricingMode: record.pricingMode as RadioPricingMode,
    });
  }

  // 3. Category options
  const optionSeed: Array<[string, string, string, number | null, number | null, number]> = [
    ["SPOT", "15S", "15 secs", 15, 15, 1],
    ["SPOT", "30S", "30 secs", 30, 30, 2],
    ["SPOT", "45S", "45 secs", 45, 45, 3],
    ["SPOT", "60S", "60 secs", 60, 60, 4],
    ["HYPE", "2M", "2 mins", 2, 2, 1],
    ["SPONSORSHIP", "5M", "5 mins", 5, 5, 1],
    ["SPONSORSHIP", "10M", "10 mins", 10, 10, 2],
    ["SPONSORSHIP", "15M", "15 mins", 15, 15, 3],
    ["SPONSORSHIP", "30M", "30 mins", 30, 30, 4],
    ["PRERECORDED", "5M", "5 mins", 5, 5, 1],
    ["PRERECORDED", "10M", "10 mins", 10, 10, 2],
    ["PRERECORDED", "15M", "15 mins", 15, 15, 3],
    ["PRERECORDED", "30M", "30 mins", 30, 30, 4],
    ["ANNOUNCEMENT", "W50", "1-50 words", 1, 50, 1],
    ["ANNOUNCEMENT", "W75", "51-75 words", 51, 75, 2],
    ["ANNOUNCEMENT", "W100", "76-100 words", 76, 100, 3],
    ["LIVE_APPEARANCE", "10M", "10 mins", 10, 10, 1],
    ["LIVE_APPEARANCE", "15M", "15 mins", 15, 15, 2],
    ["TIME_CHECK", "STD", "Top of the hour", null, null, 1],
    ["NEWS_MENTION", "STD", "Standard", null, null, 1],
    ["NEWS_COVERAGE", "STD", "Standard", null, null, 1],
    ["OUTDOOR_BC", "STD", "Per hour", null, null, 1],
    ["OBITUARY", "STD", "Over 1 min", null, null, 1],
  ];

  const options = new Map<string, Map<string, { id: number; label: string }>>();
  for (const [catCode, code, label, valueFrom, valueTo, sortOrder] of optionSeed) {
    const category = categories.get(catCode);
    if (!category) continue;
    const record = await prisma.adCategoryOption.upsert({
      where: { categoryId_code: { categoryId: category.id, code } },
      update: {},
      create: {
        categoryId: category.id,
        code,
        label,
        valueFrom,
        valueTo,
        sortOrder,
      },
    });
    if (!options.has(catCode)) options.set(catCode, new Map());
    options.get(catCode)!.set(code, { id: record.id, label: record.label });
  }

  // 4. Time slots
  const timeSlotSeed: Array<{
    code: string;
    name: string;
    dayType: RadioDayType;
    start: string;
    end: string;
    tierLabel: string;
    sortOrder: number;
  }> = [
    { code: "MORNING", name: "Morning", dayType: "WEEKDAY", start: "05:00", end: "12:00", tierLabel: "7*", sortOrder: 1 },
    { code: "AFTERNOON", name: "Afternoon", dayType: "WEEKDAY", start: "12:00", end: "16:00", tierLabel: "6*", sortOrder: 2 },
    { code: "EVENING", name: "Evening", dayType: "WEEKDAY", start: "16:00", end: "22:00", tierLabel: "7*", sortOrder: 3 },
    { code: "NIGHT", name: "Late evening/night", dayType: "WEEKDAY", start: "22:00", end: "05:00", tierLabel: "5*", sortOrder: 4 },
    { code: "WEEKEND", name: "Weekend (all day)", dayType: "WEEKEND", start: "00:00", end: "23:59", tierLabel: "4*", sortOrder: 5 },
  ];

  const timeSlots = new Map<string, { id: number }>();
  for (const slot of timeSlotSeed) {
    const record = await prisma.timeSlot.upsert({
      where: { code: slot.code },
      update: {},
      create: {
        code: slot.code,
        name: slot.name,
        dayType: slot.dayType,
        startTime: timeValue(slot.start),
        endTime: timeValue(slot.end),
        tierLabel: slot.tierLabel,
        sortOrder: slot.sortOrder,
      },
    });
    timeSlots.set(record.code, { id: record.id });
  }

  // 5. Station-category availability: start with all seeded active categories
  // enabled for every seeded station so admins can switch them off per station.
  for (const station of stations.values()) {
    for (const category of categories.values()) {
      await prisma.stationCategory.upsert({
        where: {
          stationId_categoryId: { stationId: station.id, categoryId: category.id },
        },
        update: {},
        create: {
          stationId: station.id,
          categoryId: category.id,
          isAvailable: true,
        },
      });
    }
  }

  // 6. Alcohol rule: all stations, 20:00-23:59 weekdays charged as EVENING
  const evening = timeSlots.get("EVENING");
  if (evening) {
    const existingRule = await prisma.alcoholRule.findFirst({
      where: {
        stationId: null,
        windowStart: timeValue("20:00"),
        windowEnd: timeValue("23:59"),
        chargeAsSlotId: evening.id,
      },
    });
    if (!existingRule) {
      await prisma.alcoholRule.create({
        data: {
          stationId: null,
          windowStart: timeValue("20:00"),
          windowEnd: timeValue("23:59"),
          chargeAsSlotId: evening.id,
        },
      });
    }
  }

  // 7. Surcharges
  const surchargeSeed: Array<[string, string, number]> = [
    ["POLITICAL", "All political content", 100],
    ["MID_NEWS", "Mid news jingle", 100],
    ["DISPLACEMENT", "Program displacement", 100],
    ["NEWS_ADJ", "News adjacency", 100],
    ["INDEPENDENT", "Independent program", 100],
    ["FIXED_TIME", "Fixed time", 100],
    ["FIXED_RANGE", "Fixed range (within 2 hours)", 50],
    ["SIT_IN", "Sponsorship with sit-in interview", 50],
  ];
  for (const [code, name, percent] of surchargeSeed) {
    await prisma.surcharge.upsert({
      where: { code },
      update: {},
      create: { code, name, percent: percent.toFixed(2), isActive: true },
    });
  }

  // 8. Volume discounts
  const discountSeed: Array<[number, number | null, number]> = [
    [100000, 150000, 1.0],
    [150000, 300000, 1.5],
    [300000, 450000, 2.0],
    [450000, 700000, 3.0],
    [700000, 1000000, 3.5],
    [1000000, 2000000, 4.0],
    [2000000, 3000000, 5.0],
    [3000000, 5000000, 7.5],
    [5000000, null, 10.0],
  ];
  for (const [minAmount, maxAmount, percent] of discountSeed) {
    const existing = await prisma.volumeDiscount.findFirst({
      where: {
        minAmount: minAmount.toFixed(2),
        maxAmount: maxAmount === null ? null : maxAmount.toFixed(2),
        percent: percent.toFixed(2),
      },
    });
    if (!existing) {
      await prisma.volumeDiscount.create({
        data: {
          minAmount: minAmount.toFixed(2),
          maxAmount: maxAmount === null ? null : maxAmount.toFixed(2),
          percent: percent.toFixed(2),
        },
      });
    }
  }

  // 9. Tax settings
  await prisma.taxSetting.upsert({
    where: { code: "VAT" },
    update: {},
    create: { code: "VAT", percent: "7.50" },
  });
  await prisma.taxSetting.upsert({
    where: { code: "NBC_LEVY" },
    update: {},
    create: { code: "NBC_LEVY", percent: "1.50" },
  });

  // 10. Example rates from the SQL seed (Cool FM spots + flat news mention)
  const coolFm = stations.get("Cool FM");
  const spotCategory = categories.get("SPOT");
  if (coolFm && spotCategory) {
    const rateSeed: Array<[string, string, number]> = [
      ["15S", "MORNING", 3750],
      ["15S", "AFTERNOON", 3250],
      ["15S", "EVENING", 3750],
      ["15S", "NIGHT", 3000],
      ["15S", "WEEKEND", 2500],
      ["30S", "MORNING", 5875],
      ["30S", "AFTERNOON", 5125],
      ["30S", "EVENING", 5875],
      ["30S", "NIGHT", 4750],
      ["30S", "WEEKEND", 3750],
      ["45S", "MORNING", 7375],
      ["45S", "AFTERNOON", 6375],
      ["45S", "EVENING", 7375],
      ["45S", "NIGHT", 6000],
      ["45S", "WEEKEND", 4875],
      ["60S", "MORNING", 9375],
      ["60S", "AFTERNOON", 8500],
      ["60S", "EVENING", 9375],
      ["60S", "NIGHT", 8000],
      ["60S", "WEEKEND", 7250],
    ];
    for (const [optCode, slotCode, price] of rateSeed) {
      const option = options.get("SPOT")?.get(optCode);
      const slot = timeSlots.get(slotCode);
      if (!option || !slot) continue;
      const existing = await prisma.adRate.findFirst({
        where: {
          stationId: coolFm.id,
          optionId: option.id,
          timeSlotId: slot.id,
          isActive: true,
        },
      });
      if (!existing) {
        await prisma.adRate.create({
          data: {
            stationId: coolFm.id,
            optionId: option.id,
            timeSlotId: slot.id,
            price: price.toFixed(2),
            currency: "NGN",
            effectiveFrom: effectiveDate,
            isActive: true,
          },
        });
      }
    }
  }

  const newsMention = options.get("NEWS_MENTION")?.get("STD");
  if (coolFm && newsMention) {
    const existing = await prisma.adRate.findFirst({
      where: {
        stationId: coolFm.id,
        optionId: newsMention.id,
        timeSlotId: null,
        isActive: true,
      },
    });
    if (!existing) {
      await prisma.adRate.create({
        data: {
          stationId: coolFm.id,
          optionId: newsMention.id,
          timeSlotId: null,
          price: "50000.00",
          currency: "NGN",
          effectiveFrom: effectiveDate,
          isActive: true,
        },
      });
    }
  }

  console.log("📻 Radio adverts seed completed.");
}

const isDirectRun = (() => {
  const entry = process.argv[1]?.replace(/\\/g, "/") ?? "";
  return (
    entry.endsWith("scripts/seed-radio-adverts.ts") ||
    entry.endsWith("scripts/seed-radio-adverts.js")
  );
})();

if (isDirectRun) {
  const prisma = new PrismaClient();
  seedRadioAdverts(prisma)
    .catch((error) => {
      console.error("Radio adverts seeding failed:", error);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
