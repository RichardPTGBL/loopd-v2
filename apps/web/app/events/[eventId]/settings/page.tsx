import { Suspense } from "react";
import { LoadingText } from "../../../../components/loading-text";
import { EventSettings } from "../../../../components/event-settings";

export default function SettingsPage({
  params,
  searchParams,
}: {
  params: Promise<{ eventId: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  return (
    <Suspense fallback={<LoadingText message="loading.settings" />}>
      <SettingsScreen params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function SettingsScreen({
  params,
  searchParams,
}: {
  params: Promise<{ eventId: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { eventId } = await params;
  const { tab } = await searchParams;
  return <EventSettings eventId={eventId} tab={tab ?? "general"} />;
}
