import { hasMessage, type MessageKey } from "@loopd/i18n";

/** Formats an ISO date for the UI language. English keeps the browser's own date format. */
export function formatDate(locale: string, value: string): string {  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString(locale === "en" ? undefined : locale);
}

type Translate = (key: MessageKey, vars?: Record<string, string | number>) => string;

/** Translates an API status value (active, suspended, ...); unknown values pass through. */
export function statusText(translate: Translate, value: string): string {
  const key = `status.${value}`;
  return hasMessage(key) ? translate(key) : value;
}
