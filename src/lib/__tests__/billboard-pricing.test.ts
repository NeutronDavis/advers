import test from "node:test";
import assert from "node:assert/strict";
import {
  billboardCreativeRule,
  billboardDurationLabel,
  calculateBillboardTotal,
  validateBillboardQuote,
  withBillboardCreativeRules,
} from "../billboard-pricing";
import type { ChannelSpecField } from "../channel-specs";

test("billboard total uses the selected period quantity", () => {
  const daily = validateBillboardQuote({
    unitType: "per_day",
    ratePerUnit: 25000,
    quantity: 3,
  });
  assert.equal(daily.valid, true);
  if (daily.valid) {
    assert.equal(daily.total, 75000);
    assert.equal(daily.duration, "3 days");
  }

  const weekly = validateBillboardQuote({
    unitType: "per_week",
    ratePerUnit: 100000,
    quantity: 2,
  });
  assert.equal(weekly.valid, true);
  if (weekly.valid) {
    assert.equal(weekly.total, 200000);
    assert.equal(weekly.duration, "2 weeks");
  }

  const monthly = validateBillboardQuote({
    unitType: "per_month",
    ratePerUnit: 450000,
    quantity: 1,
  });
  assert.equal(monthly.valid, true);
  if (monthly.valid) {
    assert.equal(monthly.total, 450000);
    assert.equal(monthly.duration, "1 month");
  }
});

test("billboard quote rejects invalid quantities and unsupported units", () => {
  assert.equal(
    validateBillboardQuote({ unitType: "per_week", ratePerUnit: 100000, quantity: 0 }).valid,
    false
  );
  assert.equal(
    validateBillboardQuote({ unitType: "per_week", ratePerUnit: 100000, quantity: 1.5 }).valid,
    false
  );
  assert.equal(
    validateBillboardQuote({ unitType: "per_week", ratePerUnit: 100000, quantity: 53 }).valid,
    false
  );
  assert.equal(
    validateBillboardQuote({ unitType: "per_spot_30s", ratePerUnit: 100000, quantity: 1 }).valid,
    false
  );
  assert.equal(calculateBillboardTotal(100000, 2), 200000);
  assert.equal(billboardDurationLabel("per_week", 1), "1 week");
});

test("billboard creative rules: static images only, digital images or videos", () => {
  const staticRule = billboardCreativeRule("STATIC_BILLBOARD");
  const digitalRule = billboardCreativeRule("DIGITAL_BILLBOARD");
  assert.deepEqual(staticRule?.allowedKinds, ["IMAGE"]);
  assert.deepEqual(digitalRule?.allowedKinds, ["IMAGE", "VIDEO"]);
  assert.equal(billboardCreativeRule("TELEVISION"), null);
});

test("billboard spec fields override generic media-kind restrictions", () => {
  const fields: ChannelSpecField[] = [
    {
      key: "media_file",
      label: "Creative",
      inputType: "FILE",
      required: true,
      mediaKind: "VIDEO",
      accept: "video/mp4,image/jpeg",
      groupName: "Channel requirements",
      sortOrder: 1,
    },
    {
      key: "location",
      label: "Location",
      inputType: "TEXT",
      required: true,
      groupName: "Channel requirements",
      sortOrder: 2,
    },
  ];
  const digital = withBillboardCreativeRules(fields, "DIGITAL_BILLBOARD");
  assert.equal(digital[0].mediaKind, undefined);
  assert.equal(digital[0].accept, "image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime");
  assert.equal(digital[1].mediaKind, undefined);

  const staticFields = withBillboardCreativeRules(fields, "STATIC_BILLBOARD");
  assert.equal(staticFields[0].mediaKind, "IMAGE");
  assert.equal(staticFields[0].accept, "image/jpeg,image/png,image/webp");
});
