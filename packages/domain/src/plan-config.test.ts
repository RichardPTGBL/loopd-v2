import assert from "node:assert/strict";
import test from "node:test";
import {
  planUnitAmountPenceInclusive,
  planUpgradeAmountPenceInclusive,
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
