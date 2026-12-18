import { Suspense } from "react";
import { LoadingText } from "../../../../components/loading-text";
import { AccountManage } from "./manage";

export default function AdminAccountPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<LoadingText message="loading.account" />}>
      <AccountScreen params={params} />
    </Suspense>
  );
}

async function AccountScreen({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <AccountManage id={id} />;
}
