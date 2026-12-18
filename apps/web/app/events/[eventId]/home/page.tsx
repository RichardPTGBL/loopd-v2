import { Suspense } from "react";
import { LoadingText } from "../../../../components/loading-text";
import { EventHome } from "../../../../components/event-home";

export default function EventHomePage({ params }: { params: Promise<{ eventId: string }> }) {
  return (
    <Suspense fallback={<LoadingText message="home.loading" />}>
      <EventHomeScreen params={params} />
    </Suspense>
  );
}

async function EventHomeScreen({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  return <EventHome eventId={eventId} />;
}
