import { describe, expect, it } from "vitest";
import { guideShopping } from "@/providers/shopping";
import { buildSeeds, SEOUL_TRIP_ID } from "@/seed";
import { neededFor, onTheWay, shopRun } from "./advice";

const seoul = buildSeeds().find((b) => b.trip.id === SEOUL_TRIP_ID)!;
const day = (re: RegExp) => seoul.days.find((d) => seoul.plans.some((p) => p.isPrimary && p.dayId === d.id && seoul.items.some((i) => i.dayPlanId === p.id && re.test(i.name))))!.dayIndex + 1;

describe("what a thing to buy is for", () => {
  const ski = day(/Konjiam/);
  it("a ski helmet is for the first ski day, and can be hired there", () => {
    expect(neededFor(seoul, "Ski helmet", 1)).toMatchObject({ stop: "Konjiam Resort, 6 h", day: ski, days: 2, hire: true });
    expect(neededFor(seoul, "Ski helmet", ski + 1)).toMatchObject({ day: ski + 1, days: 1 });
    expect(neededFor(seoul, "Ski helmet", ski + 2)).toBeNull();
  });
  it("crampons are for the mountain, not the ski slope or a park", () => {
    const n = neededFor(seoul, "Crampons (aijen)", ski);
    expect(n).toMatchObject({ hire: false });
    expect(n!.stop).toMatch(/Baegundae|Seorak|Ulsan|san/);
    expect(n!.day).toBeGreaterThan(ski);
  });
  it.each(["Sheet masks", "NONFICTION Santal Cream", "Skincare", "Skirt"])("%s is for no stop in particular", (x) => expect(neededFor(seoul, x, 1)).toBeNull());
});

describe("shops on the way", () => {
  it("names a shop near a stop made before the thing is needed", async () => {
    const { shops } = await guideShopping.tip({ text: "Ski helmet", country: "KR" });
    const market = day(/^Gwangjang Market/);
    const [first] = onTheWay(seoul, shops, guideShopping.branches, 1, day(/Konjiam/) - 1);
    expect(first).toMatchObject({ shop: { name: "Jongno 5-ga outdoor shops" }, stop: { name: "Gwangjang Market", day: market } });
    expect(first.km).toBeLessThan(0.8);
    expect(onTheWay(seoul, shops, guideShopping.branches, market + 1, market + 1).every((w) => w.stop.day === market + 1)).toBe(true);
  });
  it("has nothing to say where no branches are known", () => expect(onTheWay(seoul, [{ name: "Montbell" }], guideShopping.branches, 1, 17)).toEqual([]));
});

describe("a trip to the shops", () => {
  const here = { name: "Here", lat: 37.5, lng: 127, day: 4 };
  const places: Record<string, { lat: number; lng: number }[]> = { Big: [{ lat: 37.505, lng: 127 }], Near: [{ lat: 37.501, lng: 127 }], Far: [{ lat: 37.6, lng: 127 }] };
  const thing = (text: string, shops: string[], shop?: string) => ({ item: { text, shop }, shops: shops.map((name) => ({ name })) });
  const run = (...x: ReturnType<typeof thing>[]) => shopRun(x, (s) => places[s] ?? [], [here]).map((g) => [g.shop.name, g.items.map((i) => i.text)]);
  it("goes to the shop with the most on the list, then the rest, each thing once", () => {
    expect(run(thing("a", ["Near", "Big"]), thing("b", ["Big"]), thing("c", ["Near"]), thing("d", ["Far"]))).toEqual([["Near", ["a", "c"]], ["Big", ["b"]]]);
  });
  it("keeps to the shop picked for a thing", () => {
    expect(run(thing("a", ["Near", "Big"], "Big"))).toEqual([["Big", ["a"]]]);
    expect(run(thing("a", ["Near", "Far"], "Far"))).toEqual([]);
    expect(run(thing("a", ["Near"], "Here"))).toEqual([["Here", ["a"]]]); // a stop of your own
  });
});
