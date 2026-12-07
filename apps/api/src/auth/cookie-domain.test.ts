import assert from "node:assert/strict";
import test from "node:test";
import { sharedCookieDomain } from "./cookie-domain";

test("staging web and API share the myloopd.com cookie", () => {
  assert.equal(
    sharedCookieDomain("https://app2.myloopd.com", "https://apiv2.myloopd.com"),
    ".myloopd.com",
  );
});

test("one host and local addresses stay host-only", () => {
  assert.equal(sharedCookieDomain("https://apiv2.myloopd.com", "https://apiv2.myloopd.com"), undefined);
  assert.equal(sharedCookieDomain("http://127.0.0.1:3000", "http://127.0.0.1:3001"), undefined);
  assert.equal(sharedCookieDomain("http://localhost:3000", "http://127.0.0.1:3001"), undefined);
});
