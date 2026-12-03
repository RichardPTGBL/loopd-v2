import assert from "node:assert/strict";
import test from "node:test";
import { encodeAgencySignupCode, isValidAgencySignupCode } from "./agency-signup-code";

test("encodeAgencySignupCode is stable base64url", () => {
  assert.equal(encodeAgencySignupCode("loopd-agency"), "bG9vcGQtYWdlbmN5");
  assert.equal(encodeAgencySignupCode("a+b/c=").includes("+"), false);
  assert.equal(encodeAgencySignupCode("a+b/c=").includes("/"), false);
});

test("isValidAgencySignupCode accepts base64url and standard base64", () => {
  const secret = "support-invite-secret";
  const urlToken = encodeAgencySignupCode(secret);
  assert.equal(isValidAgencySignupCode(urlToken, secret), true);
  assert.equal(isValidAgencySignupCode(btoa(secret), secret), true);
  assert.equal(isValidAgencySignupCode("wrong", secret), false);
  assert.equal(isValidAgencySignupCode(urlToken, ""), false);
  assert.equal(isValidAgencySignupCode(urlToken, undefined), false);
  assert.equal(isValidAgencySignupCode(null, secret), false);
});
