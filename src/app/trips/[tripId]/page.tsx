import { Suspense } from "react";
import { Planner, PlannerSkeleton } from "@/features/planner/Planner";

// With Cache Components, params are request data: read them inside Suspense so the shell prerenders.
export default function TripPage({ params }: PageProps<"/trips/[tripId]">) {
  return (
    <Suspense fallback={<PlannerSkeleton />}>
      {params.then(({ tripId }) => (
        <Planner tripId={tripId} />
      ))}
    </Suspense>
  );
}
