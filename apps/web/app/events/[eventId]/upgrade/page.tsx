import { Suspense } from "react";
import Link from "next/link";
import { Shell } from "../../../../components/shell";

export default function UpgradePage({ params }: { params: Promise<{ eventId: string }> }) {
  return (
    <Suspense fallback={<p className="px-6 py-8 text-sm text-[#666666]">Loading plans</p>}>
      <UpgradeScreen params={params} />
    </Suspense>
  );
}

async function UpgradeScreen({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  return (
    <Shell eventId={eventId}>
      <main className="px-5 py-8 md:pl-[45px]">
        <h1 className="text-[28px] font-extrabold">Plans</h1>
        <p className="mt-2 max-w-xl text-[#666666]">Prices are before VAT at 20 percent. Payment is added with billing.</p>
        <ul className="mt-6 grid max-w-3xl gap-4 md:grid-cols-3">
          <li className="rounded-lg border border-[#e5e5e5] p-4"><h2 className="font-bold">Free</h2><p>£0</p></li>
          <li className="rounded-lg border border-[#e5e5e5] p-4"><h2 className="font-bold">Plus</h2><p>£39</p></li>
          <li className="rounded-lg border border-[#e5e5e5] p-4"><h2 className="font-bold">Pro</h2><p>£99</p></li>
        </ul>
        <Link href={`/events/${eventId}/settings`} className="mt-6 inline-block text-sm font-semibold text-[#fd0890]">
          Back to settings
        </Link>
      </main>
    </Shell>
  );
}
