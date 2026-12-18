import { Suspense } from "react";
import { LoadingText } from "../../components/loading-text";
import { AgencyDashboard } from "../../components/agency-dashboard";

export default function AgencyPage() {
  return (
    <Suspense fallback={<LoadingText message="loading.agency" />}>
      <AgencyDashboard />
    </Suspense>
  );
}
