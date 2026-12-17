import { Suspense } from "react";
import { EventManage } from "./manage";

export default function AdminEventPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p className="px-6 py-8 text-sm text-muted-foreground">Loading event</p>}>
      <EventScreen params={params} />
    </Suspense>
  );
}

async function EventScreen({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <EventManage id={id} />;
}
