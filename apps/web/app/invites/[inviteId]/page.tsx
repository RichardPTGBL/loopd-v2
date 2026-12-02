export default async function InvitePage({ params }: { params: Promise<{ inviteId: string }> }) {
  const { inviteId } = await params;
  return (
    <main className="mx-auto min-h-screen max-w-lg px-5 py-10">
      <h1 className="text-3xl font-extrabold">Editor invite</h1>
      <p className="mt-4 text-[#666666]">
        This invite is saved. Accepting it will open once Loopd member sign-in is ready.
      </p>
      <p className="mt-6 text-sm text-[#666666]">Invite id: {inviteId}</p>
    </main>
  );
}
