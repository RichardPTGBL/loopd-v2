import { MemberAuth } from "../../components/member-auth";

export default async function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const params = await searchParams;
  return <MemberAuth mode="sign-up" nextPath={params.next ?? "/events"} />;
}
