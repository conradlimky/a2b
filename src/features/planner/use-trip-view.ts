"use client";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { cityPackById, loadCityPack, packIdsFor } from "@/city-packs";
import type { TripBundle } from "@/domain/types";
import { deriveTrip, type TripView } from "./derive";

/**
 * The planner's view of a trip, made once the city packs it touches have arrived (D124).
 * `view` is null with `loading` while they are on their way, and null without it when there is no
 * trip. A stop added in a new city keeps the view on screen and re-derives when that pack lands.
 */
export function useTripView(bundle: TripBundle | null | undefined): { view: TripView | null; loading: boolean } {
  const ids = useMemo(() => (bundle ? packIdsFor(bundle) : []), [bundle]);
  const packs = useQuery({
    queryKey: ["city-packs", ids.join()],
    // a pack that can't be fetched is "no pack" for now: the trip still opens
    queryFn: async () => (await Promise.all(ids.map(loadCityPack))).map((p) => p?.id ?? null),
    enabled: ids.length > 0,
    staleTime: Infinity,
    placeholderData: keepPreviousData,
    // one that didn't arrive (offline, say) is asked for again each minute
    refetchInterval: (q) => (q.state.data?.includes(null) ? 65_000 : false),
  });
  const ready = !!bundle && (packs.data !== undefined || ids.every((id) => cityPackById(id)));
  // eslint-disable-next-line react-hooks/exhaustive-deps -- packs.data: derive again when a pack arrives
  const view = useMemo(() => (bundle && ready ? deriveTrip(bundle) : null), [bundle, ready, packs.data]);
  return { view, loading: !!bundle && !ready };
}
