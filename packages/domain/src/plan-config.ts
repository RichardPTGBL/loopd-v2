export type PlanName = "free" | "plus" | "pro";

export type PlanLimits = {
  itemCap: number | null;
  storageBytes: number | null;
  photoDpi: number | null;
  photoMaxBytes: number | null;
  videoSeconds: number;
  videoBytes: number;
};

const gb = 1_000_000_000;
const mb = 1_000_000;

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

export function limitsFor(level: string): PlanLimits {
  if (level === "plus" || level === "pro" || level === "free") {
    return planConfig[level];
  }
  return planConfig.free;
}
