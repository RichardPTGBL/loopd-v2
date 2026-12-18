import { Suspense } from "react";
import { LoadingText } from "../../components/loading-text";
import { MemberAuth } from "../../components/member-auth";

export default function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string; next?: string }>;
}) {
  return (
    <Suspense fallback={<LoadingText message="common.loading" />}>
      <VerifyEmailScreen searchParams={searchParams} />
    </Suspense>
  );
}

async function VerifyEmailScreen({
  searchParams,
}: {
  searchParams: Promise<{ email?: string; next?: string }>;
}) {
  const params = await searchParams;
  return (
    <MemberAuth
      mode="verify"
      initialEmail={params.email ?? ""}
      nextPath={params.next ?? "/events"}
    />
  );
}
