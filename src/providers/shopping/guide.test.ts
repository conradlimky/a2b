import { describe, expect, it } from "vitest";
import { loadCountryGuide } from "@/country-guides/load";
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
  it.each([["Slippers", "KR"], ["Flip flops", "KR"], ["Hair clips", "KR"], ["Ice cream", "KR"], ["Painting", "KR"], ["Pillow", "KR"], ["Skirt", "JP"], ["Skipping rope", "JP"]])("%s (%s) isn't taken for the word inside it", async (text, country) => {
    const names = (await G.tip({ text, country })).shops.map((s) => s.name);
    for (const wrong of ["Olive Young", "Pharmacy", "Matsumoto Kiyoshi", "Montbell"]) expect(names).not.toContain(wrong);
  });
  it.each([["Lip balm", "KR", "Olive Young"], ["Lipstick", "JP", "Matsumoto Kiyoshi"], ["Hand cream", "KR", "Olive Young"], ["Pain relief patches", "KR", "Pharmacy"], ["Ski jacket", "JP", "Montbell"], ["Tshirts", "JP", "Uniqlo"], ["Raincoat", "JP", "Montbell"]])("%s (%s): %s", async (text, country, shop) =>
    expect((await G.tip({ text, country })).shops.map((s) => s.name)).toContain(shop));
  it("sends Nonfiction's Santal Cream to the perfume shop, not for skincare", async () => {
    const t = await G.tip({ text: "NONFICTION Santal Cream", country: "KR" });
    expect(t.shops.map((s) => s.name)).toEqual(["Nonfiction"]);
    expect(t.price).toMatchObject({ low: 88000, high: 198000 });
  });
  it("knows each country's refund, and stays quiet where it knows nothing", async () => {
    expect(G.refund("KR")).toMatchObject({ min: 15000, currency: "KRW" });
    expect(G.refund("JP")).toMatchObject({ min: 5000, currency: "JPY" });
    expect(G.refund("FR")).toBeNull();
    expect(await G.tip({ text: "Sheet masks", country: "FR" })).toEqual({ shops: [], price: null, deals: [] });
    expect((await G.tip({ text: "Flight ticket (ZZ-560)", country: "KR" })).shops).toEqual([]);
  });
  it("reads the refund rule from the country's guide where it has no figures of its own", async () => {
    const rule = (await loadCountryGuide("HK"))?.essentials.taxFree?.value;
    await G.tip({ text: "Sheet masks", country: "HK" });
    expect(G.refund("HK")).toEqual(rule ? { min: null, currency: null, how: [rule] } : null);
    expect(G.refund("KR")).toMatchObject({ min: 15000 });
  });
});
