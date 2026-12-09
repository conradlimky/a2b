import { describe, expect, it } from "vitest";
import { mockEmailParser, SAMPLE_FLIGHT } from "@/providers/email";
import type { Reservation } from "@/domain/types";
import { inboundAddress } from "@/lib/inbound";
import { buildSeeds } from "@/seed";
import { receiveEmail, type InboundStatus, type InboundStore } from "./inbound-email";

function memoryStore() {
  const [seoul, japan] = buildSeeds();
  const saved: { r: Reservation; emailId: string }[] = [];
  const finished: { status: InboundStatus; tripId: string | null }[] = [];
  const store: InboundStore = {
    async userForToken(t) {
      return t === "abc123def456" ? "user-1" : null;
    },
    async recordEmail() {
      return "email-1";
    },
    async tripsFor() {
      return [seoul, japan].map((b) => ({ ...b.trip, reservations: b.reservations }));
    },
    async saveBooking(r, emailId) {
      saved.push({ r, emailId });
    },
    async finish(_id, status, _p, tripId) {
      finished.push({ status, tripId });
    },
  };
  return { store, saved, finished, seoul };
}

const msg = (to: string, text = SAMPLE_FLIGHT.text, subject = SAMPLE_FLIGHT.subject) => ({ to, from: SAMPLE_FLIGHT.from, subject, text });

describe("inbound email pipeline", () => {
  it("files the MU-580 confirmation on the Seoul trip as needs review on 11 Jan", async () => {
    const { store, saved, finished, seoul } = memoryStore();
    const res = await receiveEmail(store, mockEmailParser, msg(inboundAddress("abc123def456")), () => "new-id");
    expect(res.status).toBe("parsed");
    expect(res.tripId).toBe(seoul.trip.id);
    expect(saved).toHaveLength(1);
    expect(saved[0].r).toMatchObject({ tripId: seoul.trip.id, status: "needs_review", startAt: "2027-01-11T12:15", flightNo: "MU580" });
    expect(saved[0].emailId).toBe("email-1");
    expect(res.bookings[0].duplicateOf).toBeTruthy();
    expect(finished).toEqual([{ status: "parsed", tripId: seoul.trip.id }]);
  });
  it("drops mail to an unknown address without storing it", async () => {
    const { store, saved, finished } = memoryStore();
    expect((await receiveEmail(store, mockEmailParser, msg("trips+zzzzzzzzzzzz@in.a2b.localhost"))).status).toBe("unknown_address");
    expect(saved).toEqual([]);
    expect(finished).toEqual([]);
  });
  it("keeps an email with no booking, and one that fits no trip, without adding bookings", async () => {
    const a = memoryStore();
    expect((await receiveEmail(a.store, mockEmailParser, msg(inboundAddress("abc123def456"), "See you Friday!", "Plans"))).status).toBe("no_booking");
    const b = memoryStore();
    expect((await receiveEmail(b.store, mockEmailParser, msg(inboundAddress("abc123def456"), SAMPLE_FLIGHT.text.replaceAll("2027", "2031")))).status).toBe("no_trip");
    expect([...a.saved, ...b.saved]).toEqual([]);
    expect(b.finished[0].status).toBe("no_trip");
  });
});
