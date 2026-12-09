import { describe, expect, it } from "vitest";
import { buildSeeds } from "@/seed";
import { applyRestore, diffItems, restore } from "./undo";

const [seoul] = buildSeeds();
const items = seoul.items.slice(0, 4);

describe("undo", () => {
  it("diffs adds, removes, moves and edits, and restores either side exactly", () => {
    const [a, b, c, d] = items;
    const added = { ...a, id: "new", name: "New place" };
    const after = [
      { ...a, sortKey: d.sortKey + "z", dayPlanId: d.dayPlanId }, // moved
      { ...b, name: "Renamed", startTime: "09:15" }, // edited
      c, // untouched
      added, // d removed, one added
    ];
    const changes = diffItems(items, after);
    expect(changes.map((x) => x.id).sort()).toEqual([a.id, b.id, d.id, "new"].sort());

    const back = restore(after, changes, "before");
    expect(back.remove).toEqual(["new"]);
    expect(back.add.map((i) => i.id)).toEqual([d.id]);
    expect(back.place.map((u) => u.id)).toEqual([a.id]);
    expect(back.patch).toEqual([{ id: b.id, patch: { name: b.name, startTime: b.startTime } }]);
    const sort = (xs: typeof items) => [...xs].sort((x, y) => x.id.localeCompare(y.id));
    expect(sort(applyRestore(after, back))).toEqual(sort(items));
    expect(sort(applyRestore(items, restore(items, changes, "after")))).toEqual(sort(after));
  });

  it("skips what is already in place", () => {
    const changes = diffItems(items, [{ ...items[0], name: "x" }, ...items.slice(1)]);
    expect(restore(items, changes, "before")).toEqual({ add: [], remove: [], place: [], patch: [] });
  });
});
