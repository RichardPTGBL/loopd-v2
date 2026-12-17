import { Suspense } from "react";
import { UploadPanel } from "../../../../components/upload-panel";

export default function UploadPage({ params }: { params: Promise<{ eventId: string }> }) {
  return (
    <Suspense fallback={<p className="px-6 py-8 text-sm text-muted-foreground">Loading upload</p>}>
      <UploadScreen params={params} />
    </Suspense>
  );
}

async function UploadScreen({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  return <UploadPanel eventId={eventId} />;
}
