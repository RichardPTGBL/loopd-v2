import { Suspense } from "react";
import { LoadingText } from "../../../../components/loading-text";
import { UploadPanel } from "../../../../components/upload-panel";

export default function UploadPage({ params }: { params: Promise<{ eventId: string }> }) {
  return (
    <Suspense fallback={<LoadingText message="loading.upload" />}>
      <UploadScreen params={params} />
    </Suspense>
  );
}

async function UploadScreen({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  return <UploadPanel eventId={eventId} />;
}
