/** Explore's cards: our own guides of a city share one, everybody else's guide has its own. Pure. */
import type { GuideSummary, Season } from "@/domain/guides";
import type { PackMeta } from "@/city-packs/types";

export const SEASONS: Season[] = ["any", "spring", "summer", "autumn", "winter"];

export interface GuideGroup {
  id: string;
  /** null for a guide someone published */
  city: string | null;
  place: string;
  /** shortest first */
  plans: GuideSummary[];
}

export function guideGroups(published: GuideSummary[], cities: { city: PackMeta; plans: GuideSummary[] }[], find: (cityPack: string | null) => PackMeta | null, country: (code: string) => string): GuideGroup[] {
  const theirs: GuideGroup[] = [];
  const ours = new Map<string, GuideGroup>();
  for (const g of [...published, ...cities.flatMap((c) => c.plans)]) {
    const city = g.season ? find(g.cityPack) : null;
    if (!city) theirs.push({ id: g.id, city: null, place: g.destinationLabel, plans: [g] });
    else {
      const group = ours.get(city.id) ?? { id: city.id, city: city.name, place: `${city.name}, ${country(city.countryCode)}`, plans: [] };
      group.plans = [...group.plans, g].sort((a, b) => a.dayCount - b.dayCount);
      ours.set(city.id, group);
    }
  }
  return [...theirs, ...ours.values()];
}

/** The length there is in the direction the slider moved (so an arrow key gets from 1 day to 3). */
export function stepDays(days: number[], from: number, to: number): number {
  const ahead = days.filter((d) => (to > from ? d >= to : d <= to));
  if (!ahead.length) return from;
  return to > from ? Math.min(...ahead) : Math.max(...ahead);
}
