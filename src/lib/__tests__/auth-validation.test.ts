import test from "node:test";
import assert from "node:assert/strict";
import { SignupSchema } from "../validations/auth";

const BASE_SIGNUP = {
  name: "Ada Obi",
  email: "ada@example.com",
  phone: "+234 801 234 5678",
  password: "password123",
  terms: true,
};

test("signup schema accepts advertiser and booster account types", () => {
  assert.equal(
    SignupSchema.safeParse({
      ...BASE_SIGNUP,
      accountType: "ADVERTISER",
    }).success,
    true
  );
  assert.equal(
    SignupSchema.safeParse({
      ...BASE_SIGNUP,
      accountType: "BOOSTER",
    }).success,
    true
  );
  assert.equal(
    SignupSchema.safeParse({
      ...BASE_SIGNUP,
      accountType: "ADMIN",
    }).success,
    false
  );
});

test("signup schema defaults omitted account type to advertiser", () => {
  const parsed = SignupSchema.safeParse(BASE_SIGNUP);
  assert.equal(parsed.success, true);
  if (parsed.success) {
    assert.equal(parsed.data.accountType, "ADVERTISER");
  }
});
