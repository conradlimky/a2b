import { describe, expect, it } from "vitest";
import { GUIDE_STOP_KEYS } from "@/domain/guides";
import { bySortKey } from "@/lib/order";
import { freshPacks } from "./fresh.fixture";
import { HARBOUR, packFixture } from "./places.fixture";

async function setup() {
  const fx = packFixture();
  await freshPacks(fx);
  return { fx, ...(await import("./itineraries")) };
}

describe("built-in itineraries as guides (D126)", () => {
  it("lists a card's worth per city from the index alone", async () => {
    const { fx, cityGuides, avoidStart } = await setup();
    const all = cityGuides();
    expect(all.map((c) => c.city.id)).toEqual(["harbour"]);
    expect(all[0].plans.map((p) => [p.slug, p.dayCount, p.stopCount])).toEqual([["a2b-harbour-1-days", 1, 3], ["a2b-harbour-3-days", 3, 9], ["a2b-harbour-5-days", 5, 15]]);
    expect(avoidStart("a2b-harbour-3-days")).toEqual([1]);
    expect(avoidStart("winter-by-the-han-3f9a2c")).toEqual([]);
    expect(fx.ITINERARY_LOADERS.harbour).not.toHaveBeenCalled();
    expect(fx.PLACES_LOADERS.harbour).not.toHaveBeenCalled();
  });

  it("builds a guide the planner and the copy can take as they are", async () => {
    const { builtInGuide } = await setup();
    const g = (await builtInGuide("a2b-harbour-3-days"))!;
    expect(g).toMatchObject({ slug: "a2b-harbour-3-days", title: "3 days in Harbour", authorName: "A2B", cityPack: "harbour", destinationLabel: "Harbour", dayCount: 3, stopCount: 9, tripId: null });
    expect(g.content).toMatchObject({ cityPack: "harbour", timezone: "Australia/Sydney", center: HARBOUR });
    expect(g.content.days.map((d) => [d.title, d.plans.length, d.plans[0].isPrimary])).toEqual([["Day 1 north", 1, true], ["Day 2 north", 1, true], ["Day 3 north", 1, true]]);
    const [first, lunch] = g.content.days[0].plans[0].stops;
    expect(Object.keys(first).sort()).toEqual([...GUIDE_STOP_KEYS].sort());
    expect(first).toMatchObject({ name: "Harbour Sight 1", startTime: "09:00", durationMinutes: 90, travelModeToNext: "walk", placeRef: "pack:harbour/sight-1", openingHoursText: "09:00–17:00", closedWeekdays: [1] });
    expect(lunch).toMatchObject({ kind: "food", notes: "Lunch by the water", openingHoursText: "Mon–Sun 11:00–14:00, 17:00–22:00" });
  });

  it("other slugs, unknown cities and plans that didn't arrive are not built-in guides", async () => {
    const { fx, builtInGuide } = await setup();
    await expect(builtInGuide("winter-by-the-han-3f9a2c")).resolves.toBeNull();
    await expect(builtInGuide("a2b-harbour-2-days")).resolves.toBeNull();
    await expect(builtInGuide("a2b-bare-3-days")).resolves.toBeNull();
    fx.ITINERARY_LOADERS.harbour.mockRejectedValueOnce(new Error("chunk"));
    await expect(builtInGuide("a2b-harbour-1-days")).resolves.toBeNull();
    expect((await builtInGuide("a2b-harbour-1-days"))?.dayCount).toBe(1);
  });
});

describe("starting a trip from a built-in plan", () => {
  const harbour = { name: "Harbour", ...HARBOUR, timezone: "Australia/Sydney", currency: "AUD", cityPack: "harbour" };
  async function tripOf(days: number, plan: number) {
    const { builtInGuide } = await setup();
    const { fixtureBackend } = await import("@/data/fixture");
    const { setFixtureState } = await import("@/data/fixture/store");
    const { addGuideTo } = await import("@/data/guide-hooks");
    setFixtureState(null);
    await fixtureBackend.auth.signInWithPassword("you@a2b.test", "");
    const id = await fixtureBackend.repo.createTrip({ destinations: [harbour], startDate: null, endDate: null, numDays: days, homeCurrency: "SGD", owner: { userId: "", displayName: "" }, invites: [] });
    await addGuideTo(id, (await builtInGuide(`a2b-harbour-${plan}-days`))!);
    const b = (await fixtureBackend.repo.getTrip(id))!;
    return bySortKey(b.days).map((d) => {
      const plans = b.plans.filter((p) => p.dayId === d.id);
      return { title: d.title, plans: plans.length, stops: bySortKey(b.items.filter((i) => i.dayPlanId === plans[0].id)).map((i) => i.name) };
    });
  }

  it("a 3-day plan on a 3-day trip: every day's stops in order, with its title", async () => {
    const days = await tripOf(3, 3);
    expect(days.map((d) => d.title)).toEqual(["Day 1 north", "Day 2 north", "Day 3 north"]);
    expect(days[1]).toMatchObject({ plans: 1, stops: ["Harbour Sight 3", "Quay Kitchen", "Harbour Sight 4"] });
  });
  it("a longer trip keeps its last days empty", async () => {
    const days = await tripOf(5, 3);
    expect(days.map((d) => d.stops.length)).toEqual([3, 3, 3, 0, 0]);
    expect(days[4].title).toBe("");
  });
  it("a shorter trip takes the plan's first days", async () => {
    const days = await tripOf(2, 5);
    expect(days.map((d) => d.stops.length)).toEqual([3, 3]);
    expect((await tripOf(5, 5)).map((d) => d.stops.length)).toEqual([3, 3, 3, 3, 3]);
  });
});
