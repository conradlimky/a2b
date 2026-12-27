import { describe, expect, it } from "vitest";
import { buildSeeds } from "@/seed";
import { largeTrip } from "@/seed/large";
import type { TripBundle } from "@/domain/types";
import { cityPlan, type CityStop } from "./layout";
import { modelFor, roomFor } from "./models";

const stopsOf = (b: TripBundle): CityStop[] =>
  b.items.flatMap((i) => (i.type === "place" && i.lat != null && i.lng != null ? [{ id: i.id, name: i.name, kind: i.kind, lat: i.lat, lng: i.lng }] : []));

describe("mini city", () => {
  const stops = stopsOf(buildSeeds()[0]);
  const plan = cityPlan(stops, "seoul");
  const at = (name: string) => plan.plots.find((p) => p.name === name)!;

  it("gives every stop a plot, and one building to a place visited on several days", () => {
    expect(plan.plotOf.size).toBe(stops.length);
    expect(plan.plots.length).toBeLessThan(stops.length);
    expect(plan.plots.filter((p) => /JULI302/.test(p.name))).toHaveLength(1);
  });

  it("keeps plots apart and on the board", () => {
    for (const [i, p] of plan.plots.entries()) {
      expect(Math.abs(p.x)).toBeLessThan(plan.half.x);
      expect(Math.abs(p.z)).toBeLessThan(plan.half.z);
      for (const q of plan.plots.slice(i + 1)) expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThan((roomFor(p.model) + roomFor(q.model)) * 0.8);
    }
  });

  it("keeps compass directions: the palace is north-west of the Lotte tower, the airport far west", () => {
    const palace = at("Gyeongbokgung Palace"), mall = at("Lotte World Mall"), airport = at("Incheon Airport Terminal 1");
    expect(palace.x).toBeLessThan(mall.x);
    expect(palace.z).toBeLessThan(mall.z);
    expect(airport.x).toBeLessThan(palace.x);
  });

  it("joins every plot with streets, is the same every time, and copes with 300 stops or none", () => {
    expect(plan.streets).toHaveLength(plan.plots.length - 1);
    expect(cityPlan(stops, "seoul")).toEqual(plan);
    const t0 = performance.now();
    const big = cityPlan(stopsOf(largeTrip()), "large");
    expect(performance.now() - t0).toBeLessThan(1500);
    expect(big.plots.length).toBeGreaterThan(0);
    const empty = cityPlan([], "none");
    expect(empty.plots).toEqual([]);
    expect(new Set(empty.fillers.map((f) => f.model))).toEqual(new Set(["tree"]));
  });
});

describe("which toy building", () => {
  it.each([
    ["Gyeongbokgung Palace", "sight", "palace"],
    ["N Seoul Tower", "sight", "tower"],
    ["Lotte World Mall", "shop", "shop"],
    ["Lotte Town Christmas Market, Lotte World Tower", "event", "market"],
    ["Class, Hanyang University", "other", "campus"],
    ["Lunch near Konkuk Univ station", "other", "spot"],
    ["Gwangjang Market", "food", "market"],
    ["Gyetan-jip, Jayang station", "food", "eatery"],
    ["Everland", "activity", "wheel"],
    ["Konjiam Resort, 6 h", "activity", "slope"],
    ["Baegundae Peak, 836 m", "outdoor", "mountain"],
    ["Fushimi Inari Taisha", "sight", "torii"],
    ["Kinkaku-ji", "sight", "temple"],
    ["Dong Seoul Bus Terminal", "transit", "station"],
    ["Somewhere nice", "sight", "hall"],
  ] as const)("%s", (name, kind, model) => expect(modelFor(name, kind)).toBe(model));
});
