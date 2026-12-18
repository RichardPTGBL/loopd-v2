import { Suspense } from "react";
import { LoadingText } from "../../../components/loading-text";
import { GuestWelcome } from "../../../components/guest-welcome";

export default function GuestWelcomePage({ params }: { params: Promise<{ eventId: string }> }) {
  return (
    <Suspense fallback={<LoadingText message="guest.loading" />}>
      <Screen params={params} />
    </Suspense>
  );
}

async function Screen({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  return <GuestWelcome eventId={eventId} />;
}
