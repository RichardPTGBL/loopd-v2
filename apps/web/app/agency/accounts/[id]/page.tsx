import { Suspense } from "react";
import { AccountView } from "./manage";

export default function AgencyAccountPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p className="px-6 py-8 text-sm text-muted-foreground">Loading account</p>}>
      <AccountScreen params={params} />
    </Suspense>
  );
}

async function AccountScreen({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <AccountView id={id} />;
}
