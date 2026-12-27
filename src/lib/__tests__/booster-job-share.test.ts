import test from "node:test";
import assert from "node:assert/strict";
import {
  boosterJobConditionLabel,
  boosterJobMetaDescription,
  boosterJobSharePath,
  boosterJobShareSummary,
  boosterJobShareText,
  type BoosterJobShareInfo,
} from "../booster-job-share";

const BASE_JOB: BoosterJobShareInfo = {
  id: "job-123",
  title: "Print and deliver 500 flyers",
  description: "Print 500 full-colour A5 flyers and deliver them to Lekki.",
  categoryLabel: "Logistics jobs",
  isRemote: false,
  location: "Lagos",
  budget: 150000,
  paymentModelLabel: "Fixed job payment",
  deadline: "2026-12-31T00:00:00.000Z",
};

test("booster job share helpers build encoded paths and condition labels", () => {
  assert.equal(boosterJobSharePath("job-123"), "/jobs/job-123");
  assert.equal(boosterJobSharePath("a/b c"), "/jobs/a%2Fb%20c");
  assert.equal(
    boosterJobConditionLabel({ isRemote: true, location: "Lagos" }),
    "Remote"
  );
  assert.equal(
    boosterJobConditionLabel({ isRemote: false, location: "Port Harcourt" }),
    "On-site · Port Harcourt"
  );
});

test("booster job share summary includes category, remote condition, budget and deadline", () => {
  const summary = boosterJobShareSummary(BASE_JOB);
  assert.match(summary, /Logistics jobs/);
  assert.match(summary, /On-site · Lagos/);
  assert.match(summary, /Fixed job payment/);
  assert.match(summary, /150,000/);
  assert.match(summary, /Deadline/);

  const remoteSummary = boosterJobShareSummary({
    ...BASE_JOB,
    isRemote: true,
    deadline: null,
  });
  assert.match(remoteSummary, /Remote/);
  assert.match(remoteSummary, /Flexible deadline/);
});

test("booster job share text and meta description include title and truncate long descriptions", () => {
  assert.match(
    boosterJobShareText(BASE_JOB),
    /^Print and deliver 500 flyers — Logistics jobs/
  );

  const meta = boosterJobMetaDescription({
    ...BASE_JOB,
    description: "A".repeat(400),
  });
  assert.ok(meta.length <= 220);
  assert.ok(meta.endsWith("…"));
  assert.match(meta, /Logistics jobs/);
});
