import type { Metadata } from "next";
import { Suspense } from "react";
import { GuidePage } from "@/features/guides/GuidePage";
import { PlannerSkeleton } from "@/features/planner/Planner";

export const metadata: Metadata = { title: "Guide" };

// Public: published guides need no sign-in.
export default function Page({ params }: PageProps<"/guides/[slug]">) {
  return (
    <Suspense fallback={<PlannerSkeleton />}>
      {params.then(({ slug }) => <GuidePage slug={slug} />)}
    </Suspense>
  );
}
