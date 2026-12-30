import { beforeEach, describe, expect, it, vi } from "vitest";

beforeEach(() => vi.resetModules());

describe("shop branches", () => {
  it("come with a city's pack, and only then", async () => {
    const { guideShopping } = await import("@/providers/shopping");
    expect(guideShopping.branches("Olive Young")).toEqual([]);
    const { loadCityPack } = await import("@/city-packs");
    await loadCityPack("tokyo"); // no shops.json: the pack still loads
    expect(guideShopping.branches("Olive Young")).toEqual([]);
    await loadCityPack("seoul");
    const found = guideShopping.branches("Olive Young");
    expect(found.length).toBeGreaterThan(20);
    expect(found[0]).toEqual({ lat: 37.4496, lng: 127.1276 });
    expect(guideShopping.branches("Montbell")).toEqual([]);
  });
  it("every shops.json names chains the shopping guide knows, at places inside its city", async () => {
    const { SHOPS_LOADERS, PACK_META } = await import("./generated");
    const guide = (await import("node:fs")).readFileSync("src/providers/shopping/guide.ts", "utf8");
    const { haversineKm } = await import("@/lib/geo");
    for (const [id, load] of Object.entries(SHOPS_LOADERS)) {
      const meta = PACK_META.find((m) => m.id === id)!;
      for (const [name, at] of Object.entries((await load()).branches)) {
        expect(guide, `${id}: ${name}`).toContain(`"${name}"`);
        for (const [lat, lng] of at) expect(haversineKm(meta.center, { lat, lng }), `${id}: ${name}`).toBeLessThan(meta.radiusKm);
      }
    }
  });
});
