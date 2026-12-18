import { Suspense } from "react";
import { LoadingText } from "../../../../components/loading-text";
import { MediaGrid } from "../../../../components/media-grid";

export default function PhotosPage({ params }: { params: Promise<{ eventId: string }> }) {
  return (
    <Suspense fallback={<LoadingText message="loading.photos" />}>
      <PhotosScreen params={params} />
    </Suspense>
  );
}

async function PhotosScreen({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  return <MediaGrid eventId={eventId} />;
}
