import { Suspense } from "react";
import { AgencyBillingPage } from "../../../components/agency-billing";

export default function AgencyBillingRoute() {
  return (
    <Suspense fallback={<p className="px-6 py-8 text-sm text-[#666666]">Loading billing</p>}>
      <AgencyBillingPage />
    </Suspense>
  );
}
