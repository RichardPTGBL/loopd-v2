import assert from "node:assert/strict";
import test from "node:test";
import {
  addUtcDays,
  eventActiveDays,
  isLaterUtcDate,
  planUnitAmountPenceInclusive,
  planUpgradeAmountPenceInclusive,
  timeAddon,
  timeAddonUnitAmountPenceInclusive,
} from "./plan-config";

test("plan upgrade charges full target from free and delta from plus to pro", () => {
  assert.equal(planUpgradeAmountPenceInclusive("free", "plus"), planUnitAmountPenceInclusive("plus"));
  assert.equal(planUpgradeAmountPenceInclusive("free", "pro"), planUnitAmountPenceInclusive("pro"));
  assert.equal(
    planUpgradeAmountPenceInclusive("plus", "pro"),
    planUnitAmountPenceInclusive("pro") - planUnitAmountPenceInclusive("plus"),
  );
  assert.equal(planUpgradeAmountPenceInclusive("pro", "plus"), null);
  assert.equal(planUpgradeAmountPenceInclusive("plus", "plus"), null);
});

test("event duration and the time add-on follow the plan", () => {
  assert.equal(eventActiveDays.free, 7);
  assert.equal(eventActiveDays.plus, 30);
  assert.equal(eventActiveDays.pro, 90);
  const start = new Date("2026-06-01T15:00:00.000Z");
  assert.equal(addUtcDays(start, 7).toISOString(), "2026-06-08T15:00:00.000Z");
  assert.equal(timeAddon.free.amountGbpExVat, 20);
  assert.equal(timeAddon.free.days, 14);
  assert.equal(timeAddon.pro.amountGbpExVat, 30);
  assert.equal(timeAddon.pro.days, 30);
  assert.equal(timeAddonUnitAmountPenceInclusive("plus"), 2400);
  assert.equal(timeAddonUnitAmountPenceInclusive("pro"), 3600);
  assert.equal(isLaterUtcDate("2026-06-02", new Date("2026-06-01T23:00:00.000Z")), true);
  assert.equal(isLaterUtcDate("2026-06-01", new Date("2026-06-01T23:00:00.000Z")), false);
});
