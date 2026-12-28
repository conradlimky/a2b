import { describe, expect, it } from "vitest";
import { buildSeeds } from "@/seed";
import { describeBooking } from "./describe";

const WORDS: Record<string, string> = {
  departs: "Departs {at}", arrives: "Arrives {at}", arrivesLower: "arrives {at}", checkIn: "Check-in {at}", checkOut: "Check-out {at}",
  pickUp: "Pick-up {at}", dropOff: "Drop-off {at}", starts: "Starts {at}", ends: "Ends {at}",
  nights: "{n} nights", localTimes: "Times are local: {zones}",
};
const t = (k: string, v: Record<string, string | number> = {}) =>
  Object.entries(v).reduce((s, [a, b]) => s.replace(`{${a}}`, String(b)), WORDS[k] ?? k);
const [seoul, japan] = buildSeeds();

describe("describeBooking", () => {
  it("shows a cross-zone flight with the arrival day offset", () => {
    const sq = japan.reservations.find((r) => r.flightNo === "SQ638")!;
    expect(describeBooking(sq, t, "Asia/Tokyo")).toEqual({
      main: "Departs 23:40 SIN → arrives 07:15 NRT +1",
      detail: "Fri 2 Apr · 6 h 35 min",
      zones: "Times are local: Singapore → Tokyo",
    });
  });
  it("shows an arrival-only flight", () => {
    const mu = seoul.reservations.find((r) => r.title.startsWith("ZZ-8613"))!;
    expect(describeBooking(mu, t, "Asia/Seoul")).toEqual({ main: "Arrives 17:25 ICN", detail: "Sat 26 Dec", zones: null });
  });
  it("shows a stay as check-in → check-out with its nights", () => {
    const juli = seoul.reservations.find((r) => r.title.startsWith("RIVER27"))!;
    expect(describeBooking(juli, t, "Asia/Seoul")).toEqual({
      main: "Check-in Sat 26 Dec 21:00 → Check-out Mon 11 Jan 07:45",
      detail: "16 nights",
      zones: null,
    });
  });
});

describe("booking draft", async () => {
  const { fromDraft, newDraft, toDraft } = await import("./draft");
  const sq = japan.reservations.find((r) => r.flightNo === "SQ638")!;
  it("round-trips a booking through the form", () => {
    const out = fromDraft(toDraft(sq, true, "Asia/Tokyo"), sq, "JPY");
    expect(out).toEqual({ ok: true, r: sq });
  });
  it("refuses an arrival before departure in real time, but accepts the date line", () => {
    const f = { ...toDraft(sq, true, "Asia/Tokyo"), endDate: "2027-04-03", endTime: "00:30" };
    // 00:30 Tokyo = 23:30 Singapore the day before: earlier than 23:40 SIN
    expect(fromDraft(f, sq, "JPY")).toMatchObject({ ok: false, error: "errOrder" });
    const back = { ...f, startTz: "Pacific/Auckland", endTz: "Pacific/Honolulu", startDate: "2027-04-03", startTime: "22:00", endDate: "2027-04-03", endTime: "08:00" };
    expect(fromDraft(back, sq, "JPY").ok).toBe(true);
    expect(fromDraft({ ...f, endTz: "Mars/Olympus" }, sq, "JPY")).toMatchObject({ ok: false, error: "errTz" });
  });
  it("takes a cost as typed, and only a real currency code", () => {
    const f = toDraft(sq, true, "Asia/Tokyo");
    expect(fromDraft({ ...f, cost: "1,234.50", currency: "sgd" }, sq, "JPY")).toMatchObject({ ok: true, r: { cost: 1234.5, currency: "SGD" } });
    expect(fromDraft({ ...f, cost: "100", currency: "US" }, sq, "JPY")).toMatchObject({ ok: false, error: "errCurrency" });
    expect(fromDraft({ ...f, cost: "-5" }, sq, "JPY")).toMatchObject({ ok: false, error: "errCost" });
  });
  it("starts a stay from a to-book item without a second itinerary entry", () => {
    const konjiam = seoul.items.find((i) => i.name.startsWith("Konjiam"))!;
    const f = newDraft(seoul, { ...konjiam, kind: "lodging" }, "2027-01-02");
    expect(f).toMatchObject({ type: "lodging", title: konjiam.name, startDate: "2027-01-02", endDate: "2027-01-03", onItinerary: false });
  });
});
