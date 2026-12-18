import { Suspense } from "react";
import { LoadingText } from "../../../../components/loading-text";
import { GuestUpload } from "../../../../components/guest-upload";

export default function GuestUploadPage({ params }: { params: Promise<{ eventId: string }> }) {
  return (
    <Suspense fallback={<LoadingText message="loading.upload" />}>
      <Screen params={params} />
    </Suspense>
  );
}

async function Screen({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  return <GuestUpload eventId={eventId} />;
}
