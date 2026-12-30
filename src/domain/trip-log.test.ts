import { describe, expect, it } from "vitest";
import { buildSeeds } from "@/seed";
import { groupLog, guessKind, logEntries, nameKey } from "./trip-log";

const [seoul, japan] = buildSeeds();

describe("trip log index (D64)", () => {
  it("guesses categories from names", () => {
    expect(guessKind("Class, City University")).toBe("other");
    expect(guessKind("Check in at RIVER27")).toBe("lodging");
    expect(guessKind("Mesh Coffee, Seongsu")).toBe("cafe");
    expect(guessKind("Achasan station, exit 2 (trailhead)")).toBe("transit");
    expect(guessKind("Lunch by Achasan station")).toBe("food");
    expect(guessKind("Gwangjang Market")).toBe("event");
    expect(guessKind("Bukchon Hanok Village")).toBe("sight");
    expect(guessKind("Everland")).toBe("activity");
  });
  it("normalises names", () => {
    expect(nameKey("  Konjiam Resort, 6 h ")).toBe("konjiam resort 6 h");
    expect(nameKey("명동 Street-Food!")).toBe("명동 street food");
    // names in any script stay apart (they all used to come out empty, so they counted as one place)
    expect(nameKey("浅草寺")).toBe("浅草寺");
    expect(nameKey("浅草寺")).not.toBe(nameKey("明治神宮"));
    expect(nameKey("วัดโพธิ์ (Wat Pho)")).toBe("วัดโพธิ์ wat pho");
    expect(nameKey("Café de Flore")).toBe("café de flore");
  });
  it("lists Konjiam once with both days, and Everland, each not booked yet", () => {
    const { places } = logEntries(seoul);
    const konjiam = places.filter((e) => e.name.startsWith("Konjiam"));
    expect(konjiam).toHaveLength(1);
    expect(konjiam[0].visits.map((v) => v.day)).toEqual([8, 9]);
    expect(konjiam[0].booking).toBe("todo");
    expect(places.find((e) => e.name === "Everland")?.booking).toBe("todo");
  });
  it("leaves out lodging, stations, airports, class and generic stops", () => {
    const { places, leftOut } = logEntries(seoul);
    const out = leftOut.map((e) => e.name);
    for (const n of ["Check in at RIVER27", "Incheon Airport Terminal 1", "Class, City University", "Lunch near Konkuk Univ station", "Bukhansan Ui station (trailhead)"])
      expect(out).toContain(n);
    expect(places.some((e) => /RIVER27|^Class|exit 2|Ui station|Airport/.test(e.name))).toBe(false);
    // the class repeats on many days but is one entry
    expect(out.filter((n) => n.startsWith("Class"))).toHaveLength(1);
  });
  it("merges two names for one spot: same kind within 60 m", () => {
    const b = structuredClone(seoul);
    const a = b.items.find((i) => i.name === "Tosokchon")!;
    const twin = { ...a, id: "twin", name: "Tosokchon Samgyetang", lat: a.lat! + 0.0003, sortKey: a.sortKey + "V" };
    b.items.push(twin);
    const e = logEntries(b).places.find((x) => x.name === "Tosokchon")!;
    expect(e.itemIds).toEqual([a.id, "twin"]);
  });
  it("includes Plan B places and groups by category, day or name", () => {
    const { places } = logEntries(seoul);
    expect(places.find((e) => e.name === "Ulsanbawi")?.visits[0].plan).toBe("B");
    const cats = groupLog(places, "category").map((g) => g.key);
    expect(cats[0]).toBe("food");
    expect(groupLog(places, "day")[0].key).toBe("day:1");
    const az = groupLog(places, "name")[0].entries.map((e) => e.name);
    expect(az).toEqual([...az].sort((x, y) => x.localeCompare(y)));
    expect(logEntries(japan).places.length).toBeGreaterThan(10);
  });
});
