import { describe, expect, it } from "vitest";
import { bySortKey } from "@/lib/order";
import { mockRouting } from "@/providers/routing/mock";
import { buildSeeds, JAPAN_TRIP_ID, SEOUL_TRIP_ID } from ".";
import { seedUuid } from "./ids";

const [seoul, japan] = buildSeeds();
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe("seed ids", () => {
  it("are stable, unique and UUID-shaped", () => {
    expect(seedUuid("x")).toBe(seedUuid("x"));
    expect(seedUuid("x")).not.toBe(seedUuid("y"));
    const all = [seoul, japan].flatMap((b) => [b.trip.id, ...b.days.map((d) => d.id), ...b.plans.map((p) => p.id), ...b.items.map((i) => i.id)]);
    expect(new Set(all).size).toBe(all.length);
    for (const id of all) expect(id).toMatch(UUID);
  });
});

describe("Seoul seed (itinerary Doc, via the A2B prototype)", () => {
  it("covers 26 Dec 2026 – 11 Jan 2027 with one traveller", () => {
    expect(seoul.trip.id).toBe(SEOUL_TRIP_ID);
    expect(seoul.days).toHaveLength(17);
    expect(seoul.days[0].date).toBe("2026-12-26");
    expect(seoul.days[16].date).toBe("2027-01-11");
    expect(seoul.members.map((m) => m.displayName)).toEqual(["You"]);
    expect(seoul.trip).toMatchObject({ currency: "KRW", homeCurrency: "SGD", budgetAmount: 1500000 });
  });
  it("has Plan B on Tue 5 Jan: skip class for Seoraksan", () => {
    const day = seoul.days.find((d) => d.date === "2027-01-05")!;
    const plans = seoul.plans.filter((p) => p.dayId === day.id);
    expect(plans.map((p) => p.label)).toEqual(["A", "B"]);
    const b = plans.find((p) => p.label === "B")!;
    expect(b.title).toBe("Skip class: Seoraksan");
    expect(seoul.items.filter((i) => i.dayPlanId === b.id).map((i) => i.name)).toContain("Ulsanbawi");
  });
  it("puts the Achasan ridge on Fri 1 Jan, Baegundae on Sat 9 Jan and two 6 h ski days", () => {
    const names = (date: string) => {
      const d = seoul.days.find((x) => x.date === date)!;
      const plan = seoul.plans.find((p) => p.dayId === d.id && p.isPrimary)!;
      return seoul.items.filter((i) => i.dayPlanId === plan.id).map((i) => i.name);
    };
    expect(names("2027-01-01")).toEqual(expect.arrayContaining(["Achasan ridge to Yongmasan", "Gyeongbokgung Palace", "Tosokchon"]));
    expect(names("2027-01-09")).toContain("Baegundae Peak, 836 m");
    expect(names("2027-01-09")).not.toContain("Gyeongbokgung Palace");
    expect(names("2027-01-02")).toContain("Konjiam Resort, 6 h");
    expect(names("2027-01-03")).toContain("Konjiam Resort, 6 h");
  });
  it("has stored routes for both transit legs of Sat 9 Jan, the walk down Baegundae included", async () => {
    const day = seoul.days.find((d) => d.date === "2027-01-09")!;
    const plan = seoul.plans.find((p) => p.dayId === day.id && p.isPrimary)!;
    const stops = bySortKey(seoul.items.filter((i) => i.dayPlanId === plan.id));
    const legs = stops.slice(0, -1).flatMap((a, k) => (a.travelModeToNext === "transit" ? [[a, stops[k + 1]]] : []));
    const at = (i: (typeof stops)[number]) => ({ lat: i.lat!, lng: i.lng! });
    const routes = await Promise.all(legs.map(([a, b]) => mockRouting.route({ from: at(a), to: at(b), mode: "transit" })));
    expect(routes.map((r) => [r?.quality, r!.seconds / 60])).toEqual([["known", 52], ["known", 161]]);
    expect(routes[1]?.steps[0]).toMatchObject({ kind: "hike", minutes: 90 });
  });
  it("adds up ski costs to about ₩190,000", () => {
    const lifts = seoul.items.filter((i) => i.name.startsWith("Konjiam")).reduce((s, i) => s + (i.cost ?? 0), 0);
    const extra = seoul.expenses.filter((e) => /helmet|Konjiam/i.test(e.description)).reduce((s, e) => s + e.amount, 0);
    expect(lifts + extra).toBeGreaterThanOrEqual(189_000);
    expect(lifts + extra).toBeLessThanOrEqual(190_000);
  });
  it("has the flights, JULI302 and the To buy/book list", () => {
    expect(seoul.reservations.map((r) => r.flightNo).filter(Boolean)).toEqual(["MU8603", "MU580"]);
    expect(seoul.reservations.find((r) => r.type === "lodging")?.title).toMatch(/JULI302/);
    expect(seoul.checklists[0].items).toContainEqual(expect.objectContaining({ text: "Flight ticket (MU-580)", amount: 495, currency: "USD" }));
    expect(seoul.checklists[0].items).toContainEqual(expect.objectContaining({ text: "Crampons (aijen)", amount: 20000, currency: "KRW" }));
  });
  it("orders every container by strictly increasing sort keys", () => {
    for (const p of seoul.plans) {
      const its = seoul.items.filter((i) => i.dayPlanId === p.id);
      expect(bySortKey(its).map((i) => i.sortKey)).toEqual(its.map((i) => i.sortKey));
      expect(new Set(its.map((i) => i.sortKey)).size).toBe(its.length);
    }
  });
});

describe("Japan seed", () => {
  it("has 3 people, 3 hotels, a cross-zone flight and every split type", () => {
    expect(japan.trip.id).toBe(JAPAN_TRIP_ID);
    expect(japan.members).toHaveLength(3);
    expect(japan.reservations.filter((r) => r.type === "lodging")).toHaveLength(3);
    const f = japan.reservations.find((r) => r.flightNo === "SQ638")!;
    expect([f.startTz, f.endTz]).toEqual(["Asia/Singapore", "Asia/Tokyo"]);
    expect(new Set(japan.expenses.map((e) => e.splitType))).toEqual(new Set(["equal", "exact", "shares", "percent"]));
    const places = japan.items.filter((i) => i.type === "place");
    expect(places.length).toBeGreaterThanOrEqual(20);
    expect(places.every((i) => japan.plans.some((p) => p.id === i.dayPlanId))).toBe(true); // D60: every item on a day
  });
});
