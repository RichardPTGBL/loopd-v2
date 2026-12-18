import { Suspense } from "react";
import { LoadingText } from "../../../../components/loading-text";
import { EventManage } from "./manage";

export default function AdminEventPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<LoadingText message="home.loading" />}>
      <EventScreen params={params} />
    </Suspense>
  );
}

async function EventScreen({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <EventManage id={id} />;
}
