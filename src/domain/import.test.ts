// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { placeFromDetails } from "@/domain/item-ops";
import { deriveTrip } from "@/features/planner/derive";
import { tripKml } from "@/features/export/kml";
import { mockPlaces } from "@/providers/places/mock";
import { buildSeeds } from "@/seed";
import { proposalDiff } from "./ai/diff";
import { proposalOps, type Resolve } from "./ai/proposal";
import { csvRecords, importProposal, parseCsv, parseKml, parseNames } from "./import";

const resolve: Resolve = async (q, near) => {
  const d = await mockPlaces.resolveText(q, near);
  return d ? placeFromDetails(d) : null;
};
let n = 0;
const ids = () => `imp-${++n}`;

describe("parsing", () => {
  it("names: one per line, bullets and labels dropped", () => {
    expect(parseNames("- Gyeongbokgung\n2. Bukchon Hanok Village\n\nB1. Starfield Library\n•  N Seoul Tower").map((r) => r.name)).toEqual([
      "Gyeongbokgung", "Bukchon Hanok Village", "Starfield Library", "N Seoul Tower",
    ]);
  });
  it("CSV: quotes, commas and newlines inside fields", () => {
    expect(csvRecords('a,b\r\n"x, y","say ""hi""\nthere"\n')).toEqual([["a", "b"], ["x, y", 'say "hi"\nthere']]);
  });
  it("CSV: header columns in any order and with checks", () => {
    const rows = parseCsv("Time,Name,Day,Minutes,Lat,Lng,Plan\n9:30,Cafe Onion,Day 3,45,37.58,126.98,b\n25:00,Somewhere,2027-01-09,2,,,\n,,,,,,\n");
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ name: "Cafe Onion", day: 3, start: "09:30", minutes: 45, lat: 37.58, lng: 126.98, plan: "B" });
    expect(rows[1]).toMatchObject({ name: "Somewhere", day: "2027-01-09", start: null, minutes: null, lat: null });
  });
  it("CSV without a name column falls back to names", () => {
    expect(parseCsv("Gyeongbokgung\nStarfield Library").map((r) => r.name)).toEqual(["Gyeongbokgung", "Starfield Library"]);
  });
  it("KML: round-trips A2B's own export with days and plans", () => {
    const v = deriveTrip(buildSeeds()[0]);
    const rows = parseKml(tripKml(v));
    const stops = v.days.reduce((s, d) => s + d.plans.reduce((t, p) => t + p.items.filter((i) => i.lat != null).length, 0), 0);
    expect(rows).toHaveLength(stops);
    const jan5 = v.days.find((d) => d.date === "2027-01-05")!;
    const b1 = jan5.plans[1].items[0];
    expect(rows.find((r) => r.name === b1.name && r.plan === "B")).toMatchObject({ day: jan5.n, lat: b1.lat, lng: b1.lng });
    expect(rows[0].name).not.toMatch(/^\d+\. /);
  });
  it("KML: bad XML gives nothing", () => {
    expect(parseKml("<kml><Placemark>")).toEqual([]);
  });
});

describe("importProposal", () => {
  it("skips places already on that day's plan, and repeats within the import (D90)", async () => {
    const b = buildSeeds()[0];
    const day3 = b.days.find((d) => d.date === "2026-12-28")!;
    const p = await importProposal(b, parseNames("Seoul Forest\nNational Museum of Korea\nNational Museum of Korea"), day3.id, resolve);
    expect(p.changes.map((c) => c.kind === "add" && c.place.name)).toEqual(["National Museum of Korea"]);
    expect(p.skipped).toEqual([
      { key: "already", values: { name: expect.stringMatching(/^Seoul Forest/), n: "3" } },
      { key: "already", values: { name: "National Museum of Korea", n: "3" } },
    ]);
  });

  it("adds resolved places in order to the default day, skipping unknown names", async () => {
    const b = buildSeeds()[0];
    const sun = b.days.find((d) => d.date === "2026-12-27")!;
    const p = await importProposal(b, parseNames("Gyeongbokgung\nZzzz Nowhere Qqq\nNational Museum of Korea"), sun.id, resolve);
    expect(p.changes.map((c) => c.kind === "add" && c.place.name)).toEqual(["Gyeongbokgung Palace", "National Museum of Korea"]);
    expect(p.skipped).toEqual([{ key: "notFound", values: { query: "Zzzz Nowhere Qqq" } }]);
    const ops = proposalOps(b, p, ids);
    const diff = proposalDiff(b, ops);
    expect(diff).toHaveLength(1);
    expect(diff[0].date).toBe("2026-12-27");
    const added = diff[0].plans[0].rows.filter((r) => r.state === "add").map((r) => r.name);
    expect(added).toEqual(["Gyeongbokgung Palace", "National Museum of Korea"]);
  });
  it("uses row days, plans and coordinates; days past the end are skipped", async () => {
    const b = buildSeeds()[0];
    const rows = parseCsv("name,day,plan,lat,lng,time\nPin one,15,,37.5,127,08:00\nPin two,99,,37.5,127,\nPin three,2027-01-05,B,37.5,127,");
    const p = await importProposal(b, rows, b.days[0].id, resolve);
    expect(p.changes).toHaveLength(2);
    expect(p.skipped[0]).toMatchObject({ key: "noDay" });
    const jan5B = b.plans.find((pl) => pl.dayId === b.days.find((d) => d.date === "2027-01-05")!.id && pl.label === "B")!;
    expect(p.changes[1]).toMatchObject({ kind: "add", planId: jan5B.id });
    expect(p.changes[0]).toMatchObject({ start: "08:00", place: { name: "Pin one", lat: 37.5, lng: 127 } });
  });
});
