import { describe, expect, it } from "vitest";
import { buildSeeds } from "@/seed";
import { deriveTrip } from "@/features/planner/derive";
import type { Candidate } from "./recommend";
import type { Item } from "./types";
import { EVENING_END, fitInto, freeWindows, gapIdeas, openFor } from "./gaps";

const view = deriveTrip(buildSeeds()[0]);
const day3 = view.days[2].plans[0].items;
const base = day3[0];
const stop = (id: string, over: Partial<Item>): Item => ({ ...base, id, name: id, durationMinutes: 60, ...over });
const at = (lat: number, lng: number, over: Partial<Candidate> = {}): Candidate => ({ name: `${lat},${lng}`, kind: "cafe", lat, lng, address: "", source: "", ...over });

describe("free windows", () => {
  it("Day 3: only Seoul Forest → class is long enough (the mall runs to 21:00)", () => {
    const w = freeWindows(day3);
    expect(w.map((x) => [x.after.name, x.before?.name ?? null, x.from, x.to])).toEqual([
      ["Seoul Forest", "Class, City University", 645, 780],
    ]);
  });
  it("an early finish leaves the evening; short gaps are skipped; untimed stops are ignored", () => {
    const items = [stop("a", { startTime: "09:00" }), stop("b", { startTime: null }), stop("c", { startTime: "10:30" }), stop("d", { startTime: "13:00" })];
    expect(freeWindows(items).map((x) => [x.after.id, x.before?.id ?? null, x.from, x.to])).toEqual([
      ["c", "d", 690, 780],
      ["d", null, 840, EVENING_END],
    ]);
  });
});

describe("travel is not free time", () => {
  it("no gap on the ride to the airport, and no evening after the flight", () => {
    const items = [
      stop("hotel", { startTime: "07:45", durationMinutes: 10, lat: 37.5403, lng: 127.0702 }),
      stop("airport", { kind: "transit", startTime: "09:45", durationMinutes: 150, lat: 37.4602, lng: 126.4407 }),
    ];
    expect(freeWindows(items, { staying: false })).toEqual([]);
    const later = [items[0], { ...items[1], startTime: "11:45" }];
    expect(freeWindows(later, { staying: false })).toHaveLength(1);
    // at 10:00 there is only time left to get there
    expect(freeWindows(later, { staying: false, now: 600 })).toEqual([]);
  });
  it("landing in the afternoon leaves the evening when you sleep here", () => {
    const landed = [stop("airport", { kind: "transit", startTime: "14:00" })];
    expect(freeWindows(landed).map((x) => [x.from, x.to])).toEqual([[900, EVENING_END]]);
    expect(freeWindows(landed, { now: 1000 }).map((x) => x.from)).toEqual([1000]);
    expect(freeWindows(landed, { staying: false })).toEqual([]);
  });
});

describe("what fits", () => {
  const forest = day3.find((i) => i.name === "Seoul Forest")!;
  const w = freeWindows(day3)[0];
  it("a café next to Seoul Forest fits right after it; one across town doesn't", () => {
    const near = fitInto(w, at(forest.lat! + 0.002, forest.lng!), 1)!;
    expect(near.start).toBe(650);
    expect(near.minutes).toBe(45);
    expect(fitInto(w, at(37.2, 127.6), 1)).toBeNull();
  });
  it("opening hours count: closed that weekday, or not open yet", () => {
    const c = at(forest.lat! + 0.002, forest.lng!);
    expect(fitInto(w, { ...c, closedWeekdays: [1] }, 1)).toBeNull();
    expect(fitInto(w, { ...c, hoursText: "12:00–22:00" }, 1)).toBeNull();
    expect(fitInto(w, { ...c, hours: { timezone: "Asia/Seoul", periods: [{ day: 1, open: 600, close: 1200 }] } }, 1)?.hoursKnown).toBe(true);
    expect(openFor(c, 1, 600, 660)).toBeNull();
  });
  it("hours by weekday and the place's own visit time count too", () => {
    const c = at(forest.lat! + 0.002, forest.lng!, { hoursText: "Mon 12:00–22:00; Tue–Sun 09:00–22:00" });
    expect(fitInto(w, c, 1)).toBeNull();
    expect(fitInto(w, c, 2)?.hoursKnown).toBe(true);
    expect(fitInto(w, c, null)?.hoursKnown).toBe(false);
    expect(openFor({ ...c, hoursText: "Mon–Sun 11:00–14:00, 17:00–22:00" }, 3, 1020, 1080)).toBe(true);
    expect(openFor({ ...c, hoursText: "Mon–Sun 11:00–14:00, 17:00–22:00" }, 3, 840, 900)).toBe(false);
    expect(fitInto(w, { ...c, minutes: 20 }, 2)?.minutes).toBe(20);
    expect(fitInto(w, { ...c, minutes: 600 }, 2)).toBeNull();
  });
  it("ranks by time on the move and keeps the best few", () => {
    const cs = [at(forest.lat! + 0.01, forest.lng!, { name: "far" }), at(forest.lat! + 0.001, forest.lng!, { name: "near" }), at(37.2, 127.6, { name: "too far" })];
    expect(gapIdeas(w, cs, 1).map((x) => x.c.name)).toEqual(["near", "far"]);
  });
  it("mixes the kinds instead of offering the four nearest cafés", () => {
    const cs = [1, 2, 3, 4].map((k) => at(forest.lat! + k / 1e4, forest.lng!, { name: `café ${k}` }));
    cs.push(at(forest.lat! + 0.004, forest.lng!, { name: "museum", kind: "sight" }));
    expect(gapIdeas(w, cs, 1).map((x) => x.c.name)).toEqual(["café 1", "museum", "café 2", "café 3"]);
  });
});
