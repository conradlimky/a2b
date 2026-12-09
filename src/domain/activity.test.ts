import { describe, expect, it } from "vitest";
import { buildSeeds } from "@/seed";
import { diffActivity } from "./activity";

const [seoul] = buildSeeds();
let n = 0;
const run = (after: typeof seoul) => diffActivity(seoul, after, "u1", "2026-12-10T00:00:00Z", () => `a${++n}`);

describe("diffActivity", () => {
  it("names moves, edits, adds and deletes like the database triggers", () => {
    const [a, b, c] = seoul.items;
    const after = {
      ...seoul,
      items: [
        { ...a, sortKey: "zz" },
        { ...b, notes: "bring cash" },
        ...seoul.items.slice(3),
        { ...c, id: "new", name: "New stop" },
      ],
    };
    const log = run(after);
    expect(log.map((e) => [e.verb, e.entity, e.label])).toEqual([
      ["move", "items", a.name],
      ["update", "items", b.name],
      ["insert", "items", "New stop"],
      ["delete", "items", c.name],
    ]);
    expect(log[1].fields).toEqual(["notes"]);
  });
  it("labels an untitled day by its number and ignores no-op saves", () => {
    expect(run(seoul)).toEqual([]);
    const days = seoul.days.map((d, i) => (i === 2 ? { ...d, title: "", colour: "#E11D48" } : d));
    expect(run({ ...seoul, days })[0]).toMatchObject({ verb: "update", entity: "days", label: "Day 3", fields: ["title", "colour"] });
  });
});
