export {
  earlyLocaleCodes,
  fallbackLocale,
  localeCodes,
  localeSchema,
  rtlLocaleCodes,
} from "@loopd/domain";

export type { Locale } from "@loopd/domain";

export { documentDirection, isRtl, normalizeLocale } from "./locale";
export { languageLabels, t } from "./messages";
export type { MessageKey } from "./messages";
