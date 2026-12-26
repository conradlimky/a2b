import { describe, expect, it } from "vitest";
import { guideShopping as G } from "./guide";

describe("built-in shopping guide", () => {
  it("names shops, a price and deals for sheet masks in Korea", async () => {
    const t = await G.tip({ text: "Sheet masks", country: "KR" });
    expect(t.shops.map((s) => s.name)).toContain("Olive Young");
    expect(t.price).toEqual({ low: 1000, high: 4000, per: "a sheet", currency: "KRW" });
    expect(t.deals.length).toBeGreaterThan(0);
  });
  it.each([["Neck warmer", "Daiso"], ["Shell pants", "Decathlon"], ["Hiking shoes", "Decathlon"], ["Crampons (aijen)", "Jongno 5-ga outdoor shops"], ["Down jacket", "Uniqlo"], ["Inner thermal wear", "Uniqlo"], ["Waterproof hiking boots", "Decathlon"]])("%s: %s", async (text, shop) =>
    expect((await G.tip({ text, country: "KR" })).shops.map((s) => s.name)).toContain(shop));
  it("knows each country's refund, and stays quiet where it knows nothing", async () => {
    expect(G.refund("KR")).toMatchObject({ min: 15000, currency: "KRW" });
    expect(G.refund("JP")).toMatchObject({ min: 5000, currency: "JPY" });
    expect(G.refund("FR")).toBeNull();
    expect(await G.tip({ text: "Sheet masks", country: "FR" })).toEqual({ shops: [], price: null, deals: [] });
    expect((await G.tip({ text: "Flight ticket (MU-580)", country: "KR" })).shops).toEqual([]);
  });
});
