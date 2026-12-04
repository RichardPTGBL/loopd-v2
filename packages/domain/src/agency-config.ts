import { planVatRate } from "./plan-config";

export type AgencyBundleSize = 5 | 10 | 20;

export type AgencyBillingInterval = "monthly" | "annual";

export type AgencyBundle = {
  seats: AgencyBundleSize;
  monthlyGbp: number;
  storageBytes: number;
};

const gb = 1_000_000_000;

/** Annual pays for this many months; term length is still 12 (two months free). */
export const agencyAnnualPaidMonths = 10;
export const agencyAnnualTermMonths = 12;

export const agencyBundles: Record<AgencyBundleSize, AgencyBundle> = {
  5: { seats: 5, monthlyGbp: 40, storageBytes: 50 * gb },
  10: { seats: 10, monthlyGbp: 70, storageBytes: 100 * gb },
  20: { seats: 20, monthlyGbp: 120, storageBytes: 250 * gb },
};

/** Ex-VAT monthly contribution of one open agency bundle. Billing-suspended agencies contribute nothing. */
export function agencyDirectoryMrrGbp(input: {
  bundleSize: number | null;
  interval: string | null;
  stripeSubscriptionId: string | null;
  suspensionReason: string | null;
}): number {
  if (!input.stripeSubscriptionId || input.suspensionReason === "billing") {
    return 0;
  }
  const bundle = input.bundleSize === null ? null : agencyBundleFor(input.bundleSize);
  if (!bundle) {
    return 0;
  }
  if (input.interval === "monthly") {
    return bundle.monthlyGbp;
  }
  if (input.interval === "annual") {
    return (bundle.monthlyGbp * agencyAnnualPaidMonths) / agencyAnnualTermMonths;
  }
  return 0;
}

/** Ex-VAT price of this agency's own bundle. Annual is ten months paid, not the platform MRR. */
export function agencyBundlePriceGbp(input: {
  bundleSize: number | null;
  interval: string | null;
}): number | null {
  const bundle = input.bundleSize === null ? null : agencyBundleFor(input.bundleSize);
  if (!bundle) {
    return null;
  }
  if (input.interval === "monthly") {
    return bundle.monthlyGbp;
  }
  if (input.interval === "annual") {
    return bundle.monthlyGbp * agencyAnnualPaidMonths;
  }
  return null;
}

export function agencyBundleFor(size: number): AgencyBundle | null {
  if (size === 5 || size === 10 || size === 20) {
    return agencyBundles[size];
  }
  return null;
}

export function isAgencyBundleSize(value: number): value is AgencyBundleSize {
  return value === 5 || value === 10 || value === 20;
}

export function isAgencyBillingInterval(value: string): value is AgencyBillingInterval {
  return value === "monthly" || value === "annual";
}

function gbpToPenceInclusive(exVatGbp: number): number {
  return Math.round(exVatGbp * (1 + planVatRate) * 100);
}

/** Stripe unit_amount in pence, VAT included (tax_behavior inclusive). */
export function agencyBundleUnitAmountPenceInclusive(
  size: AgencyBundleSize,
  interval: AgencyBillingInterval = "monthly",
): number {
  const months = interval === "annual" ? agencyAnnualPaidMonths : 1;
  return gbpToPenceInclusive(agencyBundles[size].monthlyGbp * months);
}

/**
 * Calendar months consumed in an annual term, counting the current partial month as a full month.
 * Month 0 of the term is always at least 1 once the period has started.
 */
export function agencyAnnualMonthsConsumed(
  periodStart: Date,
  now: Date = new Date(),
): number {
  if (now.getTime() < periodStart.getTime()) {
    return 0;
  }
  const years = now.getUTCFullYear() - periodStart.getUTCFullYear();
  const months = years * 12 + (now.getUTCMonth() - periodStart.getUTCMonth());
  // Any day into the current calendar month counts as that month fully used.
  return Math.min(agencyAnnualTermMonths, Math.max(1, months + 1));
}

export function agencyAnnualMonthsRemaining(
  periodStart: Date,
  periodEnd: Date,
  now: Date = new Date(),
): number {
  if (now.getTime() >= periodEnd.getTime()) {
    return 0;
  }
  return Math.max(0, agencyAnnualTermMonths - agencyAnnualMonthsConsumed(periodStart, now));
}

/**
 * Immediate annual upgrade charge: price delta for the remainder of the year.
 * Current partial month counts as a full month already used (no day-level credit).
 * Returns null when the target is not a larger bundle.
 */
export function agencyBundleUpgradeAmountPenceInclusive(input: {
  fromSize: AgencyBundleSize;
  toSize: AgencyBundleSize;
  periodStart: Date;
  periodEnd: Date;
  now?: Date;
}): number | null {
  if (input.toSize <= input.fromSize) {
    return null;
  }
  const remaining = agencyAnnualMonthsRemaining(
    input.periodStart,
    input.periodEnd,
    input.now ?? new Date(),
  );
  if (remaining <= 0) {
    return 0;
  }
  const fromAnnual = agencyBundles[input.fromSize].monthlyGbp * agencyAnnualPaidMonths;
  const toAnnual = agencyBundles[input.toSize].monthlyGbp * agencyAnnualPaidMonths;
  const deltaExVat = (toAnnual - fromAnnual) * (remaining / agencyAnnualTermMonths);
  return gbpToPenceInclusive(deltaExVat);
}

/**
 * Immediate annual downgrade refund: price delta for the remainder of the year
 * (mirror of upgrade). Partial current month counts as fully used.
 * Returns null when the target is not a smaller bundle.
 */
export function agencyBundleDowngradeRefundPenceInclusive(input: {
  fromSize: AgencyBundleSize;
  toSize: AgencyBundleSize;
  periodStart: Date;
  periodEnd: Date;
  now?: Date;
}): number | null {
  if (input.toSize >= input.fromSize) {
    return null;
  }
  const remaining = agencyAnnualMonthsRemaining(
    input.periodStart,
    input.periodEnd,
    input.now ?? new Date(),
  );
  if (remaining <= 0) {
    return 0;
  }
  const fromAnnual = agencyBundles[input.fromSize].monthlyGbp * agencyAnnualPaidMonths;
  const toAnnual = agencyBundles[input.toSize].monthlyGbp * agencyAnnualPaidMonths;
  const deltaExVat = (fromAnnual - toAnnual) * (remaining / agencyAnnualTermMonths);
  return gbpToPenceInclusive(deltaExVat);
}

export function addAgencyAnnualPeriodEnd(periodStart: Date): Date {
  const end = new Date(periodStart.getTime());
  end.setUTCMonth(end.getUTCMonth() + agencyAnnualTermMonths);
  return end;
}
