import { describe, expect, it } from "vitest";
import { PALETTE, dayColour } from "@/lib/colour";
import { CITIES, searchCities } from "@/lib/cities";
import { bySortKey } from "@/lib/order";
import { buildSeeds } from "@/seed";
import { applyChangeSet, buildNewTrip, changeDates, defaultTitle, itemsOnRemovedDays, type NewTripInput } from "./trip-ops";

let n = 0;
const newId = () => `id-${++n}`;
const busan = CITIES.find((c) => c.id === "busan")!;
const owner = { userId: "u1", displayName: "Ana" };
const base: NewTripInput = { destinations: [busan], startDate: null, endDate: null, numDays: 4, homeCurrency: "SGD", owner, invites: [] };

describe("new trip", () => {
  it("'4 days in Busan' gets 4 days coloured palette[0..3], each with Plan A", () => {
    const b = buildNewTrip(base, newId);
    expect(b.trip.title).toBe("4 days in Busan");
    expect(bySortKey(b.days).map(dayColour)).toEqual(PALETTE.slice(0, 4));
    expect(b.plans).toHaveLength(4);
    expect(b.plans.every((p) => p.label === "A" && p.isPrimary)).toBe(true);
    expect(b.trip).toMatchObject({ currency: "KRW", timezone: "Asia/Seoul", startDate: null, numDays: 4 });
    expect(b.days.every((d) => d.date === null)).toBe(true);
    expect(b).not.toHaveProperty("lists");
  });
  it("dated trips derive their length and dates", () => {
    const b = buildNewTrip({ ...base, startDate: "2027-03-30", endDate: "2027-04-02" }, newId);
    expect(b.trip.numDays).toBe(4);
    expect(bySortKey(b.days).map((d) => d.date)).toEqual(["2027-03-30", "2027-03-31", "2027-04-01", "2027-04-02"]);
  });
  it("adds the owner and pending invites", () => {
    const b = buildNewTrip({ ...base, invites: [{ email: "Ken@Example.com", role: "viewer" }] }, newId);
    expect(b.members.map((m) => [m.role, m.status, m.inviteEmail])).toEqual([
      ["owner", "active", null],
      ["viewer", "pending", "ken@example.com"],
    ]);
  });
  it("names multi-city and destination-less trips", () => {
    expect(defaultTitle([{ name: "Tokyo" }, { name: "Kyoto" }, { name: "Osaka" }], 7)).toBe("7 days in Tokyo, Kyoto and Osaka");
    expect(defaultTitle([], 1)).toBe("A day trip");
  });
  it("finds cities", () => {
    expect(searchCities("bus")[0].name).toBe("Busan");
    expect(searchCities("japan").length).toBeGreaterThan(3);
  });
});

describe("changing dates", () => {
  const seoul = () => buildSeeds()[0];

  it("moves every day when the start date shifts", () => {
    const b = seoul();
    const c = changeDates(b, { startDate: "2026-12-27", endDate: "2027-01-12", numDays: 17 }, "delete", newId);
    expect(c.updateDays).toHaveLength(17);
    expect(c.insertDays).toHaveLength(0);
    expect(c.deleteDayIds).toHaveLength(0);
    const after = applyChangeSet(b, c);
    expect(bySortKey(after.days)[0].date).toBe("2026-12-27");
    expect(after.trip.endDate).toBe("2027-01-12");
  });

  it("adds days with Plan A at the end", () => {
    const b = seoul();
    const c = changeDates(b, { startDate: "2026-12-26", endDate: "2027-01-13", numDays: 0 }, "delete", newId);
    expect(c.insertDays.map((d) => d.date)).toEqual(["2027-01-12", "2027-01-13"]);
    expect(c.insertPlans).toHaveLength(2);
    const after = applyChangeSet(b, c);
    const keys = bySortKey(after.days).map((d) => d.sortKey);
    expect(new Set(keys).size).toBe(19);
  });

  it("shortening with 'move' puts their stops at the end of the new last day, in day order", () => {
    const b = seoul();
    const lost = itemsOnRemovedDays(b, 15);
    expect(lost.length).toBeGreaterThan(0);
    const c = changeDates(b, { startDate: "2026-12-26", endDate: "2027-01-09", numDays: 0 }, "move", newId);
    expect(c.deleteDayIds).toHaveLength(2);
    const after = applyChangeSet(b, c);
    expect(after.days).toHaveLength(15);
    const last = bySortKey(after.days).at(-1)!;
    const planA = after.plans.find((p) => p.dayId === last.id && p.isPrimary)!;
    const before = b.items.filter((i) => i.dayPlanId === planA.id).length;
    const there = bySortKey(after.items.filter((i) => i.dayPlanId === planA.id)).map((i) => i.id);
    expect(there.slice(before)).toEqual(lost.map((i) => i.id));
    expect(after.items).toHaveLength(b.items.length);
  });

  it("shortening with 'delete' drops those items", () => {
    const b = seoul();
    const lost = itemsOnRemovedDays(b, 15).length;
    const after = applyChangeSet(b, changeDates(b, { startDate: "2026-12-26", endDate: "2027-01-09", numDays: 0 }, "delete", newId));
    expect(after.items).toHaveLength(b.items.length - lost);
  });

  it("undated trips change length by numDays", () => {
    const b = buildNewTrip(base, newId);
    const after = applyChangeSet(b, changeDates(b, { startDate: null, endDate: null, numDays: 6 }, "delete", newId));
    expect(after.days).toHaveLength(6);
    expect(after.days.every((d) => d.date === null)).toBe(true);
    expect(bySortKey(after.days).map(dayColour)).toEqual(PALETTE.slice(0, 6));
  });
});
