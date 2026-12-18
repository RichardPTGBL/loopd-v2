import { Suspense } from "react";
import { LoadingText } from "../../../../components/loading-text";
import { AccountView } from "./manage";

export default function AgencyAccountPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<LoadingText message="loading.account" />}>
      <AccountScreen params={params} />
    </Suspense>
  );
}

async function AccountScreen({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <AccountView id={id} />;
}
