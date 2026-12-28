import { describe, expect, it } from "vitest";
import { buildSeeds } from "@/seed";
import type { ChecklistItem } from "./types";
import { contents, homeOf, packedInto, packingLists, parseCount, shoppingLists, slotOf } from "./packing";

const item = (id: string, x: Partial<ChecklistItem> = {}): ChecklistItem => ({ id, text: id, done: false, assigneeId: null, amount: null, currency: null, sortKey: id, ...x });

describe("packing", () => {
  it.each([
    ["3 T-shirts", 3, "T-shirts"],
    ["3x socks", 3, "socks"],
    ["Socks x5", 5, "Socks"],
    ["2 pairs of gloves", 2, "pairs of gloves"],
    ["20 L backpack", 1, "20 L backpack"],
    ["100 ml hand gel", 1, "100 ml hand gel"],
    ["Passport", 1, "Passport"],
    ["0 hats", 1, "0 hats"],
  ])("reads %s", (text, qty, name) => expect(parseCount(text)).toEqual({ qty, text: name }));

  it("an item is in its compartment, loose when only ticked, and out when unticked", () => {
    expect(slotOf(item("a", { done: true, slot: "B" }))).toBe("B");
    expect(slotOf(item("a", { done: true }))).toBe("loose");
    expect(slotOf(item("a", { done: true, slot: "gone" }))).toBe("loose");
    expect(slotOf(item("a", { slot: "B" }))).toBeNull();
    expect({ ...item("a"), ...packedInto("wash"), ...packedInto(null) }).toMatchObject({ done: false, slot: "wash" });
    expect(homeOf(item("a", { slot: "wash" }))).toBe("wash");
    expect(homeOf(item("a"))).toBe("loose");
    const c = contents([item("b", { done: true, slot: "A" }), item("a", { done: true, slot: "A" }), item("c")]);
    expect(c.get("A")!.map((i) => i.id)).toEqual(["a", "b"]);
    expect(c.get(null)!.map((i) => i.id)).toEqual(["c"]);
  });

  it("finds the packing and shopping lists by kind or name", () => {
    const [seoul, japan] = buildSeeds();
    expect(packingLists(japan).map((c) => c.title)).toEqual(["Packing"]);
    expect(shoppingLists(seoul).map((c) => c.title)).toEqual(["To buy/book"]);
    expect(packingLists(seoul)).toEqual([]);
  });
});
