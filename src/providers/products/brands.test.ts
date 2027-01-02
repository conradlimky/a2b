import { describe, expect, it } from "vitest";
import { BRANDS, sizeOf, splitBrand, wordsOf } from "./brands";

describe("a brand in a thing's name", () => {
  it.each([
    ["NONFICTION Santal Cream", "Nonfiction", "Santal Cream"],
    ["santal cream by nonfiction", "Nonfiction", "santal cream by"],
    ["romand juicy tint", "rom&nd", "juicy tint"],
    ["라운드랩 독도 토너", "Round Lab", "독도 토너"],
    ["Ma:nyo cleansing oil", "Ma:nyo", "cleansing oil"],
    ["VT reedle shot 100", "VT Cosmetics", "reedle shot 100"],
    ["Marithe tee", "Marithé François Girbaud", "tee"],
  ])("%s", (text, name, rest) => expect(splitBrand(text)).toMatchObject({ brand: { name }, rest }));
  it.each(["Gloves", "Ski helmet + goggles", "Nonfiction", "COSRX 100ml", "Herald hat", "royceful", ""])("none in %s", (text) => expect(splitBrand(text)).toBeNull());
  it("no brand is listed twice", () => expect(new Set(BRANDS.map((b) => b.host)).size).toBe(BRANDS.length));
  it("leaves sizes and fillers out of the words, and knows the size", () => {
    expect(wordsOf("Dive in Serum for the face 50 ml")).toEqual(["dive", "serum", "face"]);
    expect(sizeOf("Toner 200 ml")).toBe("200ml");
  });
});
