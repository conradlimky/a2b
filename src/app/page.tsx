import { Skeleton } from "@/components/ui/skeleton";
import { RequireAuth } from "@/features/account/RequireAuth";
import { TripList } from "@/features/trips/TripList";

export default function Home() {
  return (
    <RequireAuth fallback={<Skeleton className="h-64 rounded-none" />}>
      <TripList />
    </RequireAuth>
  );
}
