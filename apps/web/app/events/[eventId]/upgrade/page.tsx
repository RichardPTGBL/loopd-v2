import { Suspense } from "react";
import { LoadingText } from "../../../../components/loading-text";
import { EventUpgrade } from "../../../../components/event-upgrade";

export default function UpgradePage({ params }: { params: Promise<{ eventId: string }> }) {
  return (
    <Suspense fallback={<LoadingText message="upgrade.loading" />}>
      <UpgradeScreen params={params} />
    </Suspense>
  );
}

async function UpgradeScreen({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  return <EventUpgrade eventId={eventId} />;
}
