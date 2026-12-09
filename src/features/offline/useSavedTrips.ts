"use client";
import { useQuery } from "@tanstack/react-query";
import { useSession } from "@/data/hooks";
import { savedTrips } from "@/data/offline";

/** Trip id → when its copy on this device was saved. */
export function useSavedTrips() {
  const s = useSession();
  const uid = s.status === "ready" ? (s.user?.id ?? null) : null;
  return useQuery({
    queryKey: ["offline", "saved", uid],
    queryFn: () => (uid ? savedTrips(uid) : new Map<string, number>()),
    staleTime: 5_000,
  });
}
