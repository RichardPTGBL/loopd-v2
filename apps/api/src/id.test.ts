import assert from "node:assert/strict";
import test from "node:test";
import { z } from "zod";
import { newId } from "./auth/id";

test("newId returns a UUIDv7 that the token schema accepts", () => {
  for (let i = 0; i < 20; i += 1) {
    const id = newId(1_700_000_000_000 + i);
    assert.equal(z.uuid().safeParse(id).success, true, id);
    assert.equal(id[14], "7", id);
    assert.match(id[19] ?? "", /^[89ab]$/, id);
  }
});
