import { Suspense } from "react";
import { GuestWelcome } from "../../../components/guest-welcome";

export default function GuestWelcomePage({ params }: { params: Promise<{ eventId: string }> }) {
  return (
    <Suspense fallback={<p className="px-6 py-8 text-sm text-muted-foreground">Loading the event</p>}>
      <Screen params={params} />
    </Suspense>
  );
}

async function Screen({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  return <GuestWelcome eventId={eventId} />;
}
