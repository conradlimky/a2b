// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it } from "vitest";
import { buildCityPack } from "@/city-packs/build";
import { seoul, seoulData } from "@/city-packs/seoul.fixture";
import type { CityPack, FareTables, RouteStep } from "@/city-packs/types";
import { LOCALE, messages } from "@/i18n";
import type { DirectionsId } from "@/providers/directions";
import type { RouteResult } from "@/providers/routing/types";
import type { Leg } from "./legs";
import { RoutePanel } from "./RoutePanel";

afterEach(cleanup);

const a = { name: "A", lat: 37.57, lng: 126.98 };
const b = { name: "B", lat: 37.51, lng: 127.1 };
const leg = (mode: Leg["mode"], route: Partial<RouteResult>, depart: number | null = null): Leg => ({
  fromId: "a", toId: "b", mode, depart,
  route: { seconds: 1200, meters: 12000, path: [], fare: null, steps: [], quality: "estimate", provider: "mock", ...route },
});
const show = (l: Leg, city: CityPack | null, currency = "KRW", app: DirectionsId = "kakao") =>
  render(
    <NextIntlClientProvider locale={LOCALE} messages={messages} timeZone="UTC">
      <RoutePanel id="p" leg={l} from={a} to={b} city={city} app={app} event={null} currency={currency} />
    </NextIntlClientProvider>,
  ).container;
const text = (...args: Parameters<typeof show>) => show(...args).textContent ?? "";

/** Seoul's facts with other fare tables: a second city for the wording. */
const cityWith = (fares: FareTables, over = {}) =>
  buildCityPack({ ...seoulData, id: "elsewhere", name: "Elsewhere", currency: "JPY", lines: {}, routesFrom: null, fares, ...over }, null);
const none: FareTables = { transit: null, taxi: null, cycle: null };

describe("route panel wording comes from the pack (D125)", () => {
  it("Seoul reads as before: the metro table, the taxi band in force, the public bike", () => {
    const transit = text(leg("transit", { fare: 1650 }), seoul);
    expect(transit).toContain("Not looked up on Kakao Map yet: time from the distance, as on the routes that are.");
    expect(transit).toContain("Fare from the Seoul Metro table: ₩1,650 for 12 km. ₩1,550 for the first 10 km, then ₩100 every 5 km.");
    expect(transit).toContain(seoulData.fares.transit!.note);
    cleanup();
    expect(text(leg("drive", { fare: 12700 }, 600), seoul)).toContain("Seoul standard taxi, day rate (04:00–22:00): ₩4,800 for the first 1.6 km, then ₩100 every 131 m.");
    cleanup();
    expect(text(leg("drive", { fare: 15000 }, 1350), seoul)).toContain("night rate (22:00–23:00 and 02:00–04:00): ₩5,800 for the first 1.6 km, then ₩120 every 131 m.");
    cleanup();
    expect(text(leg("drive", { fare: 17000 }, 30), seoul)).toContain("late rate (23:00–02:00): ₩6,700");
    cleanup();
    const bike = text(leg("cycle", { fare: 1000 }), seoul);
    expect(bike).toContain("Ttareungyi: ₩1,000 for each 1 h started. Seoul's public bike");
    expect(bike).toContain("Open in Kakao Map");
  });

  it("explains another city's tables: fare bands, a night surcharge in per cent, a bike with a source", () => {
    const src = { url: "https://example.org/fares", checked: "2026-12-30" };
    const city = cityWith({
      transit: { operator: "Metro", payment: "IC card", table: { kind: "bands", bands: [[6, 178], [11, 209]] }, note: "IC fare.", source: src },
      taxi: { operator: "City taxi", round: 100, bands: [{ label: "day", from: 300, to: 1320, flag: 500, flagM: 1000, stepM: 232, step: 100 }, { label: "night", from: 1320, to: 300, pct: 20 }], note: "Tolls are extra.", source: null },
      cycle: { name: "Bikes", firstMinutes: 30, firstFee: 165, everyMinutes: 10, fee: 99, note: "Standard bikes.", source: null },
    });
    const transit = show(leg("transit", { fare: 209, meters: 8000 }), city, "JPY", "google");
    expect(transit.textContent).toContain("Time from the distance, with a quarter of an hour for walking and waiting.");
    expect(transit.textContent).toContain("Fare from the Metro table: ¥209 for 8.0 km. ¥178 up to 6 km. IC fare. Source, read 30 Dec 2026");
    expect(transit.querySelector("[data-fare-basis] a")?.getAttribute("href")).toBe(src.url);
    expect(transit.textContent).toContain("Open in Google Maps");
    expect(transit.textContent).not.toMatch(/Kakao|Seoul/);
    cleanup();
    expect(text(leg("drive", { fare: 3000 }, 1400), city, "JPY")).toContain("City taxi, night rate (22:00–05:00): ¥600 for the first 1 km, then ¥120 every 232 m. Tolls are extra.");
    cleanup();
    expect(text(leg("cycle", { fare: 264 }), city, "JPY")).toContain("Bikes: ¥165 for the first 30 min, then ¥99 every 10 min. Standard bikes.");
    cleanup();
    const flat = cityWith({ ...none, transit: { operator: "Tram", payment: "Cash", table: { kind: "flat", fare: 230 }, note: "", source: null }, taxi: { operator: "Cab", round: 10, bands: [{ label: "all day", from: 0, to: 1440, flag: 700, flagM: 1200, stepM: 250, step: 90 }], note: "", source: null } });
    expect(text(leg("transit", { fare: 230 }), flat, "JPY")).toContain("Tram: ¥230 a ride, whatever the distance.");
    cleanup();
    expect(text(leg("drive", { fare: 1500 }), flat, "JPY")).toContain("Cab: ¥700 for the first 1.2 km, then ¥90 every 250 m.");
  });

  it("a mode with no table shows no fare, and never a zero", () => {
    for (const city of [cityWith(none), null, seoul]) {
      for (const mode of ["transit", "drive", "cycle"] as const) {
        const el = show(leg(mode, { fare: null }), city);
        expect(el.querySelector("[data-fare-basis]")).toBeNull();
        expect(el.textContent).not.toMatch(/[₩¥]|fare/i);
        expect(el.textContent).toContain("Time from the distance");
        cleanup();
      }
    }
    // along real streets there is nothing to say about the time either
    expect(show(leg("drive", { fare: null, quality: "routed" }), null).querySelector("[data-fare-basis]")).toBeNull();
  });

  it("names lines from the pack, a plain chip without one, and a train as a train", () => {
    const steps: RouteStep[] = [
      { kind: "subway", line: "S", from: "Gangnam", to: "Pangyo", minutes: 14, stops: 3 },
      { kind: "subway", line: "G", from: "X", to: "Y", minutes: 5, stops: 2 },
      { kind: "intercity", label: "KTX", from: "Seoul", to: "Busan", minutes: 150, mode: "train" },
      { kind: "intercity", label: "Express", from: "Seoul", to: "Sokcho", minutes: 140 },
    ];
    const known = leg("transit", { quality: "known", fare: 2850, steps });
    const el = show(known, seoul);
    const chips = [...el.querySelectorAll("ol li > span:first-child")].map((c) => [c.textContent, (c as HTMLElement).style.background]);
    expect(chips.map((c) => c[0])).toEqual(["Sinbundang", "Line G", "Train", "Bus"]);
    expect(chips[0][1]).toBe("rgb(212, 0, 59)");
    expect(chips[1][1]).toBe("rgb(102, 102, 102)");
    expect(el.textContent).toContain("Fastest route on Kakao Map");
    // a looked-up route's fare is its own, not the table's
    expect(el.querySelector("[data-fare-basis]")).toBeNull();
    cleanup();
    const plain = text(known, cityWith(none));
    expect(plain).toContain("Fastest route ·");
    expect(plain).not.toContain("Sinbundang");
  });
});
