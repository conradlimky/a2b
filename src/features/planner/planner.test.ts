import { describe, expect, it } from "vitest";
import { mapContent, routesGeoJson } from "@/features/map/features";
import { PALETTE } from "@/lib/colour";
import { fmtDateRange, fmtDeg, fmtMoney } from "@/lib/format";
import { fareCurrency } from "@/city-packs";
import { fmtKm } from "@/lib/display";
import { stopLabels } from "@/lib/labels";
import { buildSeeds } from "@/seed";
import { snowfieldStyle } from "@/providers/map/styles";
import { deriveTrip } from "./derive";
import { usePlannerUi } from "./ui-store";

const [seoulBundle, japanBundle] = buildSeeds();
const seoul = deriveTrip(seoulBundle);

describe("stop labels", () => {
  it("numbers places 1… on Plan A and B1… on Plan B, skipping notes", () => {
    const day = seoul.days.find((d) => d.date === "2027-01-05")!;
    const [a, b] = day.plans;
    expect([...a.labels.values()].slice(0, 2)).toEqual(["1", "2"]);
    expect([...b.labels.values()][0]).toBe("B1");
    const note = seoulBundle.items.find(
      (i) => i.type === "note" && i.dayPlanId,
    )!;
    const plan = seoulBundle.plans.find((p) => p.id === note.dayPlanId)!;
    expect(stopLabels(plan, seoulBundle.items).has(note.id)).toBe(false);
  });
});

describe("trip view", () => {
  it("colours days from the palette, in order", () => {
    expect(seoul.days.slice(0, 12).map((d) => d.colour)).toEqual(PALETTE);
    expect(seoul.days[12].colour).toBe(PALETTE[0]);
  });
  it("computes sun, normals and holidays per day", () => {
    const d1 = seoul.days[0];
    expect(d1.sun?.rise).toBeGreaterThan(7 * 60 + 40);
    expect(d1.normal).toMatchObject({ source: "KMA" });
    expect(
      seoul.days.find((d) => d.date === "2027-01-01")?.holiday,
    ).toBeTruthy();
    expect(seoul.coldestNight).toBeLessThan(-4);
  });
  it("counts primary-plan stops only", () => {
    const primary = seoul.days.reduce(
      (s, d) => s + d.plans[0].items.filter((i) => i.type === "place").length,
      0,
    );
    expect(seoul.stopCount).toBe(primary);
  });
});

describe("map content", () => {
  it("draws a numbered pin per located stop and a route per plan", () => {
    const c = mapContent(seoul, {});
    expect(c.stops.every((s) => s.glyph && s.colour)).toBe(true);
    expect(c.stops.some((s) => s.glyph === "B1")).toBe(true);
    expect(c.routes.find((r) => r.dashed)).toBeTruthy();
    expect(c.bookings.find((b) => b.icon === "bed")).toBeTruthy();
    const gj = routesGeoJson(c.routes);
    const [lng, lat] = (gj.features[0].geometry as GeoJSON.LineString)
      .coordinates[0];
    expect(lat).toBeGreaterThan(30); // [lng, lat] order for GeoJSON
    expect(lng).toBeGreaterThan(100);
  });
  it("follows the streets between two stops where they are known", () => {
    const { plan, items } = seoul.days[1].plans[0];
    const [a, b] = items.filter((i) => i.type === "place" && i.lat != null);
    const corner: [number, number] = [37.55, 127.01];
    const path = mapContent(seoul, { streets: { [a.id]: [corner] } }).routes.find((r) => r.id === plan.id)!.path;
    expect(path.slice(0, 3)).toEqual([[a.lat, a.lng], corner, [b.lat, b.lng]]);
  });
  it("hides a plan's pins and route when it is hidden", () => {
    const planB = seoul.days.find((d) => d.date === "2027-01-05")!.plans[1]
      .plan;
    const c = mapContent(seoul, { hiddenPlans: { [planB.id]: true } });
    expect(c.stops.some((s) => s.glyph.startsWith("B"))).toBe(false);
    expect(c.routes.some((r) => r.id === planB.id)).toBe(false);
  });
  it("legend toggles hide a day's pins and route, and bookings", () => {
    const d2 = seoul.days[1].day.id;
    const c = mapContent(seoul, { hiddenDays: { [d2]: true }, hideBookings: true });
    expect(c.stops.some((s) => s.dayId === d2)).toBe(false);
    expect(c.routes.some((r) => r.dayId === d2)).toBe(false);
    expect(c.bookings).toEqual([]);
  });
  it("Focus leaves one day's pins, and only the bookings that touch it", () => {
    const { showOnly } = usePlannerUi.getState();
    const japan = deriveTrip(japanBundle);
    const all = japan.days.map((d) => d.day.id);
    const d2 = japan.days[1];
    showOnly(d2.day.id, all);
    const c = mapContent(japan, { hiddenDays: usePlannerUi.getState().hiddenDays });
    expect(new Set(c.stops.map((s) => s.dayId))).toEqual(new Set([d2.day.id]));
    // a booking without a date belongs to no day, so it stays
    const kept = japan.reservations.filter((r) => r.lat != null && (!r.startAt || (r.startAt.slice(0, 10) <= d2.date! && (r.endAt ?? r.startAt).slice(0, 10) >= d2.date!)));
    expect(c.bookings.map((b) => b.id)).toEqual(kept.map((r) => r.id));
    expect(kept.length).toBeLessThan(mapContent(japan).bookings.length);
    // opening something on another day takes the focus there
    usePlannerUi.getState().focusDay(all[3]);
    expect(all.filter((id) => !usePlannerUi.getState().hiddenDays[id])).toEqual([all[3]]);
    // days hidden by hand stay hidden
    showOnly(null, all);
    usePlannerUi.getState().toggleDay(all[0], true);
    usePlannerUi.getState().focusDay(all[0]);
    expect(usePlannerUi.getState().hiddenDays[all[0]]).toBe(true);
    showOnly(null, all);
    expect(mapContent(japan, { hiddenDays: usePlannerUi.getState().hiddenDays })).toEqual(mapContent(japan));
  });
  it("a day colour override reaches the pins and route at once (§4.9)", () => {
    const d2 = seoulBundle.days.find((d) => d.dayIndex === 1)!;
    const v = deriveTrip({ ...seoulBundle, days: seoulBundle.days.map((d) => (d.id === d2.id ? { ...d, colour: "#E11D48" } : d)) });
    const c = mapContent(v);
    expect(v.days[1].colour).toBe("#E11D48");
    expect(c.stops.filter((s) => s.dayId === d2.id).every((s) => s.colour === "#E11D48")).toBe(true);
    expect(c.routes.filter((r) => r.dayId === d2.id).every((r) => r.colour === "#E11D48")).toBe(true);
  });
  it("every Japan place is a numbered stop on a day (no list places, D60)", () => {
    const c = mapContent(deriveTrip(japanBundle), {});
    expect(c).not.toHaveProperty("saved");
    expect(c.stops.length).toBe(japanBundle.items.filter((i) => i.type === "place" && i.lat != null).length);
  });
  it("has a tile-free fallback style", () => {
    const s = snowfieldStyle("dark", { lat: 37.5, lng: 127 });
    expect(s.layers.map((l) => l.id)).toEqual(["field", "grid"]);
  });
});

describe("fares", () => {
  it("are in the city's own money, whatever the trip is kept in", () => {
    expect(fareCurrency([{ lat: null, lng: null }, { lat: 37.5796, lng: 126.977 }])).toBe("KRW");
    // Reykjavik: no city pack reaches it
    expect(fareCurrency([{ lat: 64.1466, lng: -21.9426 }])).toBeNull();
  });
});

describe("format", () => {
  it("formats money, distance, degrees and ranges", () => {
    expect(fmtMoney(17000, "KRW")).toBe("₩17,000");
    expect(fmtMoney(1240, "SGD")).toMatch(/^SGD\s1,240\.00$/); // Intl puts a no-break space here
    expect(fmtKm(590)).toBe("590 m");
    expect(fmtKm(3240)).toBe("3.2 km");
    expect(fmtDeg(-5.5)).toBe("−5°");
    expect(fmtDateRange("2026-12-26", "2027-01-11")).toBe(
      "26 Dec 2026 – 11 Jan 2027",
    );
  });
});
