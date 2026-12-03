import { Suspense } from "react";
import { MemberAuth } from "../../components/member-auth";

export default function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  return (
    <Suspense fallback={<p>Loading…</p>}>
      <SignUpScreen searchParams={searchParams} />
    </Suspense>
  );
}

async function SignUpScreen({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const params = await searchParams;
  return <MemberAuth mode="sign-up" nextPath={params.next ?? "/events"} />;
}
