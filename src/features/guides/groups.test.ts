import { describe, expect, it } from "vitest";
import { cityGuides } from "@/city-packs/itineraries";
import { packMeta } from "@/city-packs/meta";
import { DEMO_GUIDES } from "@/seed/guides";
import { guideGroups, stepDays } from "./groups";

describe("Explore's cards (D133)", () => {
  it("gives each city of ours one card and a published guide its own", () => {
    const theirs = { ...DEMO_GUIDES[0], id: "x", slug: "x", season: undefined };
    const cards = guideGroups([theirs, ...DEMO_GUIDES], cityGuides(), packMeta, (c) => c);
    expect(cards.slice(0, 2).map((c) => [c.id, c.city, c.place])).toEqual([["x", null, "Seoul, South Korea"], ["seoul", "Seoul", "Seoul, KR"]]);
    const tokyo = cards.find((c) => c.id === "tokyo")!;
    expect(tokyo.plans.map((p) => [p.dayCount, p.season])).toEqual([[1, "any"], [3, "any"], [5, "any"]]);
  });

  it("moves to the next length there is, never to one there isn't", () => {
    expect(stepDays([1, 3, 5], 1, 2)).toBe(3);
    expect(stepDays([1, 3, 5], 5, 4)).toBe(3);
    expect(stepDays([1, 3, 5], 1, 5)).toBe(5);
    expect(stepDays([1, 3], 3, 5)).toBe(3);
  });
});
