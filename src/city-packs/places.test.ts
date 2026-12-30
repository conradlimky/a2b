import { afterEach, describe, expect, it, vi } from "vitest";
import { freshPacks } from "./fresh.fixture";
import { HARBOUR, packFixture } from "./places.fixture";

const box = (d: number) => ({ south: HARBOUR.lat - d, north: HARBOUR.lat + d, west: HARBOUR.lng - d, east: HARBOUR.lng + d });
const offline = () => vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("offline"))));
afterEach(() => vi.unstubAllGlobals());

describe("pack places (D126)", () => {
  it("nothing is fetched until someone asks, and then only the city asked about", async () => {
    const fx = packFixture();
    await freshPacks(fx);
    await import("@/providers/registry");
    expect(fx.PLACES_LOADERS.harbour).not.toHaveBeenCalled();
    const { packPlacesNear, packPlaces } = await import("./places");
    expect((await packPlacesNear(HARBOUR)).length).toBe(14);
    await packPlacesNear(HARBOUR);
    expect(fx.PLACES_LOADERS.harbour).toHaveBeenCalledTimes(1);
    expect(fx.PLACES_LOADERS.other).not.toHaveBeenCalled();
    // a city with no places yet, or none at all, is just empty
    await expect(packPlaces("bare")).resolves.toEqual([]);
    await expect(packPlaces("nowhere")).resolves.toEqual([]);
  });

  it("a load that fails is no places, not an error, and is tried again", async () => {
    const fx = packFixture();
    fx.PLACES_LOADERS.harbour.mockRejectedValueOnce(new Error("chunk"));
    await freshPacks(fx);
    const { packPlaces } = await import("./places");
    await expect(packPlaces("harbour")).resolves.toEqual([]);
    expect((await packPlaces("harbour")).length).toBe(14);
  });

  it("carries hours by weekday, the visit and its sources", async () => {
    await freshPacks(packFixture());
    const { packPlace } = await import("./places");
    const { placeFromDetails } = await import("@/domain/item-ops");
    const cafe = (await packPlace("pack:harbour/harbour-cafe"))!;
    expect(cafe).toMatchObject({ provider: "pack", kind: "cafe", website: "https://example.test/cafe", visit: { minutes: 40, cost: { amount: 0 }, currency: "AUD", indoor: true } });
    expect(cafe.openingHours?.timezone).toBe("Australia/Sydney");
    expect(placeFromDetails(cafe)).toMatchObject({ placeRef: "pack:harbour/harbour-cafe", openingHoursText: "Mon–Thu 07:00–15:00; Fri 07:00–21:00", closedWeekdays: [0, 6] });
    const kitchen = (await packPlace("pack:harbour/quay-kitchen"))!;
    expect(kitchen.visit).toMatchObject({ cost: null, hoursNote: "Last orders 21:30" });
    expect(kitchen.visit!.sources[0].checked).toBe("2026-12-30");
    expect(placeFromDetails(kitchen).openingHoursText).toBe("Mon–Sun 11:00–14:00, 17:00–22:00");
    expect((await packPlace("pack:harbour/lost-garden"))!.openingHours).toBeNull();
    await expect(packPlace("pack:harbour/gone")).resolves.toBeNull();
  });
});

describe.each(["mock", "photon"] as const)("the %s places provider reads the packs", (set) => {
  const provider = async () => {
    await freshPacks(packFixture());
    offline();
    return set === "mock" ? (await import("@/providers/places/mock")).mockPlaces : (await import("@/providers/places/photon")).photonPlaces;
  };

  it("finds a pack place by name near the trip, with its details", async () => {
    const p = await provider();
    const found = await p.autocomplete({ query: "harbour sight 3", bias: HARBOUR, sessionToken: "t" });
    expect(found[0]).toMatchObject({ providerPlaceId: "pack:harbour/sight-3", name: "Harbour Sight 3" });
    expect(await p.details("pack:harbour/sight-3")).toMatchObject({ name: "Harbour Sight 3", visit: { minutes: 60 } });
    // ids kept by trips made before the packs still open
    expect(await p.details("mock:cafe-onion-seongsu")).toMatchObject({ name: "Cafe Onion Seongsu" });
  });

  it("nearby gives the nearest eight of a kind, nearest first", async () => {
    const p = await provider();
    const near = await p.nearby("sight", box(0.5), 8);
    expect(near.map((x) => x.name)).toEqual([1, 2, 3, 4, 5, 6, 7, 8].map((k) => `Harbour Sight ${k}`));
    expect((await p.nearby("night", box(0.5), 8)).length).toBe(0);
  });

  it("a search kept to the state finds the city's places", async () => {
    const p = await provider();
    const within = (area?: string, countryCode = "AU") => p.autocomplete({ query: "quay kitchen", bias: HARBOUR, within: { countryCode, area }, sessionToken: "t" });
    expect((await within("New South Wales")).map((s) => s.name)).toEqual(["Quay Kitchen"]);
    expect((await within()).map((s) => s.name)).toEqual(["Quay Kitchen"]);
    expect(await within("Victoria").catch(() => [])).toEqual([]);
    expect(await within(undefined, "NZ").catch(() => [])).toEqual([]);
  });

  it("a name looked up for an import isn't matched by an address", async () => {
    const p = await provider();
    expect((await p.resolveText("Sight Street", HARBOUR))?.name).not.toBe("Pier Shop");
    expect((await p.resolveText("Pier Shop", HARBOUR))?.providerPlaceId).toBe("pack:harbour/pier-shop");
  });
});

describe("old built-in places and the packs", () => {
  it("a pack's place replaces the old entry of the same name in searches", async () => {
    const fx = packFixture();
    const seoul = { ...fx.PACK_META[0], id: "seoul", name: "Seoul", countryCode: "KR", center: { lat: 37.5665, lng: 126.978 }, areas: ["Seoul"], itineraries: [] };
    const palace = { ...(await fx.PLACES_LOADERS.harbour())[0], id: "gyeongbokgung", name: "Gyeongbokgung", lat: 37.5796, lng: 126.9771 };
    await freshPacks({ PACK_META: [seoul], PLACES_LOADERS: { seoul: async () => [palace] } });
    const { mockPlaces } = await import("@/providers/places/mock");
    const found = await mockPlaces.autocomplete({ query: "Gyeongbokgung", bias: seoul.center, sessionToken: "t" });
    expect(found.map((s) => s.providerPlaceId)).toEqual(["pack:seoul/gyeongbokgung"]);
    expect(await mockPlaces.details("mock:gyeongbokgung-palace")).toMatchObject({ name: "Gyeongbokgung Palace" });
  });
});
