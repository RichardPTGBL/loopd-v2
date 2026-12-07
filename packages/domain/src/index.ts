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

export {
  authoryScopes,
  errorBodySchema,
  eventListResponseSchema,
  loopdEventSchema,
  loopdFolderSchema,
  loopdMediaItemSchema,
  mediaListResponseSchema,
  tokenResponseSchema,
} from "./authory-contract";

export {
  addAgencyAnnualPeriodEnd,
  agencyAnnualMonthsConsumed,
  agencyAnnualMonthsRemaining,
  agencyAnnualPaidMonths,
  agencyAnnualTermMonths,
  agencyBundleFor,
  agencyBundlePriceGbp,
  agencyDirectoryMrrGbp,
  agencyBundles,
  agencyBundleDowngradeRefundPenceInclusive,
  agencyBundleUnitAmountPenceInclusive,
  agencyBundleUpgradeAmountPenceInclusive,
  isAgencyBillingInterval,
  isAgencyBundleSize,
} from "./agency-config";
export type { AgencyBillingInterval, AgencyBundle, AgencyBundleSize } from "./agency-config";

export { encodeAgencySignupCode, isValidAgencySignupCode } from "./agency-signup-code";

export {
  accountSwitchBodySchema,
  forgotPasswordBodySchema,
  passwordSchema,
  phoneE164Schema,
  resetPasswordBodySchema,
  signInLinkBodySchema,
  signInLinkConfirmBodySchema,
  signInPasswordBodySchema,
  signUpBodySchema,
  smsChallengeBodySchema,
  smsConfirmBodySchema,
  verifyEmailBodySchema,
  verifyEmailResendBodySchema,
} from "./auth";

export {
  guestFieldSchema,
  guestFieldTypes,
  guestFieldsSchema,
  parseGuestFields,
  validateGuestAnswers,
} from "./guest-fields";
export type { GuestAnswers, GuestField, GuestFieldType } from "./guest-fields";

export {
  addUtcDays,
  eventActiveDays,
  eventDeletionDelayDays,
  isLaterUtcDate,
  isPaidPlan,
  limitsFor,
  planConfig,
  planPrices,
  planRank,
  planUnitAmountPenceInclusive,
  planUpgradeAmountPenceInclusive,
  planVatRate,
  storageAddon,
  storageAddonUnitAmountPenceInclusive,
  timeAddon,
  timeAddonFor,
  timeAddonUnitAmountPenceInclusive,
  utcMidnight,
} from "./plan-config";
export type { PaidPlanName, PlanLimits, PlanName, PlanPrice } from "./plan-config";
