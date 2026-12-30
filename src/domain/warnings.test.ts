import { describe, expect, it } from "vitest";
import { buildSeeds } from "@/seed";
import type { Item } from "./types";
import { firstWet, hoursOn, parseHours, schedule, warningsFor } from "./warnings";

const [seoul] = buildSeeds();
const base = seoul.items[0];
const it_ = (id: string, over: Partial<Item>): Item => ({ ...base, id, name: id, startTime: null, durationMinutes: 60, openingHoursText: "", closedWeekdays: [], kind: "sight", ...over });
const none = { sunset: null, rush: [] as [number, number][], lastTransit: null };

describe("opening hours", () => {
  it("reads spans, past-midnight closes and trail entry cut-offs", () => {
    expect(parseHours("08:00–22:00")).toEqual({ open: 480, close: 1320, entryOnly: false });
    expect(parseHours("16:00-01:00")).toEqual({ open: 960, close: 1500, entryOnly: false });
    expect(parseHours("Entry until 12:00 (winter)")).toEqual({ open: 0, close: 720, entryOnly: true });
    expect(parseHours("by appointment")).toBeNull();
    expect(parseHours("00:00–00:00")).toEqual({ open: 0, close: 1440, entryOnly: false });
  });
  it("reads hours by weekday: the day's own, none on a day left out, unknown without a date", () => {
    const text = "Tue–Thu 09:00–17:00; Fri 09:00–21:00; Sat–Sun 11:00–14:00, 17:00–22:00";
    expect(parseHours(text, 3)).toEqual({ open: 540, close: 1020, entryOnly: false });
    expect(parseHours(text, 5)?.close).toBe(1260);
    expect(hoursOn(text, 0).map((h) => [h.open, h.close])).toEqual([[660, 840], [1020, 1320]]);
    expect(hoursOn(text, 1)).toEqual([]);
    expect(hoursOn(text, null)).toEqual([]);
    expect(hoursOn(text)).toEqual([]);
    // a range that wraps the week, and plain text that only looks like a weekday
    expect(parseHours("Sat–Mon 10:00–18:00", 0)?.open).toBe(600);
    expect(parseHours("Sat–Mon 10:00–18:00", 2)).toBeNull();
    expect(hoursOn("Sunrise to sunset", 0)).toEqual([]);
    expect(parseHours("09:00–17:00", 4)).toEqual({ open: 540, close: 1020, entryOnly: false });
  });
  it("warns by that day's hours, and not between lunch and dinner sittings alone", () => {
    const text = "Tue–Thu 09:00–17:00; Fri 09:00–21:00; Sat–Sun 11:00–14:00, 17:00–22:00";
    const on = (date: string | null, startTime: string) =>
      (warningsFor({ items: [it_("x", { startTime, openingHoursText: text })], date, travel: new Map(), ...none }).byItem.get("x") ?? []).map((w) => (w.kind === "hours" ? `hours ${w.hours.open}` : w.kind));
    expect(on("2027-01-08", "18:00")).toEqual([]); // Friday, open late
    expect(on("2027-01-07", "18:00")).toEqual(["hours 540"]); // Thursday
    expect(on("2027-01-09", "12:30")).toEqual([]); // Saturday lunch
    expect(on("2027-01-09", "18:00")).toEqual([]); // and dinner
    expect(on("2027-01-09", "15:00")).toEqual(["hours 1020"]); // between the two
    expect(on(null, "23:00")).toEqual([]); // no date, no weekday
  });
});

describe("rain and snow on outdoor stops", () => {
  const hours = Array.from({ length: 24 }, (_, h) => ({ t: 1, feels: null, p: h === 15 ? 1.2 : h === 9 ? 0.1 : 0, snow: h === 15 ? 0.8 : 0, cloud: 90 }));
  const kinds = (over: Partial<Item>, hs: typeof hours | null = hours) =>
    warningsFor({ items: [it_("x", { kind: "outdoor", ...over })], date: null, travel: new Map(), ...none, hours: hs }).byItem.get("x") ?? [];
  it("names the first wet hour of the visit, and leaves drizzle, dry visits and indoor stops alone", () => {
    expect(kinds({ startTime: "14:00", durationMinutes: 120 })).toEqual([{ kind: "wet", from: 900, fall: "snow" }]);
    expect(kinds({ startTime: "15:20", durationMinutes: 60, kind: "event" })).toEqual([{ kind: "wet", from: 920, fall: "snow" }]);
    expect(kinds({ startTime: "15:00", durationMinutes: 60 })).toEqual([{ kind: "wet", from: 900, fall: "snow" }]);
    expect(kinds({ startTime: "14:00", durationMinutes: 60 })).toEqual([]);
    expect(kinds({ startTime: "16:00", durationMinutes: 60 })).toEqual([]);
    expect(kinds({ startTime: "09:00", durationMinutes: 60 })).toEqual([]);
    expect(kinds({ startTime: "14:00", durationMinutes: 120, kind: "cafe" })).toEqual([]);
    expect(kinds({ startTime: "14:00", durationMinutes: 120 }, null)).toEqual([]);
  });
  it("finds a day's first wet hour, whatever is planned", () => {
    expect(firstWet(480, 1440, hours)).toEqual({ from: 900, fall: "snow" });
    expect(firstWet(960, 1440, hours)).toBeNull();
    expect(firstWet(480, 1440, null)).toBeNull();
  });
});

describe("warnings", () => {
  it("Ulsanbawi (Plan B, Tue 5 Jan) is fine at 09:30 and outside hours after 12:00", () => {
    const ulsan = seoul.items.find((i) => i.name === "Ulsanbawi")!;
    expect(ulsan.openingHoursText).toMatch(/Entry until 12:00/);
    const at = (t: string) => warningsFor({ items: [{ ...ulsan, startTime: t }], date: "2027-01-05", travel: new Map(), ...none }).byItem.get(ulsan.id) ?? [];
    expect(at("09:30")).toEqual([]);
    expect(at("12:00")).toEqual([]); // 4 h hike may run past noon: only the entry counts
    expect(at("12:30").map((w) => w.kind)).toEqual(["hours"]);
  });

  it("times flow from the previous stop plus travel; a fixed start too early overlaps", () => {
    const a = it_("a", { startTime: "10:00", durationMinutes: 90 });
    const b = it_("b", {});
    const c = it_("c", { startTime: "11:50" });
    const travel = new Map([["a", { seconds: 1800, mode: "transit" as const }], ["b", { seconds: 600, mode: "walk" as const }]]);
    const s = schedule([a, b, c], new Map([["a", 1800], ["b", 600]]));
    expect(s.get("b")).toEqual({ start: 720, end: 780, estimated: true });
    const w = warningsFor({ items: [a, b, c], date: null, travel, ...none });
    expect(w.byItem.get("c")).toEqual([{ kind: "overlap", with: "b", minutes: 790 - 710 }]);
    // a few minutes late by estimated travel is not a warning
    const d = it_("d", { startTime: "13:00", durationMinutes: 30 });
    const e = it_("e", { startTime: "13:40" });
    const tight = new Map([["d", { seconds: 20 * 60, mode: "walk" as const }]]);
    expect(warningsFor({ items: [d, e], date: null, travel: tight, ...none }).byItem.get("e")).toBeUndefined();
    // a straight-line guess of travel never makes a set time "overlap"; only real visit overlaps count
    const guess = new Map([["d", { seconds: 3 * 3600, mode: "walk" as const, estimate: true }]]);
    expect(warningsFor({ items: [d, e], date: null, travel: guess, ...none }).byItem.get("e")).toBeUndefined();
  });

  it("closed weekday, after dark outdoors, rush hour, last trains, long travel days", () => {
    const shut = it_("shut", { startTime: "10:00", closedWeekdays: [1] }); // 4 Jan 2027 is a Monday
    const hike = it_("hike", { startTime: "16:30", durationMinutes: 120, kind: "outdoor" });
    const bar = it_("bar", { startTime: "18:40", durationMinutes: 300 });
    const travel = new Map([["hike", { seconds: 600, mode: "drive" as const }], ["bar", { seconds: 4 * 3600, mode: "transit" as const }]]);
    const w = warningsFor({ items: [shut, hike, bar], date: "2027-01-04", travel, sunset: 1050, rush: [[1050, 1170]], lastTransit: 1410 });
    expect(w.byItem.get("shut")).toEqual([{ kind: "closed" }]);
    expect(w.byItem.get("hike")?.map((x) => x.kind)).toEqual(["afterDark", "rush"]);
    expect(w.byItem.get("bar")?.map((x) => x.kind)).toEqual(["lastTransit"]);
    expect(w.day).toEqual([{ kind: "travel", seconds: 4 * 3600 + 600 }]);
  });

  it("opening hours past midnight accept an after-midnight start", () => {
    const late = it_("late", { startTime: "00:30", durationMinutes: 30, openingHoursText: "16:00–01:00" });
    expect(warningsFor({ items: [late], date: null, travel: new Map(), ...none }).byItem.get("late")).toBeUndefined();
    const early = it_("early", { startTime: "07:00", openingHoursText: "08:00–22:00" });
    expect(warningsFor({ items: [early], date: null, travel: new Map(), ...none }).byItem.get("early")?.[0].kind).toBe("hours");
  });
});
