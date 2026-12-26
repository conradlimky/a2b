/** Shops already on the trip's plan: those of a chain that sells the thing first, then other shopping stops. */
import type { TripBundle } from "@/domain/types";
import type { Shop } from "@/providers/shopping";

export interface ShopStop { name: string; lat: number; lng: number; day: number }

export function shopStops(b: TripBundle, sells: Shop[], most = 3): ShopStop[] {
  const dayOf = new Map(b.plans.filter((p) => p.isPrimary).map((p) => [p.id, (b.days.find((d) => d.id === p.dayId)?.dayIndex ?? 0) + 1]));
  const known = (name: string) => sells.some((s) => name.toLowerCase().includes(s.name.toLowerCase()) || (s.local && name.includes(s.local)));
  const seen = new Set<string>();
  return b.items
    .flatMap((i) => {
      const day = dayOf.get(i.dayPlanId);
      return i.kind === "shop" && day && i.lat != null && i.lng != null ? [{ name: i.name, lat: i.lat, lng: i.lng, day }] : [];
    })
    .sort((x, y) => Number(known(y.name)) - Number(known(x.name)) || x.day - y.day)
    .filter((s) => !seen.has(s.name) && seen.add(s.name))
    .slice(0, most);
}
