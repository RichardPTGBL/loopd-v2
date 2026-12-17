import { Suspense } from "react";
import { EventUpgrade } from "../../../../components/event-upgrade";

export default function UpgradePage({ params }: { params: Promise<{ eventId: string }> }) {
  return (
    <Suspense fallback={<p className="px-6 py-8 text-sm text-muted-foreground">Loading plans</p>}>
      <UpgradeScreen params={params} />
    </Suspense>
  );
}

async function UpgradeScreen({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  return <EventUpgrade eventId={eventId} />;
}
