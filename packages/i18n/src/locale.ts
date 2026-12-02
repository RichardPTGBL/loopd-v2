import { fallbackLocale, localeCodes, rtlLocaleCodes, type Locale } from "@loopd/domain";

export function normalizeLocale(value: string | null | undefined): Locale {
  if (value && (localeCodes as readonly string[]).includes(value)) {
    return value as Locale;
  }
  return fallbackLocale;
}

export function isRtl(locale: string): boolean {
  return (rtlLocaleCodes as readonly string[]).includes(locale);
}

export function documentDirection(locale: string): "rtl" | "ltr" {
  return isRtl(locale) ? "rtl" : "ltr";
}
