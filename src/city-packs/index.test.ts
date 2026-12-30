import { afterEach, describe, expect, it, vi } from "vitest";
import { buildSeeds } from "@/seed";
import { freshPacks, guide, meta, packFor } from "./fresh.fixture";
import { PACK_LOADERS, PACK_META } from "./generated";
import { seoulData } from "./seoul.fixture";

afterEach(() => {
  vi.doUnmock("@/city-packs/generated");
  vi.doUnmock("@/city-packs/data/seoul/pack.json");
  vi.resetModules();
});

const SEOUL = PACK_META.filter((m) => m.id === "seoul");
const seoulLoader = () => vi.fn(async () => seoulData);

describe("loading a city pack (D124)", () => {
  it("answers null for a city without one, and for names every object has", async () => {
    const packs = await freshPacks();
    for (const id of ["atlantis", "constructor", "__proto__", "toString", "", null, undefined]) {
      expect(await packs.loadCityPack(id)).toBeNull();
      expect(packs.cityPackById(id)).toBeNull();
    }
    expect(packs.packMeta("constructor")).toBeNull();
  });

  it("is in nobody's hands until someone asks, then stays", async () => {
    const seoul = seoulLoader();
    const packs = await freshPacks({ PACK_META: SEOUL, PACK_LOADERS: { seoul } });
    expect(packs.cityPackById("seoul")).toBeNull();
    expect(packs.cityPackAt({ lat: 37.57, lng: 126.98 })).toBeNull();
    const pack = await packs.loadPackAt({ lat: 37.57, lng: 126.98 });
    expect(pack).toMatchObject({ id: "seoul", country: "KR", currency: "KRW", lastTransit: 1410, directions: "kakao" });
    expect(packs.cityPackById("seoul")).toBe(pack);
    expect(packs.cityPackAt({ lat: 37.57, lng: 126.98 })).toBe(pack);
    expect(await packs.loadCityPack("seoul")).toBe(pack);
    expect(seoul).toHaveBeenCalledTimes(1);
  });

  it("calls made together share one import", async () => {
    const seoul = seoulLoader();
    const packs = await freshPacks({ PACK_META: SEOUL, PACK_LOADERS: { seoul } });
    const [a, b, c] = await Promise.all([packs.loadCityPack("seoul"), packs.loadCityPack("seoul"), packs.loadPackAt({ lat: 37.5, lng: 127 })]);
    expect(a).not.toBeNull();
    expect([b, c]).toEqual([a, a]);
    expect(seoul).toHaveBeenCalledTimes(1);
  });

  it("a load that fails is no pack for now, and is tried again the next time", async () => {
    const seoul = seoulLoader().mockRejectedValueOnce(new Error("offline"));
    const packs = await freshPacks({ PACK_META: SEOUL, PACK_LOADERS: { seoul } });
    expect(await packs.loadCityPack("seoul")).toBeNull();
    expect(packs.cityPackById("seoul")).toBeNull();
    expect((await packs.loadCityPack("seoul"))?.id).toBe("seoul");
    expect(seoul).toHaveBeenCalledTimes(2);
  });

  it("takes the country's holidays from its guide, with the city's own on top (D131)", async () => {
    const KR = vi.fn(async () => guide("KR", { "2027-03-01": "Independence Movement Day", "2027-01-01": "Another name" }, "kakao"));
    const packs = await freshPacks({ PACK_META: SEOUL, PACK_LOADERS: { seoul: seoulLoader() }, GUIDE_LOADERS: { KR } });
    const pack = await packs.loadCityPack("seoul");
    expect(pack?.holidays).toMatchObject({ "2027-03-01": "Independence Movement Day", "2026-12-25": "Christmas Day", "2027-01-01": seoulData.holidays!.dates["2027-01-01"] });
    expect(KR).toHaveBeenCalledTimes(1);
  });

  it("copes with a country that has no guide yet, and waits for one that didn't arrive", async () => {
    const without = await freshPacks({ PACK_META: SEOUL, PACK_LOADERS: { seoul: seoulLoader() }, GUIDE_LOADERS: {} });
    expect(Object.keys((await without.loadCityPack("seoul"))!.holidays)).toEqual(Object.keys(seoulData.holidays!.dates));
    const KR = vi.fn(async () => guide("KR", { "2027-03-01": "Independence Movement Day" })).mockRejectedValueOnce(new Error("offline"));
    const late = await freshPacks({ PACK_META: SEOUL, PACK_LOADERS: { seoul: seoulLoader() }, GUIDE_LOADERS: { KR } });
    expect(await late.loadCityPack("seoul")).toBeNull();
    expect((await late.loadCityPack("seoul"))?.holidays).toHaveProperty("2027-03-01");
  });

  it("a city with only pack.json so far still loads (no places or itineraries yet)", async () => {
    const osaka = meta("osaka", "JP", 34.6937, 135.5023, 30);
    const packs = await freshPacks({ PACK_META: [osaka], PACK_LOADERS: { osaka: async () => packFor(osaka) }, PLACES_LOADERS: {}, ITINERARY_LOADERS: {}, GUIDE_LOADERS: {} });
    expect(await packs.loadCityPack("osaka")).toMatchObject({ id: "osaka", directions: "google", routes: {} });
  });

  it("importing the providers or the pack index loads no city's data", async () => {
    let evaluated = false;
    vi.doMock("@/city-packs/data/seoul/pack.json", () => ((evaluated = true), { default: seoulData }));
    const spy = <T>(loaders: Record<string, () => Promise<T>>) => Object.fromEntries(Object.keys(loaders).map((k) => [k, vi.fn(loaders[k])]));
    const real = await vi.importActual<typeof import("./generated")>("./generated");
    const spies = { PACK_LOADERS: spy(real.PACK_LOADERS), PLACES_LOADERS: spy(real.PLACES_LOADERS), ITINERARY_LOADERS: spy(real.ITINERARY_LOADERS), GUIDE_LOADERS: spy(real.GUIDE_LOADERS) };
    const packs = await freshPacks(spies);
    const { providers } = await import("@/providers/registry");
    await import("@/country-guides");
    providers();
    expect(evaluated).toBe(false);
    for (const loaders of Object.values(spies)) for (const load of Object.values(loaders)) expect(load).not.toHaveBeenCalled();
    for (const m of real.PACK_META) expect(packs.cityPackById(m.id)).toBeNull();
    // and the real thing arrives when asked for
    expect((await packs.loadCityPack("seoul"))?.id).toBe("seoul");
    expect(evaluated).toBe(true);
  });

  it("a leg priced before its pack could be fetched says so, and is right the next time (never a fare of nothing for good)", async () => {
    const seoul = seoulLoader().mockRejectedValueOnce(new Error("offline"));
    await freshPacks({ PACK_META: SEOUL, PACK_LOADERS: { seoul } });
    const { mockRouting } = await import("@/providers/routing/mock");
    const leg = { from: { lat: 37.5665, lng: 126.978 }, to: { lat: 37.5512, lng: 126.9882 }, departMinutes: 720 };
    // walking is free and needs no pack: it doesn't fetch one
    expect(await mockRouting.route({ ...leg, mode: "walk" })).toMatchObject({ fare: 0 });
    expect(seoul).not.toHaveBeenCalled();
    expect(mockRouting.now({ ...leg, mode: "drive" }).fare).toBeNull();
    expect(await mockRouting.route({ ...leg, mode: "drive" })).toMatchObject({ fare: null, retry: true });
    const again = await mockRouting.route({ ...leg, mode: "drive" });
    expect(again?.fare).toBeGreaterThan(4000);
    expect(again).not.toHaveProperty("retry");
    expect(mockRouting.now({ ...leg, mode: "transit" }).fare).toBe(1550);
    // nowhere near a pack: nothing to wait for, nothing to ask again
    expect(await mockRouting.route({ from: { lat: 64.1466, lng: -21.9426 }, to: { lat: 64.13, lng: -21.9 }, mode: "drive" })).not.toHaveProperty("retry");
  });

  it("every pack in the index loads into the shape the app reads", async () => {
    const packs = await freshPacks();
    for (const m of PACK_META) {
      const pack = await packs.loadCityPack(m.id);
      expect(pack, m.id).toMatchObject({ id: m.id, country: m.countryCode, currency: m.currency, center: m.center, radiusKm: m.radiusKm });
      expect(Object.keys(PACK_LOADERS)).toContain(m.id);
    }
  });
});

describe("which city a point is in (D127)", () => {
  const META = [
    meta("osaka", "JP", 34.6937, 135.5023, 35), meta("kyoto", "JP", 35.0116, 135.7681, 30),
    meta("hongkong", "HK", 22.3193, 114.1694, 30, "HKD"), meta("shenzhen", "CN", 22.5431, 114.0579, 40, "CNY"), meta("macau", "MO", 22.1987, 113.5439, 15, "MOP"),
  ];
  const at = async (lat: number, lng: number) => (await freshPacks({ PACK_META: META })).cityAt({ lat, lng })?.id ?? null;

  it("the nearer centre wins where two cities' areas overlap", async () => {
    expect(await at(34.666, 135.501)).toBe("osaka"); // Namba
    expect(await at(34.9858, 135.7588)).toBe("kyoto"); // Kyoto Station
    expect(await at(34.8844, 135.7997)).toBe("kyoto"); // Uji: 34 km from Osaka's centre, 14 from Kyoto's
    expect(await at(34.8163, 135.5685)).toBe("osaka"); // Ibaraki: inside Kyoto's 30 km too
    expect(await at(22.2976, 114.1722)).toBe("hongkong"); // Tsim Sha Tsui, inside Shenzhen's 40 km
    expect(await at(22.541, 114.06)).toBe("shenzhen"); // Futian, inside Hong Kong's 30 km
    expect(await at(22.1937, 113.5399)).toBe("macau");
  });
  it("just outside every radius is no city", async () => {
    expect(await at(22.1987, 113.38)).toBeNull(); // 17 km west of Macau
    expect(await at(35.9, 136.2)).toBeNull();
  });
  it("fares are in the money of the city a journey starts in, without loading its pack", async () => {
    const packs = await freshPacks({ PACK_META: META });
    expect(packs.fareCurrency([{ lat: null, lng: null }, { lat: 22.541, lng: 114.06 }, { lat: 22.2976, lng: 114.1722 }])).toBe("CNY");
    expect(packs.fareCurrency([{ lat: 64.1466, lng: -21.9426 }])).toBeNull();
    expect(packs.cityPackById("shenzhen")).toBeNull();
  });
});

describe("the packs a trip needs", () => {
  const japan = buildSeeds().find((b) => b.trip.cityPack == null)!;
  const tokyo = meta("tokyo", "JP", 35.6762, 139.6503, 40);
  const kyoto = meta("kyoto", "JP", 35.0116, 135.7681, 30);
  const osaka = meta("osaka", "JP", 34.6937, 135.5023, 35);

  it("are its own city's and the one around each located stop and booking", async () => {
    const packs = await freshPacks({ PACK_META: [...SEOUL, tokyo, kyoto, osaka] });
    const ids = packs.packIdsFor(japan);
    expect(ids).toEqual([...ids].sort());
    expect(ids).toContain("tokyo");
    expect(ids).not.toContain("seoul");
    expect(new Set(ids).size).toBe(ids.length);
    // a trip made before its city had a pack gets it from its centre; one that names a pack keeps it
    const bare = { trip: { ...japan.trip, cityPack: null, center: { lat: 35.01, lng: 135.77 } }, items: [], reservations: [] };
    expect(packs.packIdsFor(bare)).toEqual(["kyoto"]);
    expect(packs.packIdsFor({ ...bare, trip: { ...bare.trip, cityPack: "seoul" } })).toEqual(["seoul"]);
    expect(packs.packIdsFor({ ...bare, trip: { ...bare.trip, cityPack: "constructor", center: null } })).toEqual([]);
  });

  it("the country is the pack's, else the nearest known city's, else the time zone's", async () => {
    await freshPacks({ PACK_META: [...SEOUL, kyoto] });
    const { countryOfTrip } = await import("@/country-guides");
    expect(countryOfTrip({ cityPack: "seoul", center: null, timezone: "Asia/Tokyo" })).toBe("KR");
    expect(countryOfTrip({ cityPack: null, center: { lat: 35.01, lng: 135.77 }, timezone: "Asia/Seoul" })).toBe("JP");
    // Hanoi, whose time zone the geocoder gives as Bangkok's
    expect(countryOfTrip({ cityPack: null, center: { lat: 21.0278, lng: 105.8342 }, timezone: "Asia/Bangkok" })).toBe("VN");
    // mid-Pacific: nothing within 300 km
    expect(countryOfTrip({ cityPack: null, center: { lat: 0, lng: -150 }, timezone: "Asia/Seoul" })).toBe("KR");
    expect(countryOfTrip({ cityPack: null, center: null, timezone: "Mars/Olympus" })).toBeNull();
  });
});
