import { z } from "zod";

export const localeCodes = [
  "en",
  "fr",
  "es",
  "de",
  "ru",
  "vi",
  "it",
  "hi",
  "ar",
  "pl",
  "tr",
] as const;

export const localeSchema = z.enum(localeCodes);

export const earlyLocaleCodes = ["en", "de", "ar"] as const;

export const fallbackLocale = "en" as const;

export const rtlLocaleCodes = ["ar"] as const;

export type Locale = z.infer<typeof localeSchema>;
