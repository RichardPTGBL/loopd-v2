import { MemberAuth } from "../../components/member-auth";

export default async function VerifyEmailPage({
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
