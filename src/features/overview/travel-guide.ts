/** What the Travel guide card shows, worked out from a country's guide (D128). Pure. */
import type { CountryGuide } from "@/city-packs/types";
import { countryOfTrip } from "@/country-guides";
import type { TripView } from "@/features/planner/derive";
import { hasLatLng, type LatLng } from "@/lib/geo";

type App = CountryGuide["apps"][number];

/** the order app groups are shown in */
export const APP_GROUPS = ["maps", "transit", "taxi", "food", "pay", "chat", "translate", "stay", "tickets", "shop", "safety", "sim", "other"] as const;
export type AppGroup = (typeof APP_GROUPS)[number];

/** the order the essentials are shown in; `plugs` is the one that isn't a sentence */
export const ESSENTIALS = ["entry", "payment", "tipping", "water", "sim", "plugs", "driving", "transitCard", "taxFree"] as const;

export const MARKS = ["english", "foreignCard", "foreignNumber"] as const;

const groupOf = (a: App): AppGroup =>
  a.for === "weather" ? "safety" : (APP_GROUPS as readonly string[]).includes(a.for) ? (a.for as AppGroup) : "other";

/** Apps by what they are for, groups in our order and apps in the guide's (the ones locals use most first). */
export function appGroups(apps: App[]): { group: AppGroup; apps: App[] }[] {
  return APP_GROUPS.map((group) => ({ group, apps: apps.filter((a) => groupOf(a) === group) })).filter((g) => g.apps.length > 0);
}

/** Emergency numbers, one entry per number: fire and ambulance often share one. */
export function emergencyCalls(list: CountryGuide["essentials"]["emergency"]): { number: string; labels: string[]; href: string }[] {
  const by = new Map<string, string[]>();
  for (const e of list ?? []) by.set(e.number, [...(by.get(e.number) ?? []), e.label]);
  return [...by].map(([number, labels]) => ({ number, labels, href: `tel:${number.replace(/[^\d+]/g, "")}` }));
}

/** The countries a trip is in: its own first, then those of its stops in the order they are visited. */
export function countriesOf(view: Pick<TripView, "bundle" | "days">): string[] {
  const stops = view.days.flatMap((d) => d.plans.filter((p) => p.plan.isPrimary).flatMap((p) => p.items));
  const at = ({ lat, lng }: LatLng) => countryOfTrip({ cityPack: null, center: { lat, lng }, timezone: "" });
  const found = [countryOfTrip(view.bundle.trip), ...stops.map((s) => (hasLatLng(s) ? at(s) : null))];
  return [...new Set(found.filter((c): c is string => c != null))];
}
