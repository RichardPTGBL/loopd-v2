import assert from "node:assert/strict";
import test from "node:test";
import { createServer } from "./server";

test("GET /health-check returns ok", async () => {
  const app = await createServer();
  const response = await app.inject({
    method: "GET",
    url: "/health-check",
  });

  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.json(), { status: "ok" });
  await app.close();
});
