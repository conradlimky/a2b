import { describe, expect, it } from "vitest";
import { buildSeeds } from "@/seed";
import type { TripBundle } from "@/domain/types";
import { covers, packingIdeas, type WeatherDay } from "./packing";

const [seoul, japan] = buildSeeds();
const day = (lo: number, hi: number, precipChance = 0, snowCm = 0): WeatherDay => ({ lo, hi, precipChance, snowCm });
const ids = (b: TripBundle, w: WeatherDay[]) => packingIdeas(b, w).map((x) => x.id);
const bare = (b: TripBundle): TripBundle => ({ ...b, checklists: [] });

describe("packing ideas", () => {
  it("a Seoul winter: cold, snow and winter trails, but thermals are already on the list", () => {
    const w = [day(-9, -1, 0.5, 2), day(-6, 2, 0.1), day(-3, 4, 0.5)];
    expect(ids(seoul, w)).not.toContain("thermals"); // "Inner thermal wear" is on the packing list
    const all = packingIdeas(bare(seoul), w);
    expect(all.map((x) => x.id)).toEqual(["thermals", "hatGloves", "handWarmers", "waterproofBoots", "traction", "passport", "laundry"]);
    expect(all.find((x) => x.id === "thermals")!.why).toEqual({ lo: -9 });
    expect(all.find((x) => x.id === "waterproofBoots")!.why).toEqual({ count: 2 });
    expect(all.find((x) => x.id === "laundry")!.why).toEqual({ count: 16 });
  });

  it("warm and wet: umbrella and sunscreen, no winter kit", () => {
    expect(ids(bare(japan), [day(18, 27, 0.6), day(20, 29, 0)])).toEqual(["umbrella", "sunscreen", "passport"]);
  });

  it("matches whole words only", () => {
    expect(covers("Gloves", "hatGloves")).toBe(true);
    expect(covers("Check what the hotel has", "hatGloves")).toBe(false);
    expect(covers("Crampons (aijen), ₩20,000", "traction")).toBe(true);
  });

  it("no weather: only what the bookings say", () => {
    expect(ids(bare(japan), [])).toEqual(["passport"]);
  });
});
