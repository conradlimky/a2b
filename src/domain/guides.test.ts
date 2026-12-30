import { describe, expect, it } from "vitest";
import { buildSeeds } from "@/seed";
import { DEMO_GUIDES } from "@/seed/guides";
import { deriveTrip } from "@/features/planner/derive";
import { buildNewTrip } from "./trip-ops";
import { buildGuideContent, copyGuideInto, GUIDE_STOP_KEYS, guideBundle, guideSlug, guideStopCount, type Guide } from "./guides";
import { candidateToPlace, guideCandidates, recommend, type Candidate } from "./recommend";

const seoul = () => buildSeeds()[0];

describe("guide content", () => {
  it("keeps the plan and drops anything private", () => {
    const b = seoul();
    const booked = { ...b.items[0], id: "booked", reservationId: b.reservations[0].id, name: "Check in SECRET" };
    const priced = b.items.map((i, k) => (k === 1 ? { ...i, cost: 54000, urls: ["https://private.example"], bookingStatus: "booked" as const } : i));
    const c = buildGuideContent({ ...b, items: [...priced, booked] });
    expect(c.days).toHaveLength(17);
    const text = JSON.stringify(c);
    for (const bad of ["SECRET", "private.example", "54000", "confirmationNo", "cost", "urls", "bookingStatus", "email", "startDate"]) expect(text).not.toContain(bad);
    for (const d of c.days) for (const p of d.plans) for (const s of p.stops) expect(Object.keys(s).sort()).toEqual([...GUIDE_STOP_KEYS].sort());
    expect(c.days.some((d) => d.plans.some((p) => !p.isPrimary))).toBe(true);
    expect(c.days.every((d) => d.plans[0].isPrimary)).toBe(true);
  });
  it("slugs are lower-case words plus a suffix", () => {
    expect(guideSlug("Winter by the Han River!", "3f9a2c")).toBe("winter-by-the-han-river-3f9a2c");
    expect(guideSlug("서울", "abcdef")).toBe("guide-abcdef");
  });
});

const asGuide = (b = seoul()): Guide => {
  const content = buildGuideContent(b);
  return { id: "g1", slug: "s", tripId: null, authorName: "You", title: content.title, destinationLabel: content.destinationLabel, cityPack: content.cityPack, summary: "", dayCount: content.days.length, stopCount: guideStopCount(content), publishedAt: "", content };
};

describe("guide as a trip", () => {
  it("renders as an undated, read-only trip with the same days, plans and numbering", () => {
    const g = asGuide();
    const v = deriveTrip(guideBundle(g));
    expect(v.days).toHaveLength(17);
    expect(v.days.every((d) => d.date === null)).toBe(true);
    const fri = v.days[6];
    expect(fri.plans[0].items.map((i) => i.name)).toContain("Tosokchon");
    expect([...fri.plans[0].labels.values()][0]).toBe("1");
  });
  it("copies into a new trip: day k to day k, Plan B added", () => {
    const g = DEMO_GUIDES[0];
    let n = 0;
    const b = buildNewTrip({ destinations: [{ name: "Seoul" }], startDate: null, endDate: null, numDays: 2, homeCurrency: null, owner: { userId: "u", displayName: "U" }, invites: [] }, () => `id-${++n}`);
    const ops = copyGuideInto(b, g, () => `new-${++n}`);
    expect(ops.plans).toHaveLength(1);
    expect(ops.plans[0]).toMatchObject({ label: "B", title: "Too cold outside", dayId: b.days[1].id });
    expect(ops.items).toHaveLength(g.content.days.flatMap((d) => d.plans.flatMap((p) => p.stops)).length);
    // shown count = the guide's own page: places on the main plans
    expect(g.stopCount).toBe(deriveTrip(guideBundle(g)).stopCount);
    expect(ops.items.filter((i) => i.dayPlanId === b.plans.find((p) => p.dayId === b.days[0].id)!.id).map((i) => i.name)[0]).toBe("Gyeongbokgung Palace");
  });
});

describe("recommendations", () => {
  it("hide places already in the trip and rank by guides, then distance", () => {
    const b = seoul();
    const recs = recommend(b, guideCandidates([DEMO_GUIDES[0].content, DEMO_GUIDES[0].content]), 50);
    const names = recs.map((r) => r.name);
    // on the Seoul trip already
    for (const n of ["Gyeongbokgung Palace", "Seoul Forest"]) expect(names).not.toContain(n);
    expect(names).toContain("Seochon Village");
    expect(new Set(names).size).toBe(names.length);
    expect(recs[0].guides).toEqual(["Seoul in two winter days"]);
    const kms = recs.map((r) => r.km!);
    expect([...kms].sort((x, y) => x - y)).toEqual(kms);
  });
  it("a guide's stop takes the hours, visit time and place link the provider has for it; a neighbour's stay its own", () => {
    const hours = { timezone: "Asia/Seoul", periods: [2, 3, 4, 5, 6, 0].map((day) => ({ day, open: 600, close: 1080 })) };
    const guide: Candidate = { name: "Harbour Hall", kind: "sight", lat: 1, lng: 1, address: "", source: "A guide", hoursText: "", closedWeekdays: [], placeRef: null };
    const same: Candidate = { ...guide, source: "", hours, hoursText: "10:00–18:00", closedWeekdays: [1], placeRef: "pack:harbour/hall", minutes: 80 };
    const next: Candidate = { ...same, name: "Hall Cafe", lat: 1.0002, placeRef: "pack:harbour/hall-cafe" };
    const [r, ...rest] = recommend(seoul(), [guide, next, same]);
    expect(rest).toEqual([]);
    expect(r).toMatchObject({ name: "Harbour Hall", guides: ["A guide"], hoursText: "10:00–18:00", closedWeekdays: [1], placeRef: "pack:harbour/hall", minutes: 80 });
    expect(candidateToPlace(r)).toEqual({ name: "Harbour Hall", lat: 1, lng: 1, address: "", kind: "sight", placeRef: "pack:harbour/hall", openingHoursText: "10:00–18:00", closedWeekdays: [1] });
    // straight from the provider: hours text and closed days are worked out
    expect(candidateToPlace({ ...guide, hours })).toMatchObject({ openingHoursText: "10:00–18:00", closedWeekdays: [1], placeRef: null });
  });
  it("guide stops keep their place link", () => {
    const c = DEMO_GUIDES[0].content;
    const stop = { ...c.days[0].plans[0].stops[0], name: "Harbour Hall", lat: 1, lng: 1, placeRef: "pack:harbour/hall" };
    const [got] = guideCandidates([{ ...c, days: [{ ...c.days[0], plans: [{ ...c.days[0].plans[0], stops: [stop] }] }] }]);
    expect(got).toMatchObject({ name: "Harbour Hall", placeRef: "pack:harbour/hall" });
  });
});
