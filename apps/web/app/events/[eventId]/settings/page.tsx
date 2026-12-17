import { Suspense } from "react";
import { EventSettings } from "../../../../components/event-settings";

export default function SettingsPage({
  params,
  searchParams,
}: {
  params: Promise<{ eventId: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  return (
    <Suspense fallback={<p className="px-6 py-8 text-sm text-muted-foreground">Loading settings</p>}>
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
