import { Suspense } from "react";
import { LoadingText } from "../../../../components/loading-text";
import { PhotoWall } from "../../../../components/photo-wall";

export default function WallPage({ params }: { params: Promise<{ eventId: string }> }) {
  return (
    <Suspense fallback={<LoadingText message="wall.loading" />}>
      <WallScreen params={params} />
    </Suspense>
  );
}

async function WallScreen({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  return <PhotoWall eventId={eventId} />;
}
