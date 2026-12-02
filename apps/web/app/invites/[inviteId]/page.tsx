import { InviteAccept } from "../../../components/invite-accept";

export default async function InvitePage({ params }: { params: Promise<{ inviteId: string }> }) {
  const { inviteId } = await params;
  return <InviteAccept inviteId={inviteId} />;
}
