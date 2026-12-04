import assert from "node:assert/strict";
import test from "node:test";
import {
  agencyAnnualMonthsConsumed,
  agencyAnnualMonthsRemaining,
  agencyAnnualPaidMonths,
  agencyBundleDowngradeRefundPenceInclusive,
  agencyBundleUnitAmountPenceInclusive,
  agencyBundleUpgradeAmountPenceInclusive,
  agencyBundlePriceGbp,
  agencyBundles,
  agencyDirectoryMrrGbp,
  planVatRate,
} from "./index";

test("an agency bundle price is the amount that agency pays, not platform MRR", () => {
  assert.equal(agencyBundlePriceGbp({ bundleSize: 5, interval: "monthly" }), 40);
  assert.equal(agencyBundlePriceGbp({ bundleSize: 5, interval: "annual" }), 40 * agencyAnnualPaidMonths);
  assert.equal(agencyBundlePriceGbp({ bundleSize: null, interval: "annual" }), null);
});

test("directory MRR counts monthly price and ten-twelfths of an annual bundle", () => {
  assert.equal(
    agencyDirectoryMrrGbp({
      bundleSize: 5,
      interval: "monthly",
      stripeSubscriptionId: "sub",
      suspensionReason: null,
    }),
    40,
  );
  assert.equal(
    agencyDirectoryMrrGbp({
      bundleSize: 5,
      interval: "annual",
      stripeSubscriptionId: "sub",
      suspensionReason: "voluntary",
    }),
    (40 * agencyAnnualPaidMonths) / 12,
  );
  assert.equal(
    agencyDirectoryMrrGbp({
      bundleSize: 5,
      interval: "monthly",
      stripeSubscriptionId: "sub",
      suspensionReason: "billing",
    }),
    0,
  );
  assert.equal(
    agencyDirectoryMrrGbp({
      bundleSize: 5,
      interval: "monthly",
      stripeSubscriptionId: null,
      suspensionReason: null,
    }),
    0,
  );
});

test("annual checkout charges ten months (two free)", () => {
  const monthly = agencyBundleUnitAmountPenceInclusive(5, "monthly");
  const annual = agencyBundleUnitAmountPenceInclusive(5, "annual");
  assert.equal(monthly, Math.round(40 * (1 + planVatRate) * 100));
  assert.equal(annual, Math.round(40 * agencyAnnualPaidMonths * (1 + planVatRate) * 100));
  assert.equal(annual, monthly * agencyAnnualPaidMonths);
});

test("partial current month counts as a full consumed month", () => {
  const start = new Date(Date.UTC(2026, 0, 15)); // 15 Jan
  assert.equal(agencyAnnualMonthsConsumed(start, new Date(Date.UTC(2026, 0, 20))), 1);
  assert.equal(agencyAnnualMonthsConsumed(start, new Date(Date.UTC(2026, 1, 1))), 2);
  assert.equal(agencyAnnualMonthsConsumed(start, new Date(Date.UTC(2026, 2, 5))), 3);
  assert.equal(agencyAnnualMonthsRemaining(start, new Date(Date.UTC(2027, 0, 15)), new Date(Date.UTC(2026, 2, 5))), 9);
});

test("annual upgrade is pro-rata delta for remaining months", () => {
  const start = new Date(Date.UTC(2026, 0, 1));
  const end = new Date(Date.UTC(2027, 0, 1));
  // Mid March → 3 months used, 9 remaining. Delta annual ex-VAT = (70-40)*10 = 300.
  // Charge = 300 * 9/12 = 225 → incl VAT 270 → 27000 pence.
  const amount = agencyBundleUpgradeAmountPenceInclusive({
    fromSize: 5,
    toSize: 10,
    periodStart: start,
    periodEnd: end,
    now: new Date(Date.UTC(2026, 2, 10)),
  });
  const expectedExVat = (agencyBundles[10].monthlyGbp - agencyBundles[5].monthlyGbp) * agencyAnnualPaidMonths * (9 / 12);
  assert.equal(amount, Math.round(expectedExVat * (1 + planVatRate) * 100));
  assert.equal(
    agencyBundleUpgradeAmountPenceInclusive({
      fromSize: 10,
      toSize: 5,
      periodStart: start,
      periodEnd: end,
    }),
    null,
  );
});

test("annual downgrade refund mirrors upgrade delta", () => {
  const start = new Date(Date.UTC(2026, 0, 1));
  const end = new Date(Date.UTC(2027, 0, 1));
  const now = new Date(Date.UTC(2026, 2, 10));
  const refund = agencyBundleDowngradeRefundPenceInclusive({
    fromSize: 10,
    toSize: 5,
    periodStart: start,
    periodEnd: end,
    now,
  });
  const upgrade = agencyBundleUpgradeAmountPenceInclusive({
    fromSize: 5,
    toSize: 10,
    periodStart: start,
    periodEnd: end,
    now,
  });
  assert.equal(refund, upgrade);
  assert.equal(
    agencyBundleDowngradeRefundPenceInclusive({
      fromSize: 5,
      toSize: 10,
      periodStart: start,
      periodEnd: end,
      now,
    }),
    null,
  );
});
