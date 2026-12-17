import { Suspense } from "react";
import { MediaGrid } from "../../../../components/media-grid";

export default function PhotosPage({ params }: { params: Promise<{ eventId: string }> }) {
  return (
    <Suspense fallback={<p className="px-6 py-8 text-sm text-muted-foreground">Loading photos</p>}>
      <PhotosScreen params={params} />
    </Suspense>
  );
}

async function PhotosScreen({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  return <MediaGrid eventId={eventId} />;
}
