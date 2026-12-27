// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { deriveTrip } from "@/features/planner/derive";
import { googleDirections, kakaoDirections } from "@/providers/directions";
import { buildSeeds } from "@/seed";
import { fold, tripIcs } from "./ics";
import { kmlColour, tripKml } from "./kml";
import { mapStops } from "./pdf";
import { chunks, dayRouteLinks } from "./route-links";

const seoul = () => deriveTrip(buildSeeds()[0]);

describe("KML", () => {
  it("has one coloured folder per day (17 for Seoul) and Plan B as a subfolder", () => {
    const v = seoul();
    const kml = tripKml(v);
    const doc = new DOMParser().parseFromString(kml, "application/xml");
    expect(doc.querySelector("parsererror")).toBeNull();
    const top = [...doc.querySelectorAll("Document > Folder")];
    expect(top).toHaveLength(17);
    expect(doc.querySelectorAll("Document > Style")).toHaveLength(17);
    expect(doc.querySelector("Style#day1 IconStyle color")?.textContent).toBe(kmlColour(v.days[0].colour));
    const jan5 = top.find((f) => f.querySelector("name")?.textContent?.includes("Tue 5 Jan"))!;
    const sub = jan5.querySelector("Folder");
    expect(sub?.querySelector("name")?.textContent).toMatch(/^Plan B/);
    expect([...sub!.querySelectorAll("Placemark > name")].map((n) => n.textContent)[0]).toMatch(/^B1\. /);
    expect(jan5.querySelector(":scope > Placemark > name")?.textContent).toMatch(/^1\. /);
    expect(jan5.querySelectorAll(":scope > Placemark LineString")).toHaveLength(1);
  });
  it("draws a leg along its streets when they're known", () => {
    const v = seoul();
    const first = v.days[2].plans[0].items.find((i) => i.lat != null)!;
    const line = (kml: string) => [...new DOMParser().parseFromString(kml, "application/xml").querySelectorAll("Document > Folder")][2].querySelector("LineString coordinates")!.textContent!.split(" ");
    const straight = line(tripKml(v));
    expect(line(tripKml(v, { [first.id]: [[37.5, 127.1]] }))).toEqual([straight[0], "127.1,37.5,0", ...straight.slice(1)]);
  });
  it("turns #RRGGBB into aabbggrr", () => {
    expect(kmlColour("#E11D48")).toBe("ff481de1");
  });
});

describe("ICS", () => {
  it("writes Plan A stops in UTC, so 08:00 in Seoul is 23:00Z the day before", () => {
    const ics = tripIcs(seoul(), Date.UTC(2026, 11, 10));
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    const breakfast = ics.split("BEGIN:VEVENT").find((e) => e.includes("Breakfast near JULI302"))!;
    expect(breakfast).toContain("DTSTART:20270108T230000Z");
    expect(breakfast).toContain("DTEND:20270108T233000Z");
    // bookings once, not their itinerary entries
    expect(ics.match(/SUMMARY:MU-580/g)).toHaveLength(1);
    expect(ics).toContain("DTSTART:20270111T031500Z");
    for (const line of ics.split("\r\n")) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
  });
  it("folds long lines at 75 octets without splitting characters", () => {
    const f = fold(`SUMMARY:${"서울".repeat(40)}`).split("\r\n");
    expect(f.length).toBeGreaterThan(1);
    expect(f.slice(1).every((l) => l.startsWith(" "))).toBe(true);
    expect(f.map((l, k) => (k ? l.slice(1) : l)).join("")).toBe(`SUMMARY:${"서울".repeat(40)}`);
  });
});

describe("day route links", () => {
  it("splits into overlapping parts", () => {
    expect(chunks([1, 2, 3, 4, 5, 6, 7, 8], 5)).toEqual([[1, 2, 3, 4, 5], [5, 6, 7, 8]]);
    expect(chunks([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13], 11)).toEqual([[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], [11, 12, 13]]);
    expect(chunks([1], 11)).toEqual([]);
  });
  it("Fri 1 Jan: one Google link with 6 waypoints, two Kakao links", () => {
    const fri = seoul().days.find((d) => d.date === "2027-01-01")!.plans[0];
    const g = dayRouteLinks(fri, googleDirections);
    expect(g).toHaveLength(1);
    expect(new URL(g[0]).searchParams.get("waypoints")?.split("|")).toHaveLength(6);
    expect(dayRouteLinks(fri, kakaoDirections)).toHaveLength(2);
  });
});

describe("PDF day maps (D94)", () => {
  it("map Plan A's located stops with their labels; Plan B is listed, not mapped", () => {
    const v = deriveTrip(buildSeeds()[0]);
    expect(mapStops(v.days[2]).map((p) => p.label)).toEqual(["1", "2", "3", "4", "5", "6"]);
    const d11 = v.days[10];
    expect(d11.plans.length).toBe(2);
    const a = d11.plans.find((p) => p.plan.isPrimary)!;
    expect(mapStops(d11)).toHaveLength(a.items.filter((i) => i.lat != null).length);
    expect(mapStops(d11).every((p) => !p.label.startsWith("B"))).toBe(true);
  });
});
