import { describe, expect, it } from "vitest";
import { AIRPORTS, airport } from "./airports";
import { CITIES, CURRENCIES, countryOf, searchCities } from "./cities";
import { PALETTE, contrastRatio, dayColour, luminance, ramp, textOn } from "./colour";
import { currencyOf } from "./currency-of";
import { fmtMoney } from "./format";
import { haversineKm, routeKey } from "./geo";
import { bySortKey, deduplicateKey, initialKeys, keyBetween, keyForIndex } from "./order";
import { SKY, skyColour } from "./sky";
import { altitudeAt, goldenEvening, sunTimes } from "./sun";
import { decimals } from "@/domain/budget";
import { mockFx } from "@/providers/fx";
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
  it("prints no decimals for money that has none, converted or not", () => {
    expect(fmtMoney(12345.678, "VND")).toBe("₫12,346");
    expect(fmtMoney(1234.56, "KRW")).toBe("₩1,235");
    expect(fmtMoney(1234.56, "JPY")).toBe("¥1,235");
    expect(fmtMoney(12.345, "HKD")).toMatch(/12\.35$/);
    for (const c of CURRENCIES) expect(fmtMoney(1234.567, c).match(/\.(\d+)$/)?.[1].length ?? 0).toBe(decimals(c));
  });
  it("has a mock rate for every currency offered", async () => {
    for (const c of CURRENCIES) expect((await mockFx.rate(c, "SGD", "2026-12-30")).rate).toBeGreaterThan(0);
    expect((await mockFx.rate("SGD", "KHR", "2026-12-30")).source).toMatch(/^mock/);
  });
});

const PACKS = "seoul tokyo osaka kyoto sapporo fukuoka naha busan jeju taipei kaohsiung hongkong macau shanghai beijing shenzhen guangzhou chengdu chongqing hangzhou bangkok chiangmai phuket kualalumpur penang johorbahru malacca kotakinabalu bali jakarta yogyakarta hcmc hanoi danang manila cebu siemreap sydney melbourne perth goldcoast london paris rome barcelona amsterdam dubai newyork losangeles sanfrancisco".split(" ");
const validZone = (zone: string) => {
  try {
    return new Intl.DateTimeFormat("en", { timeZone: zone }).resolvedOptions().timeZone.length > 0;
  } catch {
    return false;
  }
};
const offset = (zone: string) => new Intl.DateTimeFormat("en", { timeZone: zone, timeZoneName: "longOffset" }).formatToParts(new Date("2027-01-15T00:00:00Z")).find((p) => p.type === "timeZoneName")!.value;

describe("cities", () => {
  it("lists each of the fifty pack cities once, under its pack id", () => {
    expect(PACKS).toHaveLength(50);
    expect(CITIES.filter((c) => c.cityPack).map((c) => c.cityPack).sort()).toEqual([...PACKS].sort());
    for (const c of CITIES) if (c.cityPack) expect(c.cityPack).toBe(c.id);
    expect(new Set(CITIES.map((c) => c.id)).size).toBe(CITIES.length);
  });
  it("gives every city a real time zone and the money of its country", () => {
    for (const c of CITIES) {
      expect(validZone(c.timezone), c.id).toBe(true);
      expect(currencyOf(c.countryCode), c.id).toBe(c.currency);
      expect(CURRENCIES, c.id).toContain(c.currency);
      expect(Math.abs(c.lat) <= 90 && Math.abs(c.lng) <= 180, c.id).toBe(true);
    }
  });
  it("names Hong Kong, Macau and Okinawa as people look for them", () => {
    expect(CITIES.find((c) => c.id === "hongkong")).toMatchObject({ country: "Hong Kong", countryCode: "HK" });
    expect(CITIES.find((c) => c.id === "macau")).toMatchObject({ country: "Macau", countryCode: "MO", currency: "MOP" });
    expect(CITIES.find((c) => c.id === "siemreap")).toMatchObject({ countryCode: "KH", currency: "KHR" });
    expect(searchCities("okinawa")[0].id).toBe("naha");
    expect(searchCities("naha")[0].id).toBe("naha");
  });
  it("tells the country from a time zone only one country here uses", () => {
    expect(countryOf("Asia/Seoul")).toBe("KR");
    expect(countryOf("Asia/Ho_Chi_Minh")).toBe("VN");
    expect(countryOf("Asia/Macau")).toBe("MO");
    expect(countryOf("Asia/Phnom_Penh")).toBe("KH");
    expect(countryOf("Asia/Kuching")).toBe("MY");
    expect(countryOf("Antarctica/Troll")).toBeNull();
    // one zone, one country: nothing added for the packs shares a zone across a border
    const byZone = new Map<string, Set<string>>();
    for (const c of CITIES) byZone.set(c.timezone, (byZone.get(c.timezone) ?? new Set()).add(c.countryCode));
    expect([...byZone].filter(([, cc]) => cc.size > 1)).toEqual([]);
  });
});

describe("airports", () => {
  it("knows an airport for every pack city, in that city's time", () => {
    const main: Record<string, string> = {
      seoul: "ICN", tokyo: "NRT", osaka: "KIX", kyoto: "KIX", sapporo: "CTS", fukuoka: "FUK", naha: "OKA", busan: "PUS", jeju: "CJU", taipei: "TPE",
      kaohsiung: "KHH", hongkong: "HKG", macau: "MFM", shanghai: "PVG", beijing: "PEK", shenzhen: "SZX", guangzhou: "CAN", chengdu: "TFU",
      chongqing: "CKG", hangzhou: "HGH", bangkok: "BKK", chiangmai: "CNX", phuket: "HKT", kualalumpur: "KUL", penang: "PEN", johorbahru: "JHB",
      malacca: "MKZ", kotakinabalu: "BKI", bali: "DPS", jakarta: "CGK", yogyakarta: "YIA", hcmc: "SGN", hanoi: "HAN", danang: "DAD", manila: "MNL",
      cebu: "CEB", siemreap: "SAI", sydney: "SYD", melbourne: "MEL", perth: "PER", goldcoast: "OOL", london: "LHR", paris: "CDG", rome: "FCO",
      barcelona: "BCN", amsterdam: "AMS", dubai: "DXB", newyork: "JFK", losangeles: "LAX", sanfrancisco: "SFO",
    };
    expect(Object.keys(main).sort()).toEqual([...PACKS].sort());
    for (const [id, code] of Object.entries(main)) {
      const city = CITIES.find((c) => c.id === id)!;
      expect(airport(code), code).not.toBeNull();
      expect(offset(airport(code)!.zone), code).toBe(offset(city.timezone));
    }
  });
  it("gives every airport a real time zone and reads codes in any case", () => {
    for (const [code, a] of Object.entries(AIRPORTS)) {
      expect(code).toMatch(/^[A-Z]{3}$/);
      expect(validZone(a.zone), code).toBe(true);
    }
    expect(airport("dmk")?.city).toBe("Bangkok");
    expect(airport("XXX")).toBeNull();
    expect(airport(null)).toBeNull();
  });
});
