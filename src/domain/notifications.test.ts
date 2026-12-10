import { describe, expect, it } from "vitest";
import { buildSeeds } from "@/seed";
import { DEFAULT_PREFS, dateIn, readPrefs, startsTomorrow, tripSoonPayload } from "./notifications";

describe("notification prefs", () => {
  it("fills gaps with the defaults and ignores junk", () => {
    expect(readPrefs(null)).toEqual(DEFAULT_PREFS);
    const p = readPrefs({ comment: { email: true }, mention: { inApp: "no" }, bogus: { inApp: false } });
    expect(p.comment).toEqual({ inApp: true, email: true, push: false });
    expect(p.mention).toEqual(DEFAULT_PREFS.mention);
    expect(Object.keys(p)).not.toContain("bogus");
  });
});

describe("Trip starts tomorrow", () => {
  const seoul = buildSeeds()[0]; // starts Sat 26 Dec 2026, Asia/Seoul
  it("is due from midnight the day before, Seoul time", () => {
    expect(dateIn(Date.UTC(2026, 11, 24, 15, 30), "Asia/Seoul")).toBe("2026-12-25");
    expect(startsTomorrow(seoul, Date.UTC(2026, 11, 24, 14, 30))).toBe(false); // 24 Dec 23:30 KST
    expect(startsTomorrow(seoul, Date.UTC(2026, 11, 24, 15, 30))).toBe(true); // 25 Dec 00:30 KST
    expect(startsTomorrow(seoul, Date.UTC(2026, 11, 25, 14, 59))).toBe(true); // 25 Dec 23:59 KST
    expect(startsTomorrow(seoul, Date.UTC(2026, 11, 25, 15, 0))).toBe(false); // 26 Dec: it has started
  });
  it("says what day 1 holds", () => {
    const p = tripSoonPayload(seoul);
    // same as public.trip_soon_payload() on the seeded database
    expect(p).toEqual({
      trip: "Winter School @ Hanyang University", date: "2026-12-26", stops: 3,
      first: "Incheon Airport Terminal 1", firstAt: "17:25", bookings: 1, booking: "JULI302, Jayang-dong",
    });
  });
});
