/**
 * A pack's 1, 3 and 5-day plans as guides (D126): made in the browser from the pack's itinerary
 * and its places, so Explore, the guide page and "Use this guide" take them like any published
 * guide, with nothing in the database. What's listed comes from the index; a plan is fetched
 * when someone opens it.
 */
import { guideStopCount, type Guide, type GuideContent, type GuideStop, type GuideSummary } from "@/domain/guides";
import { placeFromDetails } from "@/domain/item-ops";
import { ITINERARY_LOADERS, PACK_META } from "./generated";
import { lazyCache } from "./lazy";
import { packMeta } from "./meta";
import { packPlaces, packRef } from "./places";
import type { PackItinerary, PackMeta } from "./types";

type Listed = PackMeta["itineraries"][number];

/** No published guide can have this slug: theirs end in six hex digits. */
export const builtInSlug = (city: string, days: number) => `a2b-${city}-${days}-days`;

function listed(slug: string): { city: PackMeta; plan: Listed } | null {
  const m = /^a2b-([a-z0-9]+)-(\d+)-days$/.exec(slug);
  const city = packMeta(m?.[1]);
  const plan = city?.itineraries.find((i) => i.days === Number(m![2]));
  return city && plan ? { city, plan } : null;
}

const summary = (city: PackMeta, i: Listed): GuideSummary => ({
  id: builtInSlug(city.id, i.days),
  slug: builtInSlug(city.id, i.days),
  title: i.title,
  destinationLabel: city.name,
  cityPack: city.id,
  authorName: "A2B",
  summary: i.summary,
  dayCount: i.days,
  stopCount: i.stops,
  publishedAt: `${i.checked}T00:00:00.000Z`,
  season: "any",
});

/** Every city that has plans, with them shortest first; loads nothing. */
export const cityGuides = (): { city: PackMeta; plans: GuideSummary[] }[] =>
  PACK_META.filter((m) => m.itineraries.length).map((city) => ({
    city,
    plans: [...city.itineraries].sort((a, b) => a.days - b.days).map((i) => summary(city, i)),
  }));

/** Weekdays (0 = Sunday) a built-in plan can't start on, because a stop would be closed; [] for any other guide. */
export const avoidStart = (slug: string): number[] => listed(slug)?.plan.avoidStart ?? [];

const plans = lazyCache<PackItinerary[]>(async (id) => (Object.hasOwn(ITINERARY_LOADERS, id) ? ITINERARY_LOADERS[id]() : null));

/** The guide behind a built-in slug; null for any other slug, or when it couldn't be fetched just now. */
export async function builtInGuide(slug: string): Promise<Guide | null> {
  const found = listed(slug);
  if (!found) return null;
  const { city, plan } = found;
  const [all, places] = await Promise.all([plans.load(city.id), packPlaces(city.id)]);
  const it = all?.find((i) => i.days === plan.days);
  if (!it) return null;
  const stops = (day: PackItinerary["plan"][number]) =>
    day.stops.flatMap((s): GuideStop[] => {
      const d = places.find((p) => p.providerPlaceId === packRef(city.id, s.place));
      if (!d) return []; // a place taken out of the pack since the plan was written
      const p = placeFromDetails(d);
      return [{
        name: d.name, kind: d.kind, type: "place", lat: d.location.lat, lng: d.location.lng, address: d.address,
        startTime: s.start ?? null, durationMinutes: s.minutes ?? d.visit?.minutes ?? null, notes: s.note ?? "",
        travelModeToNext: s.mode ?? "transit", openingHoursText: p.openingHoursText ?? "", closedWeekdays: p.closedWeekdays ?? [], placeRef: p.placeRef ?? null,
      }];
    });
  const content: GuideContent = {
    version: 1, title: it.title, description: it.summary, destinationLabel: city.name, cityPack: city.id, timezone: city.timezone, center: city.center,
    days: it.plan.map((d) => ({ title: d.title, colour: null, plans: [{ label: "A", title: "", isPrimary: true, stops: stops(d) }] })),
  };
  return { ...summary(city, plan), stopCount: guideStopCount(content), tripId: null, content };
}
