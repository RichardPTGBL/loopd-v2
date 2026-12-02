import Link from "next/link";

export default async function InvitePage({ params }: { params: Promise<{ inviteId: string }> }) {
  const { inviteId } = await params;
  return (
    <main className="mx-auto min-h-screen max-w-lg px-5 py-10">
      <h1 className="text-3xl font-extrabold">Editor invite</h1>
      <p className="mt-4 text-[#666666]">
        Sign in with your Loopd account, then return here to accept this invite. Accept wiring is next.
      </p>
      <p className="mt-6">
        <Link className="font-semibold text-[#ff4d6d]" href="/sign-in">
          Sign in
        </Link>
        {" · "}
        <Link className="font-semibold text-[#ff4d6d]" href="/sign-up">
          Create account
        </Link>
      </p>
      <p className="mt-6 text-sm text-[#666666]">Invite id: {inviteId}</p>
    </main>
  );
}
