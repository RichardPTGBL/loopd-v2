import { Suspense } from "react";
import { LoadingText } from "../../../components/loading-text";
import {
  isAgencyBillingInterval,
  isAgencyBundleSize,
  isValidAgencySignupCode,
  type AgencyBillingInterval,
  type AgencyBundleSize,
} from "@loopd/domain";
import { AgencySignup, AgencySignupCodeRequired } from "../../../components/agency-signup";

export default function AgencySignupPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string; bundle?: string; interval?: string }>;
}) {
  return (
    <Suspense fallback={<LoadingText message="common.loading" />}>
      <AgencySignupGate searchParams={searchParams} />
    </Suspense>
  );
}

async function AgencySignupGate({
  searchParams,
}: {
  searchParams: Promise<{ code?: string; bundle?: string; interval?: string }>;
}) {
  const params = await searchParams;
  const secret = process.env.AGENCY_SIGNUP_CODE;
  if (!isValidAgencySignupCode(params.code, secret) || !params.code) {
    return <AgencySignupCodeRequired />;
  }

  const parsedBundle = Number(params.bundle);
  const initialBundle: AgencyBundleSize = isAgencyBundleSize(parsedBundle) ? parsedBundle : 5;
  const initialInterval: AgencyBillingInterval =
    params.interval && isAgencyBillingInterval(params.interval) ? params.interval : "annual";

  return (
    <AgencySignup
      code={params.code}
      initialBundle={initialBundle}
      initialInterval={initialInterval}
    />
  );
}
