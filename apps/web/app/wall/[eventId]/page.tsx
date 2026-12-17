import { Suspense } from "react";
import { PhotoWall } from "../../../components/photo-wall";

export default function WallPage({ params }: { params: Promise<{ eventId: string }> }) {
  return (
    <Suspense fallback={<p className="px-6 py-8 text-sm text-muted-foreground">Loading the wall</p>}>
      <Screen params={params} />
    </Suspense>
  );
}

async function Screen({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  return <PhotoWall eventId={eventId} />;
}
