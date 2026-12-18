import { Suspense } from "react";
import { LoadingText } from "../../../components/loading-text";
import { InviteAccept } from "../../../components/invite-accept";

export default function InvitePage({ params }: { params: Promise<{ inviteId: string }> }) {
  return (
    <Suspense fallback={<LoadingText message="loading.invite" />}>
      <InviteScreen params={params} />
    </Suspense>
  );
}

async function InviteScreen({ params }: { params: Promise<{ inviteId: string }> }) {
  const { inviteId } = await params;
  return <InviteAccept inviteId={inviteId} />;
}
