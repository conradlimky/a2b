import { describe, expect, it } from "vitest";
import { GUIDE_LOADERS } from "@/country-guides/load";
import { deriveTrip } from "@/features/planner/derive";
import { messages } from "@/i18n";
import { buildSeeds, JAPAN_TRIP_ID, SEOUL_TRIP_ID } from "@/seed";
import { GUIDE } from "./guide.fixture";
import { APP_GROUPS, appGroups, countriesOf, emergencyCalls, ESSENTIALS, MARKS } from "./travel-guide";

describe("travel guide", () => {
  it("groups apps by what they are for, in our order, keeping the guide's order inside a group", () => {
    expect(appGroups(GUIDE.apps).map((g) => [g.group, g.apps.map((a) => a.name)])).toEqual([
      ["maps", ["Mapper"]],
      ["taxi", ["Hailo", "Cabby"]],
      ["safety", ["Stormwatch", "Shelters"]], // weather and safety are one group
      ["other", ["Oddity"]], // a kind we don't know
    ]);
    expect(appGroups([])).toEqual([]);
  });
  it("gives one entry per emergency number, with a number a phone can dial", () => {
    expect(emergencyCalls(GUIDE.essentials.emergency)).toEqual([
      { number: "110", labels: ["Police"], href: "tel:110" },
      { number: "119", labels: ["Ambulance", "Fire"], href: "tel:119" },
      { number: "+81 50 3816 2787", labels: ["Visitor hotline"], href: "tel:+815038162787" },
    ]);
  });
  it("has a label for every group, essential and mark", () => {
    const m = messages.countryGuide;
    expect(Object.keys(m.groups).sort()).toEqual([...APP_GROUPS].sort());
    expect(Object.keys(m.rows).sort()).toEqual([...ESSENTIALS].sort());
    expect(Object.keys(m.marks).sort()).toEqual([...MARKS].sort());
  });
  it("knows which countries a trip is in: its own first, then where its stops are", () => {
    const view = (id: string) => deriveTrip(buildSeeds().find((b) => b.trip.id === id)!);
    expect(countriesOf(view(SEOUL_TRIP_ID))).toEqual(["KR"]);
    const japan = view(JAPAN_TRIP_ID);
    expect(countriesOf(japan)).toEqual(["JP"]);
    const stop = japan.days[0].plans[0].items[0];
    const abroad = { ...japan, days: [...japan.days, { ...japan.days[0], plans: [{ ...japan.days[0].plans[0], items: [{ ...stop, lat: 22.3193, lng: 114.1694 }] }] }] };
    expect(countriesOf(abroad)).toEqual(["JP", "HK"]);
    expect(countriesOf({ bundle: { trip: { cityPack: null, center: null, timezone: "Mars/Olympus" } }, days: [] } as unknown as typeof japan)).toEqual([]);
  });
});

describe("country guide files", () => {
  it.each(Object.keys(GUIDE_LOADERS))("%s has nothing the card can't show", async (cc) => {
    const g = await GUIDE_LOADERS[cc]();
    for (const a of g.apps ?? []) expect(a.url, a.name).toMatch(/^https:\/\//);
    const shown = [...(g.apps ?? []).map((a) => a.does), ...Object.values(g.essentials ?? {}).map((e) => (e && "value" in e ? e.value : ""))];
    expect(shown.join("\n")).not.toMatch(/≈|approx/i);
  });
});
