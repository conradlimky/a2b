/**
 * Tests only: two made-up cities with places and plans, so nothing depends on a real data folder.
 * "harbour" sits where Sydney does (a city whose state has another name); "other" is far away.
 * Use with `freshPacks(packFixture())`, then `await import(...)` what you test.
 */
import { vi } from "vitest";
import { meta } from "./fresh.fixture";
import type { PackItinerary, PackMeta, PackPlace } from "./types";

export const HARBOUR = { lat: -33.8688, lng: 151.2093 };
const source = { url: "https://example.test/harbour", checked: "2026-12-30", for: ["place", "hours", "cost"] };
const place = (id: string, name: string, kind: PackPlace["kind"], k: number, hours: PackPlace["hours"], over: Partial<PackPlace> = {}): PackPlace => ({
  id, name, kind, area: "Quay", lat: HARBOUR.lat + 0.002 * k, lng: HARBOUR.lng, address: "Quay, Harbour", hours, minutes: 60, cost: { amount: 25, note: "Main deck" }, indoor: false, sources: [source], ...over,
});
const DAILY = [0, 1, 2, 3, 4, 5, 6];

export const harbourPlaces: PackPlace[] = [
  // ten sights, each a little further north; the first is shut on Mondays
  ...Array.from({ length: 10 }, (_, k) => place(`sight-${k + 1}`, `Harbour Sight ${k + 1}`, "sight", k + 1, [[k ? DAILY : [0, 2, 3, 4, 5, 6], 540, 1020]])),
  place("quay-kitchen", "Quay Kitchen", "food", -1, [[DAILY, 660, 840], [DAILY, 1020, 1320]], { minutes: 50, cost: null, indoor: true, hoursNote: "Last orders 21:30" }),
  place("harbour-cafe", "Harbour Cafe", "cafe", -2, [[[1, 2, 3, 4], 420, 900], [[5], 420, 1260]], { minutes: 40, cost: { amount: 0 }, indoor: true, website: "https://example.test/cafe" }),
  place("lost-garden", "Lost Garden", "outdoor", -3, null, { cost: null }),
  // only its address says "Sight"
  place("pier-shop", "Pier Shop", "shop", -4, [[DAILY, 600, 1080]], { address: "Sight Street, Harbour" }),
];

const day = (title: string, a: number, b: number): PackItinerary["plan"][number] => ({
  title,
  stops: [
    { place: `sight-${a}`, start: "09:00", minutes: 90, mode: "walk" },
    { place: "quay-kitchen", start: "12:00", minutes: 50, mode: "walk", note: "Lunch by the water" },
    { place: `sight-${b}`, start: "14:00", minutes: 60, mode: "transit" },
  ],
});
const plan = (days: number, avoidStart: number[]): PackItinerary => ({
  days, title: `${days} ${days === 1 ? "day" : "days"} in Harbour`, summary: "The quay, then north.", checked: "2026-12-30", avoidStart,
  plan: Array.from({ length: days }, (_, k) => day(`Day ${k + 1} north`, 2 * k + 1, 2 * k + 2)),
});
export const harbourPlans: PackItinerary[] = [plan(1, [1]), plan(3, [1]), plan(5, [1])];

export function packFixture() {
  const harbour: PackMeta = {
    ...meta("harbour", "AU", HARBOUR.lat, HARBOUR.lng, 30, "AUD"), name: "Harbour", timezone: "Australia/Sydney", areas: ["New South Wales"],
    itineraries: harbourPlans.map((i) => ({ days: i.days, title: i.title, summary: i.summary, checked: i.checked, avoidStart: i.avoidStart, stops: 3 * i.days })),
  };
  // a city with a pack and nothing else yet
  const bare: PackMeta = { ...meta("bare", "AU", -37.8136, 144.9631, 30, "AUD"), name: "Bare" };
  const other: PackMeta = { ...meta("other", "JP", 35.68, 139.76, 30), name: "Other" };
  const PLACES_LOADERS = {
    harbour: vi.fn(async () => harbourPlaces),
    other: vi.fn(async () => [place("other-tower", "Other Tower", "sight", 0, null, { lat: 35.68, lng: 139.76 })]),
  };
  const ITINERARY_LOADERS = { harbour: vi.fn(async () => harbourPlans) };
  return { PACK_META: [harbour, bare, other], PLACES_LOADERS, ITINERARY_LOADERS };
}
