import { Suspense } from "react";
import { LoadingText } from "../../../components/loading-text";
import { AgencyBillingPage } from "../../../components/agency-billing";

export default function AgencyBillingRoute() {
  return (
    <Suspense fallback={<LoadingText message="loading.billing" />}>
      <AgencyBillingPage />
    </Suspense>
  );
}
