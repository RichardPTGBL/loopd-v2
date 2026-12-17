import { Suspense } from "react";
import { GuestSignIn } from "../../../../components/guest-signin";

export default function GuestSignInPage({ params }: { params: Promise<{ eventId: string }> }) {
  return (
    <Suspense fallback={<p className="px-6 py-8 text-sm text-muted-foreground">Loading sign-in</p>}>
      <Screen params={params} />
    </Suspense>
  );
}

async function Screen({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  return <GuestSignIn eventId={eventId} />;
}
