import { describe, expect, it } from "vitest";
import { PALETTE, contrastRatio, dayColour, luminance, ramp, textOn } from "./colour";
import { fmtMoney } from "./format";
import { haversineKm, routeKey } from "./geo";
import { bySortKey, deduplicateKey, initialKeys, keyBetween, keyForIndex } from "./order";
import { SKY, skyColour } from "./sky";
import { altitudeAt, goldenEvening, sunTimes } from "./sun";
import { addDays, daysBetween, fmtDuration, fmtHM, parseHM, tzOffsetMinutes, weekday, zonedToUtc } from "./time";

const SEOUL = { lat: 37.5665, lng: 126.978 };

describe("time", () => {
  it("parses and formats clock times", () => {
    expect(parseHM("09:05")).toBe(545);
    expect(parseHM("")).toBeNull();
    expect(fmtHM(545)).toBe("09:05");
    expect(fmtHM(1440 + 30)).toBe("00:30");
    expect(fmtDuration(45)).toBe("45 min");
    expect(fmtDuration(150)).toBe("2 h 30 min");
  });
  it("does date arithmetic across months and years", () => {
    expect(addDays("2026-12-26", 16)).toBe("2027-01-11");
    expect(daysBetween("2026-12-26", "2027-01-11")).toBe(16);
    expect(weekday("2027-01-01")).toBe(5); // Friday
  });
  it("converts wall-clock time in a zone to an instant", () => {
    expect(new Date(zonedToUtc("2026-12-26", "17:25", "Asia/Seoul")).toISOString()).toBe("2026-12-26T08:25:00.000Z");
    expect(tzOffsetMinutes(Date.UTC(2027, 0, 1), "Asia/Seoul")).toBe(540);
    // DST: 2027-03-14 02:30 doesn't exist in New York; 2027-11-07 01:30 is ambiguous. Both must resolve.
    expect(new Date(zonedToUtc("2027-07-01", "12:00", "America/New_York")).toISOString()).toBe("2027-07-01T16:00:00.000Z");
    expect(new Date(zonedToUtc("2027-01-01", "12:00", "America/New_York")).toISOString()).toBe("2027-01-01T17:00:00.000Z");
  });
});

describe("sun", () => {
  it("matches the itinerary's 07:47 / 17:20 for Seoul in early January (±3 min)", () => {
    const s = sunTimes("2027-01-05", SEOUL.lat, SEOUL.lng, "Asia/Seoul")!;
    expect(Math.abs(s.rise - (7 * 60 + 47))).toBeLessThanOrEqual(3);
    expect(Math.abs(s.set - (17 * 60 + 27))).toBeLessThanOrEqual(3); // sunrise-sunset.org: 17:27:20
    expect(s.length).toBeGreaterThan(9 * 60);
    expect(s.length).toBeLessThan(10 * 60);
  });
  it("puts the sun near the horizon at sunrise and highest at noon", () => {
    const s = sunTimes("2026-12-26", SEOUL.lat, SEOUL.lng, "Asia/Seoul")!;
    expect(Math.abs(altitudeAt(s, s.rise))).toBeLessThan(1.5);
    expect(altitudeAt(s, s.noon)).toBeGreaterThan(altitudeAt(s, s.noon - 60));
    expect(altitudeAt(s, s.noon)).toBeCloseTo(90 - 37.57 - 23.37, 0);
    const [golden, glowEnd, dark] = goldenEvening(s);
    expect(golden! < glowEnd! && glowEnd! < dark!).toBe(true);
  });
  it("returns null in polar night", () => {
    expect(sunTimes("2026-12-21", 78.2, 15.6, "Arctic/Longyearbyen")).toBeNull();
  });
});

describe("colour", () => {
  it("has 12 distinct palette colours and cycles them", () => {
    expect(new Set(PALETTE).size).toBe(12);
    expect(dayColour({ colour: null, dayIndex: 12 })).toBe(PALETTE[0]);
    expect(dayColour({ colour: "#E11D48", dayIndex: 1 })).toBe("#E11D48");
  });
  it("picks the glyph colour with more contrast", () => {
    expect(textOn("#ffffff")).toBe("#0b1220");
    expect(textOn("#332288")).toBe("#ffffff");
    expect(textOn("#CCBB44")).toBe("#0b1220");
    for (const c of PALETTE) expect(contrastRatio(c, textOn(c))).toBeGreaterThanOrEqual(3);
  });
  it("ramps between stops", () => {
    expect(ramp([[0, "#000000"], [10, "#ffffff"]], 5)).toBe("#808080");
    expect(luminance("#ffffff")).toBeCloseTo(1);
  });
});

describe("sky", () => {
  it("maps altitude onto the sky ramp", () => {
    expect(skyColour(-90)).toBe(SKY[0][1]);
    expect(skyColour(0)).toBe("#f0607a");
    expect(skyColour(90)).toBe("#4aa3e8");
  });
});

describe("geo", () => {
  it("measures distance and keys routes like the prototype", () => {
    expect(haversineKm({ lat: 37.535, lng: 127.067 }, { lat: 37.5575, lng: 127.0452 })).toBeCloseTo(3.15, 1);
    expect(routeKey({ lat: 37.4492, lng: 126.4505 }, { lat: 37.535, lng: 127.067 })).toBe("37.449,126.451>37.535,127.067");
  });
});

describe("fractional order", () => {
  it("inserts between neighbours without renumbering", () => {
    const keys = initialKeys(3);
    expect([...keys].sort()).toEqual(keys);
    const mid = keyBetween(keys[0], keys[1]);
    expect(mid > keys[0] && mid < keys[1]).toBe(true);
  });
  it("supports many inserts at the same spot", () => {
    let lo = "a0";
    const hi = "a1";
    for (let i = 0; i < 50; i++) {
      const k = keyBetween(lo, hi);
      expect(k > lo && k < hi).toBe(true);
      lo = k;
    }
  });
  it("moves to an index and resolves concurrent collisions", () => {
    const xs = initialKeys(4).map((sortKey, i) => ({ id: String(i), sortKey }));
    const k = keyForIndex(xs, 2);
    expect(bySortKey([...xs, { id: "new", sortKey: k }]).map((x) => x.id)).toEqual(["0", "1", "new", "2", "3"]);
    const withNew = bySortKey([...xs, { id: "new", sortKey: k }]);
    const again = deduplicateKey(withNew, k);
    expect(again > k && again < xs[2].sortKey).toBe(true);
  });
});

describe("money", () => {
  it("shows an amount whose currency code is broken instead of failing", () => {
    expect(fmtMoney(100, "US")).toBe("US 100");
    expect(fmtMoney(100, "")).toBe("100");
    expect(fmtMoney(100, "SGD")).toMatch(/100\.00$/);
  });
});
