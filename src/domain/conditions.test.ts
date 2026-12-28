import { describe, expect, it } from "vitest";
import { dayLocation, placeKey, summarise, tempScale, wearFor } from "./conditions";
import { inForecastRange } from "@/providers/weather";
import type { Item, Reservation } from "./types";

const at = (lat: number | null, lng: number | null) => ({ type: "place", lat, lng }) as Item;

describe("conditions", () => {
  it("places a day at its stops, else the lodging, else the trip", () => {
    expect(dayLocation([at(37, 127), at(38, 128), at(null, null)], [], null)).toEqual({ lat: 37.5, lng: 127.5 });
    const hotel = { lat: 35, lng: 139 } as Reservation;
    expect(dayLocation([at(null, null)], [hotel], { lat: 1, lng: 2 })).toEqual({ lat: 35, lng: 139 });
    expect(dayLocation([], [], { lat: 1, lng: 2 })).toEqual({ lat: 1, lng: 2 });
    expect(placeKey({ lat: 37.56, lng: 127.04 })).toBe(placeKey({ lat: 37.6, lng: 126.95 }));
  });

  it("summarises extremes and scales bars to include 0 °C", () => {
    const s = summarise([
      { n: 1, weather: { hi: 4, lo: -3, precipChance: 0.2, snowCm: null }, sunset: 1040 },
      { n: 2, weather: { hi: 2, lo: -8, precipChance: 0.5, snowCm: 3 }, sunset: 1038 },
      { n: 3, weather: null, sunset: null },
    ]);
    expect(s).toEqual({ coldest: { lo: -8, n: 2 }, warmest: { hi: 4, n: 1 }, wetLikely: [2], earliestSunset: { set: 1038, n: 2 } });
    expect(tempScale([{ hi: 9, lo: 2, precipChance: null, snowCm: null }])).toEqual({ min: 0, max: 9 });
    expect(tempScale([null])).toBeNull();
    expect([wearFor(-8, 2), wearFor(-1, 6), wearFor(8, 17), wearFor(18, 27)]).toEqual(["thermal", "coat", "jacket", "light"]);
  });

  it("asks the forecast only for the next 16 days", () => {
    expect(inForecastRange(["2026-12-09", "2026-12-10", "2026-12-25", "2026-12-26"], "2026-12-10")).toEqual({
      forecast: ["2026-12-10", "2026-12-25"],
      other: ["2026-12-09", "2026-12-26"],
    });
  });
});
