import Link from "next/link";
import { Suspense } from "react";
import {
  isAgencyBillingInterval,
  isAgencyBundleSize,
  isValidAgencySignupCode,
  type AgencyBillingInterval,
  type AgencyBundleSize,
} from "@loopd/domain";
import { buttonVariants } from "@loopd/ui/components/button";
import { AgencySignup } from "../../../components/agency-signup";

export default function AgencySignupPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string; bundle?: string; interval?: string }>;
}) {
  return (
    <Suspense fallback={<p className="px-6 py-8 text-sm text-muted-foreground">Loading…</p>}>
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
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-4 px-5 py-12">
      <p className="font-display text-3xl font-extrabold tracking-tight">Loopd</p>
      <div className="glass flex flex-col gap-4 rounded-2xl p-6">
        <h1 className="text-2xl font-bold">Agency signup</h1>
        <p className="text-sm text-muted-foreground">
          You need a valid invite code to access this page. Contact Loopd support if you were expecting a
          link.
        </p>
        <Link href="/" className={buttonVariants({ className: "self-start" })}>
          Return to homepage
        </Link>
      </div>
    </main>
  );
}
