import type { Metadata } from "next";
import { Suspense } from "react";
import { PlannerSkeleton } from "@/features/planner/Planner";
import { SharedTrip } from "@/features/collab/SharedTrip";

export const metadata: Metadata = { title: "Shared trip", robots: { index: false, follow: false } };

// No sign-in: the token is the permission (read-only, redacted).
export default function SharedPage({ params }: PageProps<"/s/[token]">) {
  return (
    <Suspense fallback={<PlannerSkeleton />}>
      {params.then(({ token }) => <SharedTrip token={token} />)}
    </Suspense>
  );
}
