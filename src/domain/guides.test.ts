import { describe, expect, it } from "vitest";
import { buildSeeds } from "@/seed";
import { DEMO_GUIDES } from "@/seed/guides";
import { deriveTrip } from "@/features/planner/derive";
import { buildNewTrip } from "./trip-ops";
import { buildGuideContent, copyGuideInto, GUIDE_STOP_KEYS, guideBundle, guideSlug, guideStopCount, type Guide } from "./guides";
import { guideCandidates, recommend } from "./recommend";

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
    expect(guideSlug("Winter School @ Hanyang University!", "3f9a2c")).toBe("winter-school-hanyang-university-3f9a2c");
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
});
