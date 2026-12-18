import { hasMessage, type MessageKey } from "@loopd/i18n";

/** Formats an ISO date for the UI language. English keeps the browser's own date format. */
export function formatDate(locale: string, value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString(locale === "en" ? undefined : locale);
}

type Translate = (key: MessageKey, vars?: Record<string, string | number>) => string;

/** Translates an API status value (active, suspended, ...); unknown values pass through. */
export function statusText(translate: Translate, value: string): string {
  const key = `status.${value}`;
  return hasMessage(key) ? translate(key) : value;
}

/** Formats a pound amount for the UI language. */
export function formatPounds(locale: string, value: number): string {
  return new Intl.NumberFormat(locale, { style: "currency", currency: "GBP" }).format(value);
}

/** Formats a byte count (string or number) as B, kB, MB or GB for the UI language. */
export function formatBytes(locale: string, value: string | number): string {
  const bytes = Number(value);
  if (!Number.isFinite(bytes)) {
    return String(value);
  }
  const units = [["gigabyte", 1e9], ["megabyte", 1e6], ["kilobyte", 1e3]] as const;
  const [unit, size] = units.find(([, step]) => bytes >= step) ?? (["byte", 1] as const);
  return new Intl.NumberFormat(locale, { style: "unit", unit, unitDisplay: "short", maximumFractionDigits: 1 }).format(bytes / size);
}
