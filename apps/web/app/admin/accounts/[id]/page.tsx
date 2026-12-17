import { Suspense } from "react";
import { AccountManage } from "./manage";

export default function AdminAccountPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p className="px-6 py-8 text-sm text-muted-foreground">Loading account</p>}>
      <AccountScreen params={params} />
    </Suspense>
  );
}

async function AccountScreen({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <AccountManage id={id} />;
}
