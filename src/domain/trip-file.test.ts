import { describe, expect, it } from "vitest";
import { buildSeeds } from "@/seed";
import { largeTrip } from "@/seed/large";
import type { Journal } from "./journal";
import { readTripFile, writeTripFile } from "./trip-file";

const NONE: Journal = { entries: [], photos: [], shareToken: null };
const NOW = "2026-12-27T03:00:00.000Z";
const [seoul] = buildSeeds();
const you = seoul.members[0].userId!;
const raw = writeTripFile(seoul, NONE, {}, you, NOW);
const edit = (f: (x: ReturnType<typeof JSON.parse>) => void) => {
  const x = JSON.parse(raw);
  f(x);
  return JSON.stringify(x);
};

describe("trip file", () => {
  it("brings every seed trip back as it was", () => {
    for (const b of [...buildSeeds(), largeTrip()]) {
      const who = b.members[0].userId!;
      expect(readTripFile(writeTripFile(b, NONE, {}, who, NOW), who)?.bundle).toEqual({
        ...b, trip: { ...b.trip, shareToken: null }, members: b.members.map((m) => ({ ...m, inviteToken: null })),
      });
    }
  });
  it("carries only this trip's files, and no share or invite links", () => {
    const b = { ...seoul, trip: { ...seoul.trip, shareToken: "secret-share" }, members: seoul.members.map((m) => ({ ...m, inviteToken: "secret-invite" })) };
    const j: Journal = {
      entries: [], shareToken: "secret-journal",
      photos: [{ id: "p", tripId: b.trip.id, dayId: b.days[0].id, itemId: null, path: `${b.trip.id}/journal/p.jpg`, width: 1, height: 1, caption: "", createdAt: NOW }],
    };
    const out = writeTripFile(b, j, { [j.photos[0].path]: "data:image/jpeg;base64,AA==", "other/x.pdf": "data:application/pdf;base64,AA==" }, you, NOW);
    expect(out).not.toMatch(/secret|other\/x/);
    expect(Object.keys(readTripFile(out, you)!.files)).toEqual([j.photos[0].path]);
  });
  it("on another device, whoever opens it takes the place of whoever saved it", () => {
    const f = readTripFile(raw, "someone-new")!;
    expect(f.bundle.members[0]).toMatchObject({ userId: "someone-new", role: "owner" });
  });
  it("drops links that aren't web pages", () => {
    const f = readTripFile(edit((x) => (x.bundle.items[0].urls = ["javascript:alert(1)", "https://a.example"])), you)!;
    expect(f.bundle.items[0].urls).toEqual(["https://a.example"]);
  });
  it("refuses anything else", () => {
    for (const bad of [
      "", "{}", "[]", "not json",
      edit((x) => (x.version = 2)),
      edit((x) => delete x.bundle.days),
      edit((x) => x.bundle.days.pop()),
      edit((x) => (x.bundle.items[0].dayPlanId = "gone")),
      edit((x) => (x.bundle.items[0].tripId = "another-trip")),
      edit((x) => (x.bundle.items[0].startTime = "25:99")),
      edit((x) => (x.bundle.trip.timezone = "Mars/Base")),
      edit((x) => x.bundle.items.push(x.bundle.items[0])),
      edit((x) => (x.files = { [`${seoul.trip.id}/x`]: "data:text/html,<script>1</script>" })),
      edit((x) => (x.files = { "another-trip/x": "data:image/png;base64,AA==" })),
    ]) expect(readTripFile(bad, you)).toBeNull();
  });
});
