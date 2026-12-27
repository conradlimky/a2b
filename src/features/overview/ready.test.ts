import { describe, expect, it } from "vitest";
import { buildSeeds } from "@/seed";
import { deriveTrip } from "@/features/planner/derive";
import type { TripBundle } from "@/domain/types";
import { readiness } from "./ready";

const [seoul, japan] = buildSeeds();
const kinds = (b: TripBundle) => Object.fromEntries(readiness(deriveTrip(b)).map((f) => [f.kind, f]));

describe("ready check", () => {
  it("Seoul: places still to book and Ulsanbawi-style hour problems are listed with where to fix them", () => {
    const r = kinds(seoul);
    expect(r.toBook.what.map((c) => c.name)).toEqual(expect.arrayContaining(["Everland"]));
    expect(r.toBook.tab).toBe("log");
    expect(r.noDates).toBeUndefined();
    expect(r.noStays).toBeUndefined();
  });

  it("an undated trip with no stays says so once, not night by night", () => {
    const b: TripBundle = { ...seoul, trip: { ...seoul.trip, startDate: null, endDate: null }, reservations: [] };
    const r = kinds(b);
    expect(r.noDates.count).toBe(1);
    expect(r.noStays.count).toBe(16);
    expect(r.noStay).toBeUndefined();
  });

  it("a night without a stay names its day; an empty day points at the itinerary", () => {
    const view = deriveTrip(japan);
    const last = view.days.at(-2)!;
    const b: TripBundle = {
      ...japan,
      // drop every stay but keep one lodging booking so the per-night check runs
      reservations: japan.reservations.map((r) => (r.type === "lodging" ? { ...r, startAt: "2020-01-01T15:00", endAt: "2020-01-02T11:00" } : r)),
      items: japan.items.filter((i) => !view.days[1].plans.some((p) => p.plan.id === i.dayPlanId)),
    };
    const r = kinds(b);
    expect(r.noStay.what.at(-1)).toEqual({ name: null, n: last.n });
    expect(r.emptyDay.what).toEqual([{ name: null, n: 2 }]);
    expect(r.emptyDay.dayId).toBe(view.days[1].day.id);
  });

  it("tickets without an attachment, pending invites and open checklist items", () => {
    const flight = japan.reservations.find((r) => r.type === "flight")!;
    const b: TripBundle = {
      ...japan,
      attachments: japan.attachments.filter((a) => a.reservationId !== flight.id),
      members: [...japan.members, { ...japan.members[0], id: "m-x", userId: null, status: "pending", displayName: "Sam", role: "viewer" }],
    };
    const r = kinds(b);
    expect(r.tickets.what.map((c) => c.name)).toContain(flight.title);
    expect(r.invites.what).toEqual([{ name: "Sam", n: null }]);
    const open = japan.checklists.flatMap((c) => c.items.filter((i) => !i.done)).length;
    expect(r.checklist?.count ?? 0).toBe(open);
  });

  it("outdoor stops with rain or snow forecast, until they're over or ticked off", () => {
    const view = deriveTrip(seoul);
    const from = view.days.findIndex((d) => d.plans[0].items.some((i) => i.kind === "outdoor" && i.startTime));
    const stop = view.days[from].plans[0].items.find((i) => i.kind === "outdoor" && i.startTime)!;
    const wetDay = Array.from({ length: 24 }, () => ({ t: 1, feels: null, p: 1, snow: 0, cloud: 90 }));
    const wet = (v: typeof view, nowMin: number | null) =>
      readiness(v, from, { hours: (id) => (id === view.days[from].day.id ? wetDay : null), nowMin }).find((f) => f.kind === "wet")?.what.map((c) => c.name) ?? [];
    expect(wet(view, null)).toContain(stop.name);
    expect(wet(view, 0)).toContain(stop.name);
    expect(wet(view, 24 * 60 - 1)).not.toContain(stop.name);
    expect(wet(deriveTrip({ ...seoul, items: seoul.items.map((i) => (i.id === stop.id ? { ...i, visited: true } : i)) }), null)).not.toContain(stop.name);
    expect(readiness(view, from).some((f) => f.kind === "wet")).toBe(false);
  });

  it("during the trip, what only concerned days that are over is gone", () => {
    const view = deriveTrip(seoul);
    const names = (from: number, kind: string) => readiness(view, from).find((f) => f.kind === kind)?.what.map((c) => c.name) ?? [];
    expect(names(0, "tickets")).toHaveLength(2); // in and out
    expect(names(1, "tickets")).toEqual([names(0, "tickets")[1]]); // landed yesterday
    expect(names(0, "toBook")).toContain("Everland");
    expect(names(view.days.length - 1, "toBook")).toEqual([]);
  });
});
