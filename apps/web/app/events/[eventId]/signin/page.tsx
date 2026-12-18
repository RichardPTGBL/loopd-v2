import { Suspense } from "react";
import { LoadingText } from "../../../../components/loading-text";
import { GuestSignIn } from "../../../../components/guest-signin";

export default function GuestSignInPage({ params }: { params: Promise<{ eventId: string }> }) {
  return (
    <Suspense fallback={<LoadingText message="loading.signIn" />}>
      <Screen params={params} />
    </Suspense>
  );
}

async function Screen({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  return <GuestSignIn eventId={eventId} />;
}
