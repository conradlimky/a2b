import { afterEach, describe, expect, it, vi } from "vitest";
import { freshPacks, guide, meta, packFor } from "@/city-packs/fresh.fixture";
import { dayLocation } from "@/domain/conditions";
import type { TripBundle } from "@/domain/types";
import { addDays } from "@/lib/time";
import { buildSeeds } from "@/seed";

afterEach(() => {
  vi.doUnmock("@/city-packs/generated");
  vi.resetModules();
});

const japan = buildSeeds().find((b) => b.trip.cityPack == null)!;
const tokyo = meta("tokyo", "JP", 35.6762, 139.6503, 40);
const kyoto = meta("kyoto", "JP", 35.0116, 135.7681, 30);
const osaka = meta("osaka", "JP", 34.6937, 135.5023, 35);
const hot = { key: "x", short: "Met", name: "Met office 1991–2020 normals", source: null, months: { "1": { hi: 31, lo: 24, wetDays: 12.4, snowDays: null }, "7": { hi: 10, lo: 1, wetDays: 8, snowDays: 3.1 } } };
const GENERATED = {
  PACK_META: [tokyo, kyoto, osaka],
  PACK_LOADERS: {
    tokyo: async () => packFor(tokyo, { lastTransit: { minutes: 1440, note: "", source: null }, normals: [hot] }),
    kyoto: async () => packFor(kyoto, { holidays: { dates: { "2027-07-17": "Gion Festival" }, source: null }, lastTransit: null }),
    osaka: async () => packFor(osaka),
  },
  GUIDE_LOADERS: { JP: async () => guide("JP", { "2027-01-01": "New Year's Day" }) },
};
/** the trip with nothing on it, starting on `start` at `center` */
const emptyFrom = (start: string, center: { lat: number; lng: number }): TripBundle => ({
  ...japan, trip: { ...japan.trip, cityPack: null, center, startDate: start }, days: japan.days.map((d) => ({ ...d, date: addDays(start, d.dayIndex) })), items: [], reservations: [],
});
/** where the app says a day is, as deriveTrip works it out */
const whereabouts = (b: TripBundle) =>
  b.days.map((d) => {
    const plan = b.plans.find((p) => p.dayId === d.id && p.isPrimary);
    return dayLocation(b.items.filter((i) => i.dayPlanId === plan?.id), [], null);
  });

describe("the city is the day's, not the trip's (D127)", () => {
  it("a trip through several cities gets each day's own pack", async () => {
    const packs = await freshPacks(GENERATED);
    const { deriveTrip } = await import("./derive");
    // nothing loaded yet: the trip still opens, with no city anywhere
    expect(deriveTrip(japan).days.every((d) => d.city === null)).toBe(true);
    const ids = packs.packIdsFor(japan);
    expect(ids.length).toBeGreaterThan(1);
    await Promise.all(ids.map(packs.loadCityPack));

    const view = deriveTrip(japan);
    const own = packs.cityAt(japan.trip.center!)?.id ?? null;
    expect(view.city?.id ?? null).toBe(own);
    const expected = whereabouts(japan).map((at) => (at && packs.cityAt(at)?.id) ?? own);
    expect(view.days.map((d) => d.city?.id ?? null)).toEqual(expected);
    expect(new Set(expected.filter(Boolean)).size).toBeGreaterThan(1);
    expect(view.cities.map((c) => c.id).sort()).toEqual([...new Set(expected.filter(Boolean))].sort());
    // what follows the day: last trains and the city's own holidays
    const day = (id: string) => view.days.find((d) => d.city?.id === id);
    expect(day("tokyo")?.city?.lastTransit).toBe(1440);
    if (day("kyoto")) expect(day("kyoto")!.city).toMatchObject({ lastTransit: null, holidays: { "2027-07-17": "Gion Festival", "2027-01-01": "New Year's Day" } });
  });

  it("a day with nothing located keeps the trip's city, found from its centre when the trip names none", async () => {
    const packs = await freshPacks(GENERATED);
    const { deriveTrip } = await import("./derive");
    const bare = emptyFrom("2027-01-01", { lat: 34.7, lng: 135.5 });
    await Promise.all(packs.packIdsFor(bare).map(packs.loadCityPack));
    const view = deriveTrip(bare);
    expect(view.city?.id).toBe("osaka");
    expect(view.days.every((d) => d.city === view.city)).toBe(true);
    expect(view.days[0].holiday).toBe("New Year's Day");
    expect(view.cities).toEqual([view.city]);
  });

  it("typical weather counts wet days where snow is rare, snowy days where it isn't", async () => {
    await freshPacks(GENERATED);
    const { mockWeather, anyFall } = await import("@/providers/weather");
    const at = { lat: 35.68, lng: 139.76 };
    // the provider fetches the pack itself
    const [jan, jul, apr] = [await mockWeather.daily(at, ["2027-01-10"]), await mockWeather.daily(at, ["2027-07-10"]), await mockWeather.daily(at, ["2027-04-10"])];
    expect(jan).toEqual([{ date: "2027-01-10", hi: 31, lo: 24, precipChance: 12.4 / 31, snowCm: null, basis: "normal", source: "Met office 1991–2020 normals", wet: true }]);
    expect(anyFall(jan[0])).toBe("typical");
    expect(jul[0]).toMatchObject({ precipChance: 3.1 / 31, basis: "normal" });
    expect(jul[0]).not.toHaveProperty("wet");
    expect(anyFall(jul[0])).toBe(false);
    // a month the pack has no normals for is left to past records
    expect(apr).toEqual([]);
    const { deriveTrip } = await import("./derive");
    const days = deriveTrip(emptyFrom("2027-01-10", at)).days;
    expect(days[0]).toMatchObject({ normal: { hi: 31, lo: 24, source: "Met" }, snowChance: 12.4 / 31, anyFall: true });
  });
});
