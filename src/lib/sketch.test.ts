import { describe, expect, it } from "vitest";
import { haversineKm } from "./geo";
import { fitPoints, fmtKm, pinGroups, scaleBar } from "./sketch";

const box = { w: 500, h: 160, pad: 16 };
// Day 3 in Seoul: Cafe Onion Seongsu → Seoul Forest → Hanyang University → Lotte World Mall
const day3 = [
  { lat: 37.5447, lng: 127.0583 },
  { lat: 37.5443, lng: 127.0374 },
  { lat: 37.5575, lng: 127.0452 },
  { lat: 37.5126, lng: 127.1025 },
];

describe("day sketch geometry", () => {
  it("fits every stop inside the padded box, north up, east right", () => {
    const at = fitPoints(day3, box);
    for (const q of day3.map(at)) {
      expect(q.x).toBeGreaterThanOrEqual(box.pad - 1e-9);
      expect(q.x).toBeLessThanOrEqual(box.w - box.pad + 1e-9);
      expect(q.y).toBeGreaterThanOrEqual(box.pad - 1e-9);
      expect(q.y).toBeLessThanOrEqual(box.h - box.pad + 1e-9);
    }
    const [cafe, forest, hanyang, mall] = day3.map(at);
    expect(forest.x).toBeLessThan(cafe.x); // west
    expect(hanyang.y).toBeLessThan(cafe.y); // north is up
    expect(mall.x).toBeGreaterThan(cafe.x);
  });

  it("keeps the same scale both ways (no stretching)", () => {
    const at = fitPoints(day3, box);
    const px = (a: (typeof day3)[0], b: (typeof day3)[0]) => Math.hypot(at(a).x - at(b).x, at(a).y - at(b).y);
    const ratio = (a: number, b: number) => px(day3[a], day3[b]) / haversineKm(day3[a], day3[b]);
    expect(ratio(0, 1) / ratio(1, 2)).toBeCloseTo(1, 1);
    expect(ratio(0, 3) / ratio(0, 2)).toBeCloseTo(1, 1);
  });

  it("one stop sits in the middle; the scale bar is a round distance that fits", () => {
    expect(fitPoints([day3[0]], box)(day3[0])).toEqual({ x: 250, y: 80 });
    expect(scaleBar([day3[0]], box, 100)).toBeNull();
    const bar = scaleBar(day3, box, 120)!;
    expect([0.5, 1, 2, 2.5]).toContain(bar.km);
    expect(bar.px).toBeLessThanOrEqual(120);
    expect(bar.px).toBeGreaterThan(30);
    expect(fmtKm(0.5)).toBe("500 m");
    expect(fmtKm(2)).toBe("2 km");
  });

  it("pins that would overlap share one marker", () => {
    const pins = pinGroups([{ x: 10, y: 10, label: "1" }, { x: 200, y: 50, label: "2" }, { x: 206, y: 54, label: "3" }, { x: 12, y: 10, label: "4" }], 15);
    expect(pins).toEqual([{ x: 10, y: 10, labels: ["1", "4"] }, { x: 200, y: 50, labels: ["2", "3"] }]);
  });
});
