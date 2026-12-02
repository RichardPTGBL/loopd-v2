import { MemberAuth } from "../../components/member-auth";

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const params = await searchParams;
  return <MemberAuth mode="sign-in" nextPath={params.next ?? "/events"} />;
}
