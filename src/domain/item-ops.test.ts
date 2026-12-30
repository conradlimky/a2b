import { describe, expect, it } from "vitest";
import { buildSeeds } from "@/seed";
import { mockPlaces } from "@/providers/places/mock";
import { bySortKey } from "@/lib/order";
import { buildPlaceItem, closedDays, copyItem, hoursText, moveTo, placeFromDetails } from "./item-ops";

const seoul = buildSeeds()[0];
const plan = seoul.plans.find((p) => p.isPrimary)!;
const other = seoul.plans.filter((p) => p.isPrimary)[3];

describe("item ops", () => {
  it("appends a new place at the end of a day plan", () => {
    const it = buildPlaceItem(seoul, { dayPlanId: plan.id }, { name: "X", lat: 1, lng: 2 }, "new");
    const keys = bySortKey(seoul.items.filter((i) => i.dayPlanId === plan.id));
    expect(it.dayPlanId).toBe(plan.id);
    if (keys.length) expect(it.sortKey > keys.at(-1)!.sortKey).toBe(true);
  });
  it("names an unnamed pin and defaults the kind", () => {
    const it = buildPlaceItem(seoul, { dayPlanId: other.id }, { name: " ", lat: 1, lng: 2 }, "new");
    expect(it).toMatchObject({ name: "Dropped pin", kind: "other", dayPlanId: other.id, notesYdoc: null });
    expect(it).not.toHaveProperty("listId");
  });
  it("copies a stop right after itself, without its time, booking or tick", () => {
    const items = bySortKey(seoul.items.filter((i) => i.dayPlanId === plan.id));
    const b = { ...seoul, items: seoul.items.map((i) => (i.id === items[0].id ? { ...i, startTime: "09:00", bookingStatus: "booked" as const, visited: true, locked: true, notes: "Go early" } : i)) };
    const copy = copyItem(b, items[0].id, "copy");
    expect(copy).toMatchObject({ id: "copy", name: items[0].name, dayPlanId: plan.id, notes: "Go early", startTime: null, bookingStatus: "none", visited: false, locked: false, reservationId: null });
    expect(bySortKey([...items, copy]).map((i) => i.id).slice(0, 3)).toEqual([items[0].id, "copy", items[1].id]);
  });
  it("moves an item to the end of another day", () => {
    const item = seoul.items.find((i) => i.dayPlanId === plan.id)!;
    const patch = moveTo(seoul, item.id, { dayPlanId: other.id });
    expect(patch).toEqual({ dayPlanId: other.id, sortKey: expect.any(String) });
    const last = bySortKey(seoul.items.filter((i) => i.dayPlanId === other.id)).at(-1);
    if (last) expect(patch.sortKey! > last.sortKey).toBe(true);
  });
  it("turns provider details into an item with a place ref, hours and links", async () => {
    const [s] = await mockPlaces.autocomplete({ query: "Cafe Onion", sessionToken: "t", bias: { lat: 37.54, lng: 127.05 } });
    expect(s.name).toBe("Cafe Onion Seongsu");
    const p = placeFromDetails((await mockPlaces.details(s.providerPlaceId))!);
    expect(p).toMatchObject({ kind: "cafe", placeRef: "mock:cafe-onion-seongsu", openingHoursText: "08:00–22:00", closedWeekdays: [] });
    expect(p.urls).toHaveLength(1);
  });
  it("summarises hours and closed days", () => {
    const h = { timezone: "Asia/Seoul", periods: [1, 2, 3, 4, 5].map((day) => ({ day, open: 540, close: 1080 })) };
    expect(hoursText(h)).toBe("09:00–18:00");
    expect(closedDays(h)).toEqual([0, 6]);
    expect(hoursText({ timezone: "x", periods: [{ day: 1, open: 540, close: 600 }, { day: 2, open: 600, close: 700 }] })).toBe("Mon 09:00–10:00; Tue 10:00–11:40");
  });
  it("hours that change by weekday are written by weekday, from Monday", () => {
    const on = (days: number[], open: number, close: number) => days.map((day) => ({ day, open, close }));
    // late on Fridays, shut on Mondays
    expect(hoursText({ timezone: "x", periods: [...on([0, 2, 3, 4, 6], 540, 1020), ...on([5], 540, 1260)] })).toBe("Tue–Thu 09:00–17:00; Fri 09:00–21:00; Sat–Sun 09:00–17:00");
    // lunch and dinner, the same every day
    expect(hoursText({ timezone: "x", periods: [...on([1, 2], 1020, 1320), ...on([1, 2], 660, 840)] })).toBe("Mon–Tue 11:00–14:00, 17:00–22:00");
    // open all day, and past midnight
    expect(hoursText({ timezone: "x", periods: on([0, 1, 2, 3, 4, 5, 6], 0, 1440) })).toBe("00:00–00:00");
    expect(hoursText({ timezone: "x", periods: [...on([4], 1080, 1440), ...on([5, 6], 1080, 1560)] })).toBe("Thu 18:00–00:00; Fri–Sat 18:00–02:00");
    expect(hoursText(null)).toBe("");
  });
});
