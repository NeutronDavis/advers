import test from "node:test";
import assert from "node:assert/strict";
import {
  channelInventorySchema,
  channelRateSchema,
  channelSlotSchema,
} from "../validations/channels";

const billboardBase = {
  channel: "DIGITAL_BILLBOARD" as const,
  name: "Lekki Toll Gate Mega Screen",
  city: "Lagos",
  state: "Lagos State",
  locationDetails: "Lekki-Epe Expressway, opposite Phase 1 Toll Gate",
  dimension: "18m x 6m",
  orientation: "LANDSCAPE" as const,
  availableSlots: 4,
  ratePerUnit: 25000,
  unitType: "per_day",
  vendorName: "Elevate Media Network Limited",
  status: "OPERATIONAL" as const,
};

test("billboard placement requires company/location/dimension", () => {
  const valid = channelInventorySchema.safeParse(billboardBase);
  assert.equal(valid.success, true);

  const missingDimension = channelInventorySchema.safeParse({
    ...billboardBase,
    dimension: "",
  });
  assert.equal(missingDimension.success, false);
  assert.match(
    missingDimension.success ? "" : missingDimension.error.issues[0].message,
    /dimension/i
  );

  const missingCompany = channelInventorySchema.safeParse({
    ...billboardBase,
    vendorName: "",
  });
  assert.equal(missingCompany.success, false);
});

test("billboard placement requires orientation and a daily/weekly/monthly billing period", () => {
  const missingOrientation = channelInventorySchema.safeParse({
    ...billboardBase,
    orientation: "",
  });
  assert.equal(missingOrientation.success, false);

  const invalidUnit = channelInventorySchema.safeParse({
    ...billboardBase,
    unitType: "per_spot_30s",
  });
  assert.equal(invalidUnit.success, false);

  const withoutAvailableSlots = channelInventorySchema.safeParse({
    ...billboardBase,
    availableSlots: undefined,
  });
  assert.equal(withoutAvailableSlots.success, true);

  const portraitMonthly = channelInventorySchema.safeParse({
    ...billboardBase,
    channel: "STATIC_BILLBOARD",
    orientation: "PORTRAIT",
    unitType: "per_month",
  });
  assert.equal(portraitMonthly.success, true);
});

test("non-billboard placement can omit dimension", () => {
  const result = channelInventorySchema.safeParse({
    channel: "TELEVISION",
    name: "Channels TV Prime News",
    city: "Lagos",
    state: "Lagos State",
    locationDetails: "Prime news broadcast block",
    availableSlots: 2,
    ratePerUnit: 95000,
    unitType: "per_spot_30s",
    vendorName: "Channels Media Group",
    status: "OPERATIONAL",
  });
  assert.equal(result.success, true);
});

test("slot validation checks capacity and rate shape", () => {
  const result = channelSlotSchema.safeParse({
    inventoryId: "inv_1",
    label: "Morning drive",
    rate: "15000",
    unitType: "per_spot_30s",
    capacity: "2",
    booked: "1",
    status: "AVAILABLE",
  });
  assert.equal(result.success, true);

  const invalid = channelSlotSchema.safeParse({
    inventoryId: "inv_1",
    label: "Bad slot",
    rate: -50,
    unitType: "per_spot_30s",
    capacity: 0,
    booked: 0,
    status: "AVAILABLE",
  });
  assert.equal(invalid.success, false);
});

test("rate updates require a target and a value", () => {
  const valid = channelRateSchema.safeParse({
    inventoryId: "inv_1",
    ratePerUnit: 30000,
  });
  assert.equal(valid.success, true);

  const noTarget = channelRateSchema.safeParse({ ratePerUnit: 30000 });
  assert.equal(noTarget.success, false);

  const noValue = channelRateSchema.safeParse({ slotId: "slot_1" });
  assert.equal(noValue.success, false);
});
