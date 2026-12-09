import { describe, expect, it } from "vitest";
import { buildSeeds } from "@/seed";
import { bySortKey } from "@/lib/order";
import { actualRoute, fitWithin, plannedRoute, publicJournal, type Journal } from "./journal";

describe("journal", () => {
  it("fits photos within 1600 px without enlarging", () => {
    expect(fitWithin(4032, 3024)).toEqual({ width: 1600, height: 1200 });
    expect(fitWithin(3024, 4032)).toEqual({ width: 1200, height: 1600 });
    expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 });
  });

  it("the actual route is the visited stops of every plan, by time", () => {
    const b = buildSeeds()[0];
    const day = bySortKey(b.days).find((d) => d.date === "2027-01-05")!;
    const [a, bPlan] = [b.plans.find((p) => p.dayId === day.id && p.isPrimary)!, b.plans.find((p) => p.dayId === day.id && !p.isPrimary)!];
    const aItems = bySortKey(b.items.filter((i) => i.dayPlanId === a.id));
    const bItems = bySortKey(b.items.filter((i) => i.dayPlanId === bPlan.id));
    const visit = new Set([aItems[0].id, bItems[0].id, aItems[aItems.length - 1].id]);
    const lived = { ...b, items: b.items.map((i) => (visit.has(i.id) ? { ...i, visited: true } : i)) };
    const route = actualRoute(lived, day.id);
    expect(route).toHaveLength(3);
    expect(route.map((p) => p.name)).toContain(bItems[0].name);
    const times = route.map((p) => p.startTime ?? "99:99");
    expect([...times].sort()).toEqual(times);
    expect(plannedRoute(lived, day.id).length).toBe(aItems.filter((i) => i.lat != null).length);
  });

  it("the public journal shows only days with something, and nothing private", () => {
    const b = buildSeeds()[0];
    const d1 = bySortKey(b.days)[0];
    const j: Journal = {
      entries: [{ id: "e", tripId: b.trip.id, dayId: d1.id, body: "Landed in the snow.", updatedAt: "" }],
      photos: [{ id: "p", tripId: b.trip.id, dayId: d1.id, itemId: null, path: "x/journal/p.jpg", width: 1600, height: 1200, caption: "", createdAt: "2027-01-01" }],
      shareToken: "t",
    };
    const pj = publicJournal(b, j, (p) => `blob:${p.id}`);
    expect(pj.days).toHaveLength(1);
    expect(pj.days[0]).toMatchObject({ n: 1, date: "2026-12-26", body: "Landed in the snow.", photos: [{ id: "p", url: "blob:p" }] });
    expect(JSON.stringify(pj)).not.toMatch(/cost|confirmation|email|JULI302 booking/);
  });
});
