import { Suspense } from "react";
import Link from "next/link";
import { Shell } from "../../../../components/shell";

export default function SettingsPage({ params }: { params: Promise<{ eventId: string }> }) {
  return (
    <Suspense fallback={<p className="px-6 py-8 text-sm text-[#666666]">Loading settings</p>}>
      <SettingsScreen params={params} />
    </Suspense>
  );
}

async function SettingsScreen({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  return (
    <Shell eventId={eventId}>
      <main className="px-5 py-8 md:pl-[45px]">
        <h1 className="text-[28px] font-extrabold">Settings</h1>
        <p className="mt-2 max-w-xl text-[#666666]">
          General, appearance, photo wall, moderation, and collaborators stay in the query string tab. Those forms are the next part of the screen port.
        </p>
        <Link href={`/events/${eventId}/home`} className="mt-6 inline-block text-sm font-semibold text-[#fd0890]">
          Back to the event
        </Link>
      </main>
    </Shell>
  );
}
