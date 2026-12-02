import { Suspense } from "react";
import Link from "next/link";
import { Shell } from "../../../../components/shell";

export default function WallPage({ params }: { params: Promise<{ eventId: string }> }) {
  return (
    <Suspense fallback={<p className="px-6 py-8 text-sm text-[#666666]">Loading the photo wall</p>}>
      <WallScreen params={params} />
    </Suspense>
  );
}

async function WallScreen({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  return (
    <Shell eventId={eventId}>
      <main className="px-5 py-8 md:pl-[45px]">
        <h1 className="text-[28px] font-extrabold">Photo wall</h1>
        <p className="mt-2 text-[#666666]">The wall at /wall/{eventId} is not in this slice.</p>
        <Link href={`/events/${eventId}/home`} className="mt-6 inline-block text-sm font-semibold text-[#fd0890]">
          Back to the event
        </Link>
      </main>
    </Shell>
  );
}
