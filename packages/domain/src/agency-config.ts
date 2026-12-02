export type AgencyBundleSize = 5 | 10 | 20;

export type AgencyBundle = {
  seats: AgencyBundleSize;
  monthlyGbp: number;
  storageBytes: number;
};

const gb = 1_000_000_000;

export const agencyBundles: Record<AgencyBundleSize, AgencyBundle> = {
  5: { seats: 5, monthlyGbp: 40, storageBytes: 50 * gb },
  10: { seats: 10, monthlyGbp: 70, storageBytes: 100 * gb },
  20: { seats: 20, monthlyGbp: 120, storageBytes: 250 * gb },
};

export function agencyBundleFor(size: number): AgencyBundle | null {
  if (size === 5 || size === 10 || size === 20) {
    return agencyBundles[size];
  }
  return null;
}
