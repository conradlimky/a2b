import { describe, expect, it } from "vitest";
import { seoul as seoulPack } from "@/city-packs/seoul.fixture";
import { SKY, skyColour } from "@/lib/sky";
import { sunTimes } from "@/lib/sun";
import { dayModel, diurnal, finding, flakeDensity, GRAPH_FROM, precipLevel, readout, seeded, tempExtremes, windChill } from "./day-graph";
import { eventAt, eventsOn, legTraffic, rushCount, rushWindows, spots } from "./traffic";

const sun = (date: string) => sunTimes(date, 37.5665, 126.978, "Asia/Seoul")!;
const day = (date: string, extra = {}) =>
  dayModel({ date, sun: sun(date), city: seoulPack, normal: { hi: 2, lo: -6 }, snowChance: 0.2, hours: null, stops: [], legs: [], ...extra });

describe("day graph (D66)", () => {
  it("sky colour follows the sun's altitude: indigo night, violet blue hour, rose at the horizon, pale blue midday", () => {
    expect(skyColour(-90)).toBe(SKY[0][1]);
    expect(skyColour(-12)).toBe("#272b74");
    expect(skyColour(-5)).toBe("#7b45a6");
    expect(skyColour(0)).toBe("#f0607a");
    expect(skyColour(14)).toBe("#c3e5f3");
    // in between two stops the colour is mixed, not snapped
    expect(skyColour(-1.25)).not.toBe(skyColour(0));
  });
  it("rush hours come from the sources' consensus (quorum 2 of 4)", () => {
    expect(rushWindows(seoulPack)).toEqual([[420, 540], [1020, 1200]]);
    expect(rushCount(seoulPack, 490)).toBe(4);
    expect(rushCount(seoulPack, 1030)).toBe(2);
    expect(rushCount(seoulPack, 600)).toBe(0);
    // fewer sources agreeing widens nothing at quorum 4
    expect(rushWindows(seoulPack, 4)).toEqual([[480, 510]]);
  });
  it("finds crowd events in a window, including yesterday's past midnight", () => {
    expect(eventsOn(seoulPack, "2026-12-31").map((e) => e.short)).toEqual(["Bell-ringing crowds"]);
    expect(eventAt(seoulPack, "2026-12-31", 1380)?.title).toBe("Bosingak bell-ringing");
    expect(eventAt(seoulPack, "2026-12-31", 1360)).toBeNull();
    const jan1 = eventsOn(seoulPack, "2027-01-01");
    expect(jan1.map((e) => [e.title, e.from, e.to])).toEqual([["Bosingak bell-ringing", 0, 20], ["New Year sunrise crowds", 360, 510]]);
    // the graph keeps only what falls on its axis
    expect(day("2027-01-01").events.map((e) => e.title)).toEqual(["New Year sunrise crowds"]);
  });
  it("a crowd event reaches only the days and legs near it", () => {
    const bosingak = { lat: 37.5703, lng: 126.9835 };
    const jamsil = { lat: 37.5133, lng: 127.1001 }; // 12 km away; the bell-ringing reaches 4 km
    expect(eventsOn(seoulPack, "2026-12-31", [jamsil])).toEqual([]);
    expect(eventsOn(seoulPack, "2026-12-31", [jamsil, bosingak]).map((e) => e.short)).toEqual(["Bell-ringing crowds"]);
    // the tail past midnight is as local as the event
    expect(eventsOn(seoulPack, "2027-01-01", [jamsil]).map((e) => e.title)).toEqual(["New Year sunrise crowds"]);
    expect(eventAt(seoulPack, "2026-12-31", 1380, [jamsil])).toBeNull();
    expect(legTraffic(seoulPack, "2026-12-31", 1380, bosingak).event?.title).toBe("Bosingak bell-ringing");
    expect(legTraffic(seoulPack, "2026-12-31", 1380, jamsil).event).toBeNull();
    // a day with nothing on the map keeps the whole city's events
    expect(spots([{ lat: null, lng: null }])).toEqual([]);
    expect(legTraffic(seoulPack, "2026-12-31", 1380).event?.title).toBe("Bosingak bell-ringing");
    expect(day("2026-12-31", { near: [jamsil] }).events).toEqual([]);
    expect(day("2026-12-31", { near: [bosingak] }).events).toHaveLength(1);
  });
  it("a pack with no rush sources never says rush hour", () => {
    const M = day("2026-12-31", { city: { ...seoulPack, rush: [] } });
    expect(M.rush).toEqual([]);
    expect(readout(M, "traffic", 490)).toEqual([]);
    expect(finding(M, "traffic")).toEqual([["fEvent", { title: "Bosingak bell-ringing", from: "22:50", to: "00:20" }]]);
    expect(legTraffic({ ...seoulPack, rush: [] }, "2026-12-31", 490).rush).toBe(false);
  });
  it("precipitation sets the flake density and level", () => {
    expect(flakeDensity(0)).toBe(0);
    expect(flakeDensity(0.01)).toBe(0);
    expect(flakeDensity(0.4)).toBeCloseTo(0.38);
    expect(flakeDensity(1)).toBeGreaterThan(flakeDensity(0.4));
    expect(flakeDensity(10)).toBe(1.4);
    expect([0, 0.1, 0.4, 2, 5].map(precipLevel)).toEqual(["none", "flurries", "light", "moderate", "heavy"]);
  });
  it("models a typical day: low just after sunrise, high mid-afternoon", () => {
    const M = day("2026-12-31");
    const x = tempExtremes(M)!;
    expect(Math.abs(x.min - (M.sun!.rise + 20))).toBeLessThanOrEqual(5);
    expect(x.max).toBe(870);
    expect(diurnal({ hi: 2, lo: -6 }, M.sun, 870)).toBeCloseTo(2);
    expect(windChill(-2, 20)).toBeLessThan(-6);
    expect(windChill(15, 20)).toBe(15);
  });
  it("reads out weather, temperature and traffic, and names the stop in progress", () => {
    const stops = [{ id: "a", label: "3", name: "Gyeongbokgung Palace", start: 780, end: 900 }];
    const legs = [{ depart: 1110, minutes: 30, mode: "transit", fromName: "Class" }];
    const M = day("2026-12-31", { stops, legs });
    expect(readout(M, "temp", 780)[0][0]).toMatch(/^temp/);
    expect(readout(M, "temp", 780).at(-1)).toEqual(["at", { label: "3", name: "Gyeongbokgung Palace" }]);
    expect(readout(M, "weather", 780).map((p) => p[0])).toEqual(["typicalSnow", "sunUp", "at"]);
    expect(readout(M, "traffic", 1110)).toEqual([["rush", { c: 3, n: 4 }], ["leaving", { name: "Class", mode: "transit" }]]);
    expect(readout(M, "traffic", 1380)[0][0]).toBe("event");
    const live = day("2026-12-31", { hours: Array.from({ length: 24 }, () => ({ t: -2, feels: -6, p: 0.4, snow: 0.3, cloud: 50 })) });
    expect(readout(live, "weather", 780)[0]).toEqual(["skyAnd", { sky: "partly", level: "light", kind: "snow", mm: "0.4" }]);
    expect(readout(live, "temp", 780)[0]).toEqual(["tempFeels", { t: "−2°", f: "−6°" }]);
  });
  it("weekends and holidays have no commuter rush; 31 Dec is a working day", () => {
    expect(day("2026-12-31").rush).toHaveLength(2);
    expect(day("2027-01-01").quiet).toEqual({ commute: false, why: "holiday", holiday: "New Year’s Day" });
    expect(day("2027-01-02").quiet?.why).toBe("weekend");
    expect(finding(day("2026-12-31"), "traffic")).toEqual([
      ["fRush", { windows: "07:00–09:00|17:00–20:00" }],
      ["fEvent", { title: "Bosingak bell-ringing", from: "22:50", to: "00:20" }],
    ]);
    expect(finding(day("2027-01-01"), "traffic")[0][0]).toBe("fNoRush");
  });
  it("seeds its randomness so a still frame redraws the same", () => {
    const a = seeded(7);
    const b = seeded(7);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
    expect(GRAPH_FROM).toBe(300);
  });
});
