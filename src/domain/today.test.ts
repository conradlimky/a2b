import { describe, expect, it } from "vitest";
import { buildSeeds } from "@/seed";
import { deriveTrip } from "@/features/planner/derive";
import type { Item } from "./types";
import { dateInTz, dayStatus, daysLeft, lateAnchor, leaveBy, liveIndex, pushLater, tripPhase } from "./today";

const view = deriveTrip(buildSeeds()[0]);
const days = view.days.map((d) => ({ date: d.date, tz: d.tz }));
const kst = (date: string, time: string) => Date.parse(`${date}T${time}:00+09:00`);
const day3 = view.days[2].plans[0].items;
const base = day3[0];
const stop = (id: string, over: Partial<Item>): Item => ({ ...base, id, name: id, visited: false, locked: false, reservationId: null, durationMinutes: 60, ...over });

describe("where the trip is", () => {
  it("dates an instant in the trip's zone, not UTC", () => {
    // 23:30 UTC on 27 Dec is 08:30 on 28 Dec in Seoul
    expect(dateInTz(Date.parse("2026-12-27T23:30:00Z"), "Asia/Seoul")).toBe("2026-12-28");
  });
  it("counts down before, finds the day during and counts after", () => {
    expect(tripPhase(days, kst("2026-12-10", "12:00"))).toEqual({ phase: "before", daysToGo: 16 });
    expect(tripPhase(days, kst("2026-12-28", "10:00"))).toEqual({ phase: "during", index: 2 });
    expect(tripPhase(days, kst("2027-01-13", "09:00"))).toEqual({ phase: "after", daysSince: 2 });
    expect(tripPhase([{ date: null, tz: "Asia/Seoul" }], 0)).toEqual({ phase: "undated" });
  });
});

describe("the day that is today", () => {
  it("just after midnight in Seoul it is already the new day, whatever UTC says", () => {
    expect(liveIndex(days, kst("2026-12-28", "00:30"))).toBe(2);
    expect(liveIndex(days, kst("2026-12-10", "12:00"))).toBeNull();
  });

  it("counts the days left, today included", () => {
    expect(daysLeft(days, kst("2026-12-10", "12:00"))).toBe(days.length);
    expect(daysLeft(days, kst("2026-12-28", "23:30"))).toBe(days.length - 2);
    expect(daysLeft(days, kst("2027-02-01", "12:00"))).toBe(0);
    expect(daysLeft([{ date: null, tz: "Asia/Seoul" }], 0)).toBe(1);
  });
});

describe("now and next", () => {
  it("Day 3 at 10:00: Cafe Onion done, Seoul Forest now, class next", () => {
    const s = dayStatus(day3, 600);
    expect(s.map((x) => x.status)).toEqual(["done", "now", "next", "later", "later", "later"]);
    expect(s[2].item.name).toMatch(/^Class/);
  });
  it("visited stops are done; untimed stops stay untimed; another day has no now", () => {
    const s = dayStatus([stop("a", { startTime: "09:00", visited: true }), stop("b", { startTime: null }), stop("c", { startTime: "11:00" })], null);
    expect(s.map((x) => x.status)).toEqual(["done", "untimed", "later"]);
  });
  it("leave by subtracts the leg, rounded up to the minute", () => {
    expect(leaveBy(780, 25 * 60 + 10)).toBe(754);
  });
});

describe("running late", () => {
  it("anchors on the stop still going and stops at the locked class", () => {
    const anchor = lateAnchor(day3, 600)!;
    expect(anchor.name).toBe("Seoul Forest");
    const r = pushLater(day3, anchor.id, 30);
    expect(r.ok && r.updates).toEqual([{ id: anchor.id, patch: { startTime: "10:15" } }]);
    expect(r.ok && r.stoppedAt?.name).toMatch(/^Class/);
  });
  it("after class it moves every later stop, leaving visited and untimed ones alone", () => {
    const items = [stop("a", { startTime: "18:15" }), stop("b", { startTime: "19:30", visited: true }), stop("c", { startTime: null }), stop("d", { startTime: "20:00" })];
    const r = pushLater(items, "a", 45);
    expect(r.ok && r.updates.map((u) => [u.id, u.patch.startTime])).toEqual([["a", "19:00"], ["d", "20:45"]]);
    expect(r.ok && r.stoppedAt).toBeNull();
  });
  it("stops at a booking entry too, and can move earlier", () => {
    const items = [stop("a", { startTime: "10:00" }), stop("b", { startTime: "12:00", reservationId: "r1" }), stop("c", { startTime: "14:00" })];
    const r = pushLater(items, "a", -15);
    expect(r.ok && r.updates).toEqual([{ id: "a", patch: { startTime: "09:45" } }]);
  });
  it("refuses to run past midnight or move nothing", () => {
    expect(pushLater([stop("a", { startTime: "23:00" })], "a", 30)).toEqual({ ok: false, reason: "pastMidnight" });
    // a reminder moves along, but one that would leave the day stays instead of blocking the rest
    const notes = [stop("a", { startTime: "18:00" }), stop("n", { type: "note", startTime: "20:30", durationMinutes: 0 }), stop("m", { type: "note", startTime: "23:45", durationMinutes: 0 })];
    const n = pushLater(notes, "a", 30);
    expect(n.ok && n.updates.map((u) => [u.id, u.patch.startTime])).toEqual([["a", "18:30"], ["n", "21:00"]]);
    expect(pushLater([stop("a", { startTime: "10:00", locked: true })], "a", 30)).toEqual({ ok: false, reason: "nothing" });
    expect(lateAnchor([stop("a", { startTime: "08:00" })], 600)).toBeNull();
  });
});
