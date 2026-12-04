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

/** Active days from the start date. Free cannot be bought for a later start. */
export const eventActiveDays: Record<PlanName, number> = {
  free: 7,
  plus: 30,
  pro: 90,
};

/** Days after event_end_at before the event and its media are deleted. */
export const eventDeletionDelayDays = 7;

export const timeAddon: Record<PlanName, { days: number; amountGbpExVat: number; label: string }> = {
  free: { days: 14, amountGbpExVat: 20, label: "Loopd Time Add-on" },
  plus: { days: 14, amountGbpExVat: 20, label: "Loopd Time Add-on" },
  pro: { days: 30, amountGbpExVat: 30, label: "Loopd Time Add-on" },
};

export function addUtcDays(start: Date, days: number): Date {
  const end = new Date(start.getTime());
  end.setUTCDate(end.getUTCDate() + days);
  return end;
}

/** UTC midnight for a calendar date. Returns null when the date is not a real day. */
export function utcMidnight(day: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) {
    return null;
  }
  const date = new Date(`${day}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== day) {
    return null;
  }
  return date;
}

/** A later start is a UTC calendar day after today. */
export function isLaterUtcDate(day: string, now = new Date()): boolean {
  const date = utcMidnight(day);
  if (!date) {
    return false;
  }
  return day > now.toISOString().slice(0, 10);
}

export function timeAddonFor(level: string): { days: number; amountGbpExVat: number; label: string } | null {
  if (level === "free" || level === "plus" || level === "pro") {
    return timeAddon[level];
  }
  return null;
}

export function timeAddonUnitAmountPenceInclusive(level: string): number | null {
  const addon = timeAddonFor(level);
  if (!addon) {
    return null;
  }
  return Math.round(addon.amountGbpExVat * (1 + planVatRate) * 100);
}
