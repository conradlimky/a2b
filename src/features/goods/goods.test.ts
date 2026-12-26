import { describe, expect, it } from "vitest";
import { cells, goodFor, tintFor } from "./goods";

describe("things on a list", () => {
  it.each([
    ["Inner thermal wear", "tshirt"], ["Down jacket", "jacket"], ["Shell pants", "trousers"], ["Neck warmer", "scarf"], ["Hiking shoes", "shoes"], ["Crampons (aijen)", "spikes"],
    ["Ski helmet + goggles", "helmet"], ["Waterproof hiking boots", "boots"], ["Thermos", "bottle"], ["Power bank", "charger"], ["Trekking poles", "brolly"], ["Headlamp", "gadget"],
    ["Flight ticket (MU-580)", "ticket"], ["Sheet masks", "mask"], ["Hand warmers", "warmer"], ["Honey butter almonds", "snack"], ["Something else", "parcel"], ["Sunscreen", "cream"],
  ] as const)("%s", (text, good) => expect(goodFor(text)).toBe(good));

  it("takes a colour from the name, else always the same one", () => {
    expect(tintFor("Black jeans")).toBe("#2a2c38");
    expect(tintFor("Umbrella")).toBe(tintFor("umbrella"));
  });

  it("lays things out inside the tray", () => {
    for (let n = 1; n < 20; n++) {
      const c = cells(n, 2, 2.7);
      expect(c).toHaveLength(n);
      for (const p of c) {
        expect(Math.abs(p.x) + p.size / 2).toBeLessThanOrEqual(1.001);
        expect(Math.abs(p.z) + p.size / 2).toBeLessThanOrEqual(1.351);
      }
    }
    expect(cells(0, 2, 2)).toEqual([]);
  });
});
