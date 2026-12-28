import { afterEach, describe, expect, it, vi } from "vitest";
import { photonPlaces } from "./photon";

const place = (name: string, key: string, value: string, lat: number, lng: number, id: number) => ({
  geometry: { coordinates: [lng, lat] }, properties: { name, osm_type: "N", osm_id: id, osm_key: key, osm_value: value, city: "Berlin" },
});
const box = (lat: number, lng: number, d: number) => ({ south: lat - d, north: lat + d, west: lng - d, east: lng + d });

afterEach(() => vi.unstubAllGlobals());

describe("nearby places (Photon)", () => {
  it("asks once for sights and parks around the middle of the area, and sorts them by kind", async () => {
    const fetch = vi.fn(async (u: string) => (void u, new Response(JSON.stringify({ features: [place("Tiergarten", "leisure", "park", 52.5145, 13.3501, 1), place("Max-Liebermann-Haus", "tourism", "gallery", 52.5163, 13.3790, 2)] }))));
    vi.stubGlobal("fetch", fetch);
    const area = box(52.5163, 13.3777, 0.009);
    const [sights, parks] = await Promise.all([photonPlaces.nearby("sight", area, 8), photonPlaces.nearby("outdoor", area, 8)]);
    expect([sights, parks].map((x) => x.map((p) => p.name))).toEqual([["Max-Liebermann-Haus"], ["Tiergarten"]]);
    expect(fetch).toHaveBeenCalledTimes(1);
    const u = new URL(fetch.mock.calls[0][0]);
    expect(u.pathname).toBe("/reverse");
    expect(u.searchParams.getAll("osm_tag")).toContain("leisure:park");
    expect(Number(u.searchParams.get("radius"))).toBeLessThan(2);
  });

  it("a whole trip's area, or no connection, gets the built-in places", async () => {
    const fetch = vi.fn(async () => Promise.reject(new TypeError("offline")));
    vi.stubGlobal("fetch", fetch);
    expect((await photonPlaces.nearby("sight", box(37.5, 127, 0.4), 8)).length).toBeGreaterThan(0);
    expect(fetch).not.toHaveBeenCalled();
    await expect(photonPlaces.nearby("cafe", box(48.85, 2.35, 0.009), 8)).resolves.toEqual([]);
  });
});

describe("keeping to a region (Photon)", () => {
  const at = (name: string, id: number, where: object, key = "amenity") => {
    const f = place(name, key, "restaurant", 35 + id / 10, 135.7, id);
    return { ...f, properties: { ...f.properties, city: undefined, country: "Japan", countrycode: "JP", ...where } };
  };
  const answer = (...features: object[]) => {
    const fetch = vi.fn(async (u: string) => (void u, new Response(JSON.stringify({ features }))));
    vi.stubGlobal("fetch", fetch);
    return fetch;
  };
  it("names the prefecture most of the neighbours are in; Tokyo is a city without one", async () => {
    answer(at("a", 1, { state: "Nara Prefecture" }), at("b", 2, { state: "Kyoto Prefecture" }), at("c", 3, { state: "Kyoto Prefecture" }));
    await expect(photonPlaces.region({ lat: 35.01, lng: 135.77 })).resolves.toEqual({ countryCode: "JP", country: "Japan", area: "Kyoto Prefecture" });
    answer(at("a", 1, { city: "Tokyo" }));
    await expect(photonPlaces.region({ lat: 35.68, lng: 139.65 })).resolves.toMatchObject({ area: "Tokyo" });
  });
  it("asks for the country, and leaves out other prefectures", async () => {
    const fetch = answer(at("Ichiran", 4, { state: "Osaka Prefecture" }), at("Ichiran", 5, { state: "Kyoto Prefecture" }));
    const req = { query: "ichiran", bias: { lat: 35.01, lng: 135.77 }, sessionToken: "" };
    const kyoto = await photonPlaces.autocomplete({ ...req, within: { countryCode: "JP", area: "Kyoto Prefecture" } });
    expect(kyoto.map((s) => s.providerPlaceId)).toEqual(["osm:N5"]);
    expect(new URL(fetch.mock.calls[0][0]).searchParams.get("countrycode")).toBe("JP");
    expect(await photonPlaces.autocomplete({ ...req, within: { countryCode: "JP" } })).toHaveLength(2);
  });
  it("says when it can't be reached, unless a built-in place fits; finding nothing is an answer", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("refused"))));
    const find = (query: string) => photonPlaces.autocomplete({ query, bias: { lat: 37.57, lng: 127 }, sessionToken: "" });
    await expect(find("zzz nowhere")).rejects.toThrow();
    expect((await find("gwangjang market"))[0].name).toBe("Gwangjang Market");
    answer();
    await expect(find("zzz still nowhere")).resolves.toEqual([]);
  });
  it("puts the very place that was typed first, before built-in ones that share a word", async () => {
    const gwangjang = { lat: 37.57, lng: 127 };
    answer(at("Gwangjang Market Annex", 20, { country: "South Korea", countrycode: "KR" }), at("Market", 21, { country: "South Korea", countrycode: "KR" }));
    const names = async (query: string) => (await photonPlaces.autocomplete({ query, bias: gwangjang, sessionToken: "" })).map((s) => s.name);
    expect((await names("market"))[0]).toBe("Market");
    expect((await names("gwangjang market")).slice(0, 2)).toEqual(["Gwangjang Market", "Gwangjang Market Annex"]);
  });
  it("puts bus stops and signboards of the same name last", async () => {
    answer(at("Blue Teahouse", 6, {}, "highway"), at("Blue Teahouse", 40, {}, "information"), at("Blue Teahouse", 80, {}, "historic"));
    const [first] = await photonPlaces.autocomplete({ query: "blue teahouse", bias: null, sessionToken: "" });
    expect(first.providerPlaceId).toBe("osm:N80");
  });
});
