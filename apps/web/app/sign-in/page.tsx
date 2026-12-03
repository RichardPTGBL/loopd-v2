import { Suspense } from "react";
import { MemberAuth } from "../../components/member-auth";

export default function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  return (
    <Suspense fallback={<p>Loading…</p>}>
      <SignInScreen searchParams={searchParams} />
    </Suspense>
  );
}

async function SignInScreen({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const params = await searchParams;
  return <MemberAuth mode="sign-in" nextPath={params.next ?? "/events"} />;
}
