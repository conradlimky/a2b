import { describe, expect, it } from "vitest";
import { buildSeeds } from "@/seed";
import { largeTrip } from "@/seed/large";
import type { TripBundle } from "@/domain/types";
import { cityPlan, type CityStop } from "./layout";
import type { Landmark } from "@/city-packs/types";
import { inBlossom, landmarkFor, modelFor, roomFor } from "./models";

const stopsOf = (b: TripBundle): CityStop[] =>
  b.items.flatMap((i) => (i.type === "place" && i.lat != null && i.lng != null ? [{ id: i.id, name: i.name, kind: i.kind, lat: i.lat, lng: i.lng }] : []));

describe("mini city", () => {
  const stops = stopsOf(buildSeeds()[0]);
  const plan = cityPlan(stops, "seoul");
  const at = (name: string) => plan.plots.find((p) => p.name === name)!;

  it("gives every stop a plot, and one building to a place visited on several days", () => {
    expect(plan.plotOf.size).toBe(stops.length);
    expect(plan.plots.length).toBeLessThan(stops.length);
    expect(plan.plots.filter((p) => /RIVER27/.test(p.name))).toHaveLength(1);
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
    ["Class, City University", "other", "campus"],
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
    // "ridge" inside "bridge", "dome" inside "Domestic", a macron before -ji, and -dera
    ["Rainbow Bridge", "sight", "bridge"],
    ["Harbour Bridge", "sight", "bridge"],
    ["Dragon Ridge", "outdoor", "mountain"],
    ["Domestic Terminal", "transit", "station"],
    ["Tokyo Dome", "sight", "arena"],
    ["Sensō-ji", "sight", "temple"],
    ["Senso\u0304-ji", "sight", "temple"],
    ["Kiyomizu-dera", "sight", "temple"],
    ["Fuji-jiman Bar", "sight", "hall"],
  ] as const)("%s", (name, kind, model) => expect(modelFor(name, kind)).toBe(model));
});

describe("a city's own landmarks", () => {
  const tokyo: Landmark[] = [
    { match: "tokyo\\s+tower\\b|東京タワー", part: "tokyoTower", room: 1.3, name: "Tokyo Tower" },
    { match: "sens[oō][- ]?ji\\b|浅草寺", part: "sensoji", room: 1.4, name: "Senso-ji" },
    { match: "\\btokyo\\s+station\\b", part: "tokyoStation", room: 1.6, name: "Tokyo Station" },
    { match: "(", part: "broken", room: 1.2, name: "A test nobody can read" },
  ];
  const kyoto: Landmark[] = [{ match: "kinkaku-?ji|golden pavilion", part: "kinkakuji", room: 1.5, name: "Kinkaku-ji" }];
  // each stop gets the landmarks of the city it stands in, whatever the trip's own pack is
  const marksAt = (s: CityStop) => (s.lng > 138 ? { id: "tokyo", landmarks: tokyo } : s.lng > 135.6 ? { id: "kyoto", landmarks: kyoto } : null);
  const stop = (name: string, kind: CityStop["kind"], lat: number, lng: number): CityStop => ({ id: name, name, kind, lat, lng });
  const trip = [
    stop("Tokyo Tower", "sight", 35.6586, 139.7454),
    stop("TOKYO TOWER, main deck", "activity", 35.6587, 139.7455),
    stop("Sensō-ji", "sight", 35.7148, 139.7967),
    stop("Tokyo Station", "transit", 35.6812, 139.7671),
    stop("Tokyo Tower Station", "transit", 35.655, 139.75),
    stop("Hilton Tokyo Tower", "lodging", 35.66, 139.74),
    stop("Dinner near Tokyo Tower", "other", 35.657, 139.746),
    stop("Tokyo Tower Ramen", "food", 35.6575, 139.744),
    stop("Kinkaku-ji", "sight", 35.0394, 135.7292),
    { ...stop("Tokyo Tower", "sight", 34.6525, 135.5063), id: "Osaka's" },
  ];
  const plan = cityPlan(trip, "japan", marksAt);
  const plot = (id: string) => plan.plots[plan.plotOf.get(id)!];

  it("beat the shared buildings and bring their own room, with the shared one kept to fall back on", () => {
    expect(plot("Tokyo Tower")).toMatchObject({ model: "tokyo/tokyoTower", plain: "latticeTower" });
    expect(plot("TOKYO TOWER, main deck").model).toBe("tokyo/tokyoTower");
    expect(plot("Sensō-ji")).toMatchObject({ model: "tokyo/sensoji", plain: "temple" });
    expect(plot("Tokyo Station")).toMatchObject({ model: "tokyo/tokyoStation", plain: "station" });
    const tower = plot("Tokyo Tower"), station = plot("Tokyo Station");
    for (const q of plan.plots) {
      if (q !== station) expect(Math.hypot(q.x - station.x, q.z - station.z)).toBeGreaterThan((1.6 + roomFor(q.plain)) * 0.8);
      if (q !== tower && q !== station && !q.model.includes("/")) expect(Math.hypot(q.x - tower.x, q.z - tower.z)).toBeGreaterThan((1.3 + roomFor(q.plain)) * 0.8);
    }
  });

  it("aren't the station, hotel, dinner or noodle shop named after them", () => {
    expect(plot("Tokyo Tower Station")).toMatchObject({ model: "latticeTower", plain: "latticeTower" });
    expect(plot("Hilton Tokyo Tower").model).toBe("hotel");
    expect(plot("Dinner near Tokyo Tower").model).toBe("spot");
    expect(plot("Tokyo Tower Ramen").model).toBe("eatery");
    expect(landmarkFor("Tokyo Tower", "night", tokyo)).toBeNull();
    expect(landmarkFor("Tokyo Tower", "shop", tokyo)?.part).toBe("tokyoTower");
    expect(landmarkFor("Somewhere (", "sight", tokyo)).toBeNull();
  });

  it("are each city's own in a trip through several", () => {
    expect(plot("Kinkaku-ji")).toMatchObject({ model: "kyoto/kinkakuji", plain: "temple" });
    // Osaka has none here, so its "Tokyo Tower" is only a lattice tower
    expect(plan.plots.filter((p) => p.name === "Tokyo Tower").map((p) => p.model).sort()).toEqual(["latticeTower", "tokyo/tokyoTower"]);
  });

  it("change nothing for a trip that has none", () => {
    const stops = stopsOf(buildSeeds()[0]);
    const before = cityPlan(stops, "seoul");
    expect(cityPlan(stops, "seoul", () => ({ id: "tokyo", landmarks: tokyo }))).toEqual(before);
    for (const p of before.plots) expect(p.model).toBe(p.plain);
  });

  it("cherry trees follow the pack's months, and only Korea and Japan have them without one", () => {
    expect(inBlossom(4, [3, 4], "JP")).toBe(true);
    expect(inBlossom(4, [1, 2], "JP")).toBe(false);
    expect(inBlossom(2, [1, 2], "TW")).toBe(true);
    expect(inBlossom(4, undefined, "JP")).toBe(true);
    expect(inBlossom(4, [], "KR")).toBe(true);
    expect(inBlossom(5, undefined, "KR")).toBe(false);
    expect(inBlossom(4, undefined, "SG")).toBe(false);
    expect(inBlossom(4, [], null)).toBe(false);
    expect(inBlossom(null, [3, 4], "JP")).toBe(false);
  });
});
