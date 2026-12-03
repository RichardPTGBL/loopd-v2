export type PlanName = "free" | "plus" | "pro";
export type PaidPlanName = "plus" | "pro";

export type PlanLimits = {
  itemCap: number | null;
  storageBytes: number | null;
  photoDpi: number | null;
  photoMaxBytes: number | null;
  videoSeconds: number;
  videoBytes: number;
};

/** Document 03 E-13 — prices before VAT. */
export type PlanPrice = {
  amountGbpExVat: number;
  label: string;
};

const gb = 1_000_000_000;
const mb = 1_000_000;

export const planVatRate = 0.2;

export const planConfig: Record<PlanName, PlanLimits> = {
  free: {
    itemCap: 100,
    storageBytes: gb,
    photoDpi: 96,
    photoMaxBytes: null,
    videoSeconds: 15,
    videoBytes: 15 * mb,
  },
  plus: {
    itemCap: 500,
    storageBytes: 10 * gb,
    photoDpi: 300,
    photoMaxBytes: 3 * mb,
    videoSeconds: 30,
    videoBytes: 30 * mb,
  },
  pro: {
    itemCap: null,
    storageBytes: null,
    photoDpi: null,
    photoMaxBytes: null,
    videoSeconds: 120,
    videoBytes: 120 * mb,
  },
};

export const planPrices: Record<PaidPlanName, PlanPrice> = {
  plus: { amountGbpExVat: 39, label: "Loopd Plus" },
  pro: { amountGbpExVat: 99, label: "Loopd Pro" },
};

export function limitsFor(level: string): PlanLimits {
  if (level === "plus" || level === "pro" || level === "free") {
    return planConfig[level];
  }
  return planConfig.free;
}

/** Stripe unit_amount in pence, VAT included (tax_behavior inclusive). */
export function planUnitAmountPenceInclusive(plan: PaidPlanName): number {
  const exVat = planPrices[plan].amountGbpExVat;
  return Math.round(exVat * (1 + planVatRate) * 100);
}

/**
 * Checkout amount for upgrading from `currentLevel` to `target`.
 * Free → paid charges the full target. Plus → Pro charges only the inclusive delta
 * (Pro minus Plus already paid on that event).
 */
export function planUpgradeAmountPenceInclusive(
  currentLevel: string,
  target: PaidPlanName,
): number | null {
  if (planRank(target) <= planRank(currentLevel)) {
    return null;
  }
  const targetAmount = planUnitAmountPenceInclusive(target);
  if (isPaidPlan(currentLevel)) {
    return targetAmount - planUnitAmountPenceInclusive(currentLevel);
  }
  return targetAmount;
}

export function isPaidPlan(value: string): value is PaidPlanName {
  return value === "plus" || value === "pro";
}

export function planRank(level: string): number {
  if (level === "pro") return 2;
  if (level === "plus") return 1;
  return 0;
}

/** Document 03 E-13a / E-15c — storage add-on parameters. */
export const storageAddon = {
  bytes: 10 * gb,
  amountGbpExVat: 10,
  durationMonths: 3,
  label: "Loopd Storage Add-on",
} as const;

/** Stripe unit_amount in pence, VAT included (tax_behavior inclusive). */
export function storageAddonUnitAmountPenceInclusive(): number {
  return Math.round(storageAddon.amountGbpExVat * (1 + planVatRate) * 100);
}
