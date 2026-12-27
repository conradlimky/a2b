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
      ["Seoul Forest", "Class, Hanyang University", 645, 780],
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

describe("what fits", () => {
  const forest = day3.find((i) => i.name === "Seoul Forest")!;
  const w = freeWindows(day3)[0];
  it("a café next to Seoul Forest fits right after it; one across town doesn't", () => {
    const near = fitInto(w, at(forest.lat! + 0.002, forest.lng!), 4.5, 1)!;
    expect(near.start).toBe(650);
    expect(near.minutes).toBe(45);
    expect(fitInto(w, at(37.2, 127.6), 4.5, 1)).toBeNull();
  });
  it("opening hours count: closed that weekday, or not open yet", () => {
    const c = at(forest.lat! + 0.002, forest.lng!);
    expect(fitInto(w, { ...c, closedWeekdays: [1] }, 4.5, 1)).toBeNull();
    expect(fitInto(w, { ...c, hoursText: "12:00–22:00" }, 4.5, 1)).toBeNull();
    expect(fitInto(w, { ...c, hours: { timezone: "Asia/Seoul", periods: [{ day: 1, open: 600, close: 1200 }] } }, 4.5, 1)?.hoursKnown).toBe(true);
    expect(openFor(c, 1, 600, 660)).toBeNull();
  });
  it("ranks by time on the move and keeps the best few", () => {
    const cs = [at(forest.lat! + 0.01, forest.lng!, { name: "far" }), at(forest.lat! + 0.001, forest.lng!, { name: "near" }), at(37.2, 127.6, { name: "too far" })];
    expect(gapIdeas(w, cs, 4.5, 1).map((x) => x.c.name)).toEqual(["near", "far"]);
  });
  it("mixes the kinds instead of offering the four nearest cafés", () => {
    const cs = [1, 2, 3, 4].map((k) => at(forest.lat! + k / 1e4, forest.lng!, { name: `café ${k}` }));
    cs.push(at(forest.lat! + 0.004, forest.lng!, { name: "museum", kind: "sight" }));
    expect(gapIdeas(w, cs, 4.5, 1).map((x) => x.c.name)).toEqual(["café 1", "museum", "café 2", "café 3"]);
  });
  it("walks to what's round the corner, even where people take the train", () => {
    const c = at(forest.lat! + 0.005, forest.lng!);
    expect(fitInto(w, c, 20, 1)!.travelIn).toBe(fitInto(w, c, 4.5, 1)!.travelIn);
  });
});
