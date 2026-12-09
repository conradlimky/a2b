import { describe, expect, it } from "vitest";
import { mockEmailParser, SAMPLE_FLIGHT, SAMPLE_HOTEL } from "@/providers/email";
import { inboundAddress, inboundToken } from "@/lib/inbound";
import { buildSeeds } from "@/seed";
import { datesFit, matchTrip, sameBooking, toReservation, type TripCandidate } from "./email-import";

const [seoul, japan] = buildSeeds();
const cands: TripCandidate[] = [seoul, japan].map((b) => ({ ...b.trip }));

describe("mock email parser", () => {
  it("reads the MU-580 sample: flight, codes, zones, times, reference", async () => {
    const [p] = await mockEmailParser.parse(SAMPLE_FLIGHT.text, SAMPLE_FLIGHT.subject);
    expect(p).toMatchObject({
      type: "flight",
      flightNo: "MU580",
      title: "MU-580 Seoul to Kunming",
      fromCode: "ICN",
      toCode: "KMG",
      startAt: "2027-01-11T12:15",
      endAt: "2027-01-11T20:40",
      startTz: "Asia/Seoul",
      endTz: "Asia/Shanghai",
      confirmationNo: "K7Q2PX",
    });
    expect(p.confidence).toBeGreaterThan(0.8);
  });
  it("reads a hotel: name, address, check-in and check-out", async () => {
    const [p] = await mockEmailParser.parse(SAMPLE_HOTEL.text, SAMPLE_HOTEL.subject);
    expect(p).toMatchObject({ type: "lodging", title: "Hotel Namsan View", confirmationNo: "HNV88213", startAt: "2027-01-07T15:00", endAt: "2027-01-09T11:00" });
    expect(p.address).toContain("Seoul");
  });
  it("returns nothing for an ordinary email", async () => {
    expect(await mockEmailParser.parse("Lunch on Friday? Let me know.")).toEqual([]);
  });
});

describe("matching a booking to a trip", () => {
  it("puts the MU-580 sample on the Seoul trip by its dates and destination", async () => {
    const [p] = await mockEmailParser.parse(SAMPLE_FLIGHT.text);
    expect(matchTrip(p, cands, SAMPLE_FLIGHT.text)).toEqual({ tripId: seoul.trip.id, dates: true, destination: true });
  });
  it("allows a day either side, and nothing further", () => {
    const t = { startDate: "2026-12-26", endDate: "2027-01-11" };
    expect(datesFit({ startAt: "2027-01-12T01:00", endAt: null }, t)).toBe(true);
    expect(datesFit({ startAt: "2027-01-13T09:00", endAt: null }, t)).toBe(false);
    expect(datesFit({ startAt: "2026-12-20T09:00", endAt: "2026-12-26T10:00" }, t)).toBe(true);
  });
  it("finds no trip when the dates fit none", async () => {
    const [p] = await mockEmailParser.parse(SAMPLE_FLIGHT.text.replaceAll("2027", "2031"));
    expect(matchTrip(p, cands, "")).toBeNull();
  });
  it("matches an undated trip on its destination alone", async () => {
    const [p] = await mockEmailParser.parse(SAMPLE_FLIGHT.text);
    const undated = { id: "u", title: "Someday", destinationLabel: "Kunming", startDate: null, endDate: null };
    expect(matchTrip(p, [undated], SAMPLE_FLIGHT.text)?.tripId).toBe("u");
  });
});

describe("the needs-review booking", () => {
  it("keeps both zones and marks it for review", async () => {
    const [p] = await mockEmailParser.parse(SAMPLE_FLIGHT.text);
    const r = toReservation(p, seoul.trip, "r1", SAMPLE_FLIGHT.subject);
    expect(r).toMatchObject({ status: "needs_review", startTz: "Asia/Seoul", endTz: "Asia/Shanghai", details: { fromCode: "ICN", toCode: "KMG" } });
    expect(r.notes).toContain("MU-580");
  });
  it("spots the seed's MU-580 as possibly the same booking", async () => {
    const [p] = await mockEmailParser.parse(SAMPLE_FLIGHT.text);
    expect(sameBooking(p, seoul.reservations)?.flightNo).toBe("MU580");
  });
});

describe("import address", () => {
  it("round-trips the token through a To header", () => {
    expect(inboundToken(`Me <${inboundAddress("ab12cd34ef56")}>`)).toBe("ab12cd34ef56");
    expect(inboundToken("someone@else.test")).toBeNull();
  });
});
