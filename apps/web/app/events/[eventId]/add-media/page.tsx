import { Suspense } from "react";
import { GuestUpload } from "../../../../components/guest-upload";

export default function GuestUploadPage({ params }: { params: Promise<{ eventId: string }> }) {
  return (
    <Suspense fallback={<p className="px-6 py-8 text-sm text-muted-foreground">Loading upload</p>}>
      <Screen params={params} />
    </Suspense>
  );
}

async function Screen({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  return <GuestUpload eventId={eventId} />;
}
