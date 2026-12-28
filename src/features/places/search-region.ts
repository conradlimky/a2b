/** Where the "Add a place" box looks: the country, or its prefecture or state in a big one, until someone picks otherwise. */
import { useQuery } from "@tanstack/react-query";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { LatLng } from "@/lib/geo";
import type { AutocompleteRequest, Region } from "@/providers/places/types";
import { providers } from "@/providers/registry";

export type Scope = "area" | "country" | "world";

/** countries too big to search as one: the same names turn up in every prefecture or state */
const BY_AREA = ["JP", "US", "CA", "AU", "CN", "IN", "BR", "RU"];

export function scopeFor(region: Region, picked?: Scope): Scope {
  const s = picked ?? (BY_AREA.includes(region.countryCode) ? "area" : "country");
  return s === "area" && !region.area ? "country" : s;
}
export const withinFor = (region: Region, scope: Scope): AutocompleteRequest["within"] =>
  scope === "world" ? null : { countryCode: region.countryCode, ...(scope === "area" && region.area ? { area: region.area } : {}) };

/** what was picked, per trip, on this device */
const usePicked = create<{ byTrip: Record<string, Scope>; pick: (tripId: string, s: Scope) => void }>()(
  persist((set) => ({ byTrip: {}, pick: (tripId, s) => set((x) => ({ byTrip: { ...x.byTrip, [tripId]: s } })) }), { name: "a2b.search" }),
);

export function useSearchRegion(tripId: string, at: LatLng | null, on: boolean) {
  const picked = usePicked((s) => s.byTrip[tripId]);
  const { data: region = null, isPending } = useQuery({
    queryKey: ["places", "region", at?.lat.toFixed(2), at?.lng.toFixed(2)],
    queryFn: () => providers().places.region(at!),
    enabled: on && !!at,
    staleTime: Infinity,
  });
  const scope = region ? scopeFor(region, picked) : "world";
  return {
    region,
    scope,
    /** undefined while the region is still being looked up */
    within: at && isPending ? undefined : region ? withinFor(region, scope) : null,
    setScope: (s: Scope) => usePicked.getState().pick(tripId, s),
  };
}
