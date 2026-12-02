import { Suspense } from "react";
import { EventHome } from "../../../../components/event-home";

export default function EventHomePage({ params }: { params: Promise<{ eventId: string }> }) {
  return (
    <Suspense fallback={<p className="px-6 py-8 text-sm text-[#666666]">Loading event</p>}>
      <EventHomeScreen params={params} />
    </Suspense>
  );
}

async function EventHomeScreen({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  return <EventHome eventId={eventId} />;
}
