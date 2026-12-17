import { Suspense } from "react";
import { AgencyDashboard } from "../../components/agency-dashboard";

export default function AgencyPage() {
  return (
    <Suspense fallback={<p className="px-6 py-8 text-sm text-muted-foreground">Loading agency</p>}>
      <AgencyDashboard />
    </Suspense>
  );
}
