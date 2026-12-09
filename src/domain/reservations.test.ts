import { describe, expect, it } from "vitest";
import { bySortKey } from "@/lib/order";
import { zonedToUtc } from "@/lib/time";
import { buildSeeds } from "@/seed";
import {
  applyBooking,
  instant,
  nights,
  staysOn,
  syncBookingItems,
  toBook,
  withoutBooking,
  zoneSpan,
} from "./reservations";
import type { Reservation } from "./types";

const [seoul, japan] = buildSeeds();
let n = 0;
const newId = () => `new-${++n}`;
const res = (p: Partial<Reservation>): Reservation => ({
  id: "r-test",
  tripId: japan.trip.id,
  type: "flight",
  title: "Test",
  confirmationNo: "",
  providerName: "",
  startAt: null,
  startTz: null,
  endAt: null,
  endTz: null,
  lat: null,
  lng: null,
  flightNo: null,
  cost: null,
  currency: null,
  status: "confirmed",
  notes: "",
  details: {},
  ...p,
});

describe("time zones", () => {
  it("SQ 638 departs 23:40 SIN and arrives 07:15 NRT +1, 6 h 35 min later", () => {
    const sq = japan.reservations.find((r) => r.flightNo === "SQ638")!;
    const s = zoneSpan(sq)!;
    expect(s.from).toMatchObject({ time: "23:40", place: "SIN" });
    expect(s.to).toMatchObject({ time: "07:15", place: "NRT" });
    expect(s.dayOffset).toBe(1);
    expect(s.minutes).toBe(6 * 60 + 35);
    expect(s.crossZone).toBe(true);
  });

  it("crosses the date line backwards: Auckland → Honolulu arrives the day before", () => {
    const r = res({ startAt: "2027-04-10T22:00", startTz: "Pacific/Auckland", endAt: "2027-04-10T08:00", endTz: "Pacific/Honolulu", details: { fromCode: "AKL", toCode: "HNL" } });
    const s = zoneSpan(r)!;
    expect(s.dayOffset).toBe(0);
    // AKL is UTC+12 on 10 Apr 2027 (NZDT ended 4 Apr); HNL is UTC−10: 10:00Z → 18:00Z = 8 h
    expect(s.minutes).toBe(8 * 60);
    const back = res({ startAt: "2027-04-11T00:30", startTz: "Pacific/Auckland", endAt: "2027-04-10T10:30", endTz: "Pacific/Honolulu" });
    expect(zoneSpan(back)!.dayOffset).toBe(-1);
  });

  it("handles DST: the New York spring-forward night is an hour shorter", () => {
    const r = res({ type: "lodging", startAt: "2027-03-13T22:00", startTz: "America/New_York", endAt: "2027-03-14T08:00", endTz: "America/New_York" });
    expect(zoneSpan(r)!.minutes).toBe(9 * 60);
    const fall = res({ type: "lodging", startAt: "2027-11-06T22:00", startTz: "America/New_York", endAt: "2027-11-07T08:00", endTz: "America/New_York" });
    expect(zoneSpan(fall)!.minutes).toBe(11 * 60);
    // the same wall clock in London and Seoul are 9 hours apart in winter, 8 in summer
    expect((zonedToUtc("2027-01-10", "12:00", "Europe/London") - zonedToUtc("2027-01-10", "12:00", "Asia/Seoul")) / 3.6e6).toBe(9);
    expect((zonedToUtc("2027-07-10", "12:00", "Europe/London") - zonedToUtc("2027-07-10", "12:00", "Asia/Seoul")) / 3.6e6).toBe(8);
  });

  it("orders by the real instant, not the wall clock", () => {
    const a = res({ startAt: "2027-04-03T09:00", startTz: "Asia/Tokyo" });
    const b = res({ startAt: "2027-04-03T08:30", startTz: "Asia/Singapore" });
    expect(instant(a)! < instant(b)!).toBe(true);
  });
});

describe("lodging", () => {
  const juli = seoul.reservations.find((r) => r.title.startsWith("JULI302"))!;
  it("JULI302 covers every night 26 Dec – 10 Jan and checks out on 11 Jan", () => {
    const ns = nights(juli);
    expect(ns[0]).toBe("2026-12-26");
    expect(ns.at(-1)).toBe("2027-01-10");
    expect(ns).toHaveLength(16);
    expect(staysOn(seoul.reservations, "2026-12-26").sleeping[0]).toMatchObject({ night: 1, of: 16, checkIn: true });
    expect(staysOn(seoul.reservations, "2027-01-05").sleeping[0]).toMatchObject({ night: 11, checkIn: false });
    const last = staysOn(seoul.reservations, "2027-01-11");
    expect(last.sleeping).toHaveLength(0);
    expect(last.checkOut.map((r) => r.id)).toEqual([juli.id]);
  });
});

describe("itinerary entries from a booking", () => {
  const hotel = res({ id: "h-test", type: "lodging", title: "Hotel X", startAt: "2027-04-03T15:00", startTz: "Asia/Tokyo", endAt: "2027-04-05T11:00", endTz: "Asia/Tokyo", lat: 35.7, lng: 139.7 });
  const days = bySortKey(japan.days);
  const planA = (k: number) => japan.plans.find((p) => p.dayId === days[k].id && p.isPrimary)!.id;

  it("adds check-in and check-out to the right days, ordered by time", () => {
    const s = syncBookingItems(japan, hotel, newId);
    expect(s.add.map((i) => [i.reservationRole, i.dayPlanId, i.startTime])).toEqual([
      ["start", planA(0), "15:00"],
      ["end", planA(2), "11:00"],
    ]);
    const b = applyBooking(japan, hotel, s);
    const day3 = bySortKey(b.items.filter((i) => i.dayPlanId === planA(2)));
    const k = day3.findIndex((i) => i.reservationRole === "end");
    expect(day3.slice(0, k).every((i) => !i.startTime || i.startTime <= "11:00")).toBe(true);
    expect(day3.slice(k + 1).every((i) => !i.startTime || i.startTime >= "11:00")).toBe(true);
  });

  it("moves entries when dates change and removes them when they leave the trip", () => {
    const b = applyBooking(japan, hotel, syncBookingItems(japan, hotel, newId));
    const later = { ...hotel, startAt: "2027-04-04T16:00", endAt: "2027-04-09T10:00" };
    const s = syncBookingItems(b, later, newId);
    expect(s.add).toEqual([]);
    expect(s.update).toHaveLength(1);
    expect(s.update[0].patch).toMatchObject({ dayPlanId: planA(1), startTime: "16:00" });
    expect(s.remove).toHaveLength(1); // check-out on 9 Apr is after the trip
    expect(syncBookingItems(b, hotel, newId, false).remove).toHaveLength(2);
  });

  it("a dinner with an end time is one entry with a length; deleting the booking removes it", () => {
    const dinner = res({ id: "d-test", type: "restaurant", title: "Dinner", startAt: "2027-04-04T19:00", startTz: "Asia/Tokyo", endAt: "2027-04-04T20:30", endTz: "Asia/Tokyo" });
    const s = syncBookingItems(japan, dinner, newId);
    expect(s.add).toHaveLength(1);
    expect(s.add[0]).toMatchObject({ durationMinutes: 90, type: "reservation_ref", kind: "food" });
    const b = applyBooking(japan, dinner, s);
    expect(withoutBooking(b, dinner.id).items.some((i) => i.reservationId === dinner.id)).toBe(false);
  });

  it("the Seoul Trip Log lists Konjiam ×2 and Everland as to book", () => {
    const names = toBook(seoul).map((i) => i.name);
    expect(names.filter((x) => x.startsWith("Konjiam"))).toHaveLength(2);
    expect(names).toContain("Everland");
  });
});
