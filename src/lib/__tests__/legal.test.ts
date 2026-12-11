import test from "node:test";
import assert from "node:assert/strict";
import { hasAcceptedCurrentLegalTerms, legalAcceptancePath, safeNextPath } from "../legal";
import { PRIVACY_VERSION, TERMS_VERSION } from "@/content/legal";

test("current versions are accepted only when both match", () => {
  assert.equal(
    hasAcceptedCurrentLegalTerms({
      termsVersion: TERMS_VERSION,
      privacyVersion: PRIVACY_VERSION,
    }),
    true
  );

  assert.equal(
    hasAcceptedCurrentLegalTerms({
      termsVersion: "0.9",
      privacyVersion: PRIVACY_VERSION,
    }),
    false
  );

  assert.equal(
    hasAcceptedCurrentLegalTerms({
      termsVersion: TERMS_VERSION,
      privacyVersion: null,
    }),
    false
  );
});

test("safeNextPath rejects external and protocol-relative targets", () => {
  assert.equal(safeNextPath("/portal/dashboard"), "/portal/dashboard");
  assert.equal(safeNextPath("https://evil.example"), "/portal/dashboard");
  assert.equal(safeNextPath("//evil.example"), "/portal/dashboard");
  assert.equal(safeNextPath("javascript:alert(1)"), "/portal/dashboard");
  assert.equal(safeNextPath(null, "/booster"), "/booster");
});

test("legalAcceptancePath encodes its target", () => {
  assert.equal(
    legalAcceptancePath("/portal/campaigns?tab=live"),
    "/legal/accept?next=%2Fportal%2Fcampaigns%3Ftab%3Dlive"
  );
});
