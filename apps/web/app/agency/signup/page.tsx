import Link from "next/link";
import { Suspense } from "react";
import {
  isAgencyBillingInterval,
  isAgencyBundleSize,
  isValidAgencySignupCode,
  type AgencyBillingInterval,
  type AgencyBundleSize,
} from "@loopd/domain";
import { AgencySignup } from "../../../components/agency-signup";

export default function AgencySignupPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string; bundle?: string; interval?: string }>;
}) {
  return (
    <Suspense fallback={<p className="px-6 py-8 text-sm text-[#666666]">Loading…</p>}>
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

function AgencySignupCodeRequired() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-5 py-12">
      <p className="text-3xl font-extrabold tracking-tight">Loopd</p>
      <h1 className="mt-6 text-2xl font-bold">Agency signup</h1>
      <p className="mt-2 text-sm text-[#666666]">
        You need a valid invite code to access this page. Contact Loopd support if you were expecting a
        link.
      </p>
      <Link
        href="/"
        className="mt-8 inline-flex w-fit items-center justify-center rounded-md bg-[#3D38F5] px-4 py-2.5 text-sm font-semibold text-white"
      >
        Return to homepage
      </Link>
    </main>
  );
}