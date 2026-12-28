import { describe, expect, it } from "vitest";
import { buildSeeds, JAPAN_TRIP_ID, SEOUL_TRIP_ID } from "@/seed";
import { seedUpdate } from "./seed-update";
import { freshState } from "./store";

const seoulOf = (s: ReturnType<typeof freshState>) => s.trips.find((b) => b.trip.id === SEOUL_TRIP_ID);

describe("the built-in Seoul trip in a saved state (D113)", () => {
  it("gains new things and lists at the end, once, and keeps what was removed or ticked", () => {
    const saved = freshState();
    const seoul = seoulOf(saved)!;
    seoul.checklists[0].items[0].done = true;
    const seeds = buildSeeds();
    const list = seeds[0].checklists[0];
    list.items.push({ ...list.items[0], id: "new", text: "Contact lenses" });
    seeds[0].checklists.push({ ...list, id: "pack", title: "Packing", slotNames: { A: "Tops" } });

    const next = seedUpdate(saved, seeds, 1);
    const [first, , last] = seoulOf(next)!.checklists;
    expect(first.items.at(-1)!.text).toBe("Contact lenses");
    expect(first.items.at(-1)!.sortKey > first.items.at(-2)!.sortKey).toBe(true);
    expect(first.items[0].done).toBe(true);
    expect(last).toMatchObject({ id: "pack", slotNames: { A: "Tops" } });

    first.items.pop();
    expect(seedUpdate(next, seeds, 1)).toBe(next);
  });

  it("doesn't bring back what was deleted when the lists gain something later", () => {
    const saved = { ...freshState(), seoulVersion: 1 };
    const seoul = seoulOf(saved)!;
    const gone = seoul.checklists[0].items.shift()!;
    const dropped = seoul.checklists.pop()!;
    const seeds = buildSeeds();
    seeds[0].checklists[0].items.push({ ...gone, id: "new", text: "Cleansing foam" });

    const lists = seoulOf(seedUpdate(saved, seeds, 2, (id) => (id === "new" ? 2 : 1)))!.checklists;
    expect(lists[0].items.map((i) => i.id)).toEqual([...seoul.checklists[0].items.map((i) => i.id), "new"]);
    expect(lists.some((c) => c.id === dropped.id)).toBe(false);
  });

  it("gives a product link to things that never had one, not to one with its own or with its link taken off", () => {
    const saved = { ...freshState(), seoulVersion: 1 };
    const mine = { url: "https://mine.example/1", title: null, image: null };
    const [, own, off] = seoulOf(saved)!.checklists[0].items;
    own.link = mine;
    off.link = null;
    const seeds = buildSeeds();
    for (const i of seeds[0].checklists[0].items.slice(0, 3)) i.link = { url: "https://shop.example/1", title: "Shop", image: null };
    const items = seoulOf(seedUpdate(saved, seeds, 2))!.checklists[0].items;
    expect(items.slice(0, 4).map((i) => i.link?.url)).toEqual(["https://shop.example/1", mine.url, undefined, undefined]);
    expect(items[2].link).toBeNull();
  });

  it("is replaced whole when nobody has changed it", () => {
    const seeds = buildSeeds();
    seeds[0].items[0].name = "New plan";
    expect(seoulOf(seedUpdate(freshState(), seeds, 1))!.items[0].name).toBe("New plan");
  });

  it("goes from a build without it, unless somebody changed it", () => {
    const none = buildSeeds().filter((b) => b.trip.id !== SEOUL_TRIP_ID);
    const saved = freshState();
    expect(seedUpdate(saved, none).trips.map((b) => b.trip.id)).toEqual([JAPAN_TRIP_ID]);
    const changed = { ...saved, activity: { [SEOUL_TRIP_ID]: [{} as never] } };
    expect(seedUpdate(changed, none)).toEqual(changed);
    const ticked = freshState();
    seoulOf(ticked)!.checklists[0].items[0].done = true;
    expect(seoulOf(seedUpdate(ticked, none))).toBeTruthy();
  });
});
