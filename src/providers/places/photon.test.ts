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
