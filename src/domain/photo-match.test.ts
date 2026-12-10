import { describe, expect, it } from "vitest";
import { buildSeeds } from "@/seed";
import { deriveTrip } from "@/features/planner/derive";
import { matchPhoto, type MatchDay } from "./photo-match";

const view = deriveTrip(buildSeeds()[0]);
const days: MatchDay[] = view.days.map((d) => ({ id: d.day.id, date: d.date, items: d.plans.flatMap((p) => p.items) }));
const [, day2, day3] = days;
const named = (d: MatchDay, n: string) => d.items.find((i) => i.name === n)!;
const meta = (date: string | null, minutes: number | null, lat: number | null = null, lng: number | null = null) => ({ date, minutes, lat, lng });

describe("matching photos to stops", () => {
  it("by time: 10:14 on 28 Dec is Seoul Forest, even when uploaded from another day", () => {
    expect(matchPhoto(meta("2026-12-28", 614), day2.id, days)).toEqual({ dayId: day3.id, itemId: named(day3, "Seoul Forest").id, by: "time" });
  });
  it("a little after a stop ends still counts; long after doesn't", () => {
    expect(matchPhoto(meta("2026-12-28", 10 * 60 + 70), day3.id, days).itemId).toBe(named(day3, "Seoul Forest").id);
    expect(matchPhoto(meta("2026-12-28", 12 * 60), day3.id, days).itemId).toBeNull();
  });
  it("by place when the time says nothing: within 300 m of a stop", () => {
    const forest = named(day3, "Seoul Forest");
    expect(matchPhoto(meta(null, null, forest.lat! + 0.001, forest.lng!), day3.id, days)).toEqual({ dayId: day3.id, itemId: forest.id, by: "place" });
    expect(matchPhoto(meta(null, null, forest.lat! + 0.01, forest.lng!), day3.id, days).itemId).toBeNull();
  });
  it("no EXIF, or a date outside the trip: the day it was added to, no stop", () => {
    expect(matchPhoto(null, day2.id, days)).toEqual({ dayId: day2.id, itemId: null, by: null });
    expect(matchPhoto(meta("2025-05-01", 600), day2.id, days)).toEqual({ dayId: day2.id, itemId: null, by: null });
  });
});
