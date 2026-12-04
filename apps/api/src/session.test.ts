import assert from "node:assert/strict";
import test from "node:test";
import type { LoopdAuth } from "./auth/create-auth";
import {
  clearBetterAuthCookie,
  hasSessionCookie,
  resolveAccountId,
} from "./session";

test("https session cookie is a Loopd session and is passed to Better Auth", async () => {
  assert.equal(hasSessionCookie("__Secure-loopd.session=signed"), true);
  assert.equal(hasSessionCookie("loopd.session=signed"), true);

  let forwarded = "";
  const auth = {
    api: {
      getSession: async ({ headers }: { headers: Headers }) => {
        forwarded = headers.get("cookie") ?? "";
        return {
          user: { id: "acct-1" },
          session: { activeAccountId: "acct-1" },
        };
      },
    },
  } as unknown as LoopdAuth;

  const accountId = await resolveAccountId({
    cookieHeader: "__Secure-loopd.session=signed",
    sessionSecret: "secret",
    auth,
  });
  assert.equal(accountId, "acct-1");
  assert.equal(forwarded, "__Secure-loopd.session=signed");
});

test("sign-out clears the https session cookie", () => {
  const cleared = clearBetterAuthCookie().join("\n");
  assert.match(cleared, /loopd\.session=;/);
  assert.match(cleared, /__Secure-loopd\.session=;.*Secure/);
});
