import { describe, expect, it } from "vitest";
import { DEFAULT_PREFS } from "@/domain/notifications";
import type { T } from "@/features/notifications/notification-text";
import { notificationKindsT } from "@/i18n";
import { mockEmailSender, sentMail } from "@/providers/email";
import { runDigest, type DigestStore, type PendingEmail } from "./digest";

const t = notificationKindsT as unknown as T;

function store(rows: PendingEmail[]) {
  const emailed: string[] = [];
  const s: DigestStore = {
    makeDue: async () => 1,
    pending: async () => rows.filter((r) => !emailed.includes(r.id)),
    markEmailed: async (ids) => void emailed.push(...ids),
  };
  return { s, emailed };
}

describe("runDigest", () => {
  it("one email per person; respects email prefs; marks everything", async () => {
    sentMail.length = 0;
    const off = { ...DEFAULT_PREFS, comment: { inApp: true, email: false, push: false } };
    const { s, emailed } = store([
      { id: "1", kind: "trip_soon", tripId: "t1", email: "you@a2b.test", prefs: {},
        payload: { trip: "Seoul winter", date: "2026-12-26", stops: 3, first: "Gyeongbokgung Palace", firstAt: "09:00", bookings: 1, booking: "SQ 600" } },
      { id: "2", kind: "mention", tripId: "t1", email: "you@a2b.test", prefs: {}, payload: { actor: "Maya", trip: "Seoul winter", body: "@You hi", stop: "Cafe", day: null } },
      { id: "3", kind: "comment", tripId: "t1", email: "ken@a2b.test", prefs: off, payload: { actor: "Maya", trip: "Seoul winter", body: "x", stop: null, day: 2 } },
    ]);
    const r = await runDigest(s, mockEmailSender, t, "https://a2b.example");
    expect(r).toEqual({ due: 1, sent: 1, skipped: 1 });
    expect(sentMail).toHaveLength(1);
    expect(sentMail[0].to).toBe("you@a2b.test");
    expect(sentMail[0].subject).toBe("Seoul winter starts tomorrow");
    expect(sentMail[0].text).toContain("Sat 26 Dec · Day 1: 3 stops · first Gyeongbokgung Palace at 09:00 · SQ 600");
    expect(sentMail[0].text).toContain("Maya mentioned you on Seoul winter");
    expect(sentMail[0].text).toContain("https://a2b.example/trips/t1");
    expect(emailed).toEqual(["1", "2", "3"]);
    // nothing left: a second run sends nothing
    expect((await runDigest(s, mockEmailSender, t, "https://a2b.example")).sent).toBe(0);
  });
});
