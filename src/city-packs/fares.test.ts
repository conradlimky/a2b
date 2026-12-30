import { describe, expect, it } from "vitest";
import { cityFares, cycleFare, taxiBand, taxiFare, transitFare } from "./fares";
import { seoul, seoulBikeFare, seoulData, seoulTaxiFare, seoulTransitFare } from "./seoul.fixture";
import type { TaxiFares } from "./types";

// Seoul's fares as they were written before they became tables (D125): the tables must give the same
const oldTransit = (km: number) => (km <= 10 ? 1550 : km <= 50 ? 1550 + Math.ceil((km - 10) / 5) * 100 : 2350 + Math.ceil((km - 50) / 8) * 100);
function oldBand(depart: number | null) {
  const h = depart == null ? 720 : ((depart % 1440) + 1440) % 1440;
  if (h >= 1380 || h < 120) return { band: "late", base: 6700, step: 140 };
  if (h >= 1320 || (h >= 120 && h < 240)) return { band: "night", base: 5800, step: 120 };
  return { band: "day", base: 4800, step: 100 };
}
const oldTaxi = (km: number, depart: number | null) => {
  const b = oldBand(depart);
  return Math.round((b.base + Math.ceil(Math.max(0, km * 1000 - 1600) / 131) * b.step) / 100) * 100;
};
const oldBike = (minutes: number) => Math.max(1, Math.ceil(minutes / 60)) * 1000;

describe("Seoul's fare tables give what the old functions gave", () => {
  const kms = [0, 0.4, 1.6, 1.601, 1.731, 2.7677, 5, 9.99, 10, 10.01, 12, 15, 15.01, 37.3, 50, 50.01, 58, 60, 71.5, 120];
  it("subway", () => {
    for (const km of kms) expect([km, seoulTransitFare(km)]).toEqual([km, oldTransit(km)]);
    expect([8, 12, 60].map(seoulTransitFare)).toEqual([1550, 1650, 2550]);
  });
  it("taxi, in every meter band and with no time", () => {
    for (const depart of [null, 0, 119, 120, 239, 240, 720, 1319, 1320, 1379, 1380, 1439, 1500, -30]) {
      for (const km of kms) expect([depart, km, seoulTaxiFare(km, depart)]).toEqual([depart, km, oldTaxi(km, depart)]);
      const b = taxiBand(seoulData.fares.taxi!, depart);
      expect({ band: b.label, base: b.flag, step: b.step }).toEqual(oldBand(depart));
    }
    expect(seoulTaxiFare(1, 720)).toBe(4800);
  });
  it("public bike", () => {
    for (const m of [0, 1, 30, 59.5, 60, 60.5, 61, 120, 121, 300]) expect([m, seoulBikeFare(m)]).toEqual([m, oldBike(m)]);
  });
  it("keeps the tables beside the functions", () => {
    expect(seoul.fares.tables.transit?.table).toMatchObject({ kind: "steps", base: 1550, baseKm: 10 });
    expect(seoul.fares.tables.cycle?.name).toBe("Ttareungyi");
  });
});

describe("one calculator for every kind of table", () => {
  it("flat: one fare whatever the distance", () => {
    expect([0, 3, 80].map((km) => transitFare({ kind: "flat", fare: 2.9 }, km))).toEqual([2.9, 2.9, 2.9]);
  });
  it("bands: the first band the distance fits; the last also covers anything longer", () => {
    const table = { kind: "bands" as const, bands: [[6, 178], [11, 209], [19, 252], [27, 293], [40, 324]] as [number, number][] };
    expect([0, 6, 6.1, 11, 30, 40, 95].map((km) => transitFare(table, km))).toEqual([178, 178, 209, 209, 324, 324, 324]);
  });
  it("steps: a base, then an amount for each stretch started", () => {
    const table = { kind: "steps" as const, base: 20, baseKm: 5, steps: [{ toKm: 15, everyKm: 5, add: 5 }, { toKm: null, everyKm: 10, add: 3 }] };
    expect([2, 5, 5.5, 10, 15, 15.1, 25, 26].map((km) => transitFare(table, km))).toEqual([20, 20, 25, 25, 30, 33, 33, 36]);
  });
  const taxi: TaxiFares = {
    operator: "Tokyo", round: 100, note: "", source: null,
    bands: [{ label: "day", from: 300, to: 1320, flag: 500, flagM: 1096, stepM: 255, step: 100 }, { label: "night", from: 1320, to: 300, pct: 20 }],
  };
  it("taxi: the flag fall, a step per stretch started, and a band that is the first plus a percentage", () => {
    expect(taxiFare(taxi, 1, 600)).toBe(500);
    expect(taxiFare(taxi, 1.097, 600)).toBe(600);
    expect(taxiFare(taxi, 3, 600)).toBe(500 + Math.ceil((3000 - 1096) / 255) * 100);
    // 23:00 and 02:00 are both in the band that wraps past midnight
    expect([1380, 120].map((at) => taxiBand(taxi, at).label)).toEqual(["night", "night"]);
    expect(taxiFare(taxi, 1, 1380)).toBe(600);
    expect(taxiFare(taxi, 3, 120)).toBe(Math.round(((500 + 8 * 100) * 1.2) / 100) * 100);
    expect(taxiBand(taxi, null).label).toBe("day");
  });
  it("public bike: a first stretch, then a fee for each further one started", () => {
    const bike = { name: "Bike", firstMinutes: 30, firstFee: 165, everyMinutes: 30, fee: 165, note: "", source: null };
    expect([0, 30, 31, 60, 61].map((m) => cycleFare(bike, m))).toEqual([165, 165, 330, 330, 495]);
  });
  it("a mode nobody confirmed has no fare, whatever the others have", () => {
    const f = cityFares({ transit: null, taxi, cycle: null });
    expect([f.transit, f.cycle]).toEqual([null, null]);
    expect(f.taxi?.(1, 600)).toBe(500);
  });
});
