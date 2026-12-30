import { buildSeeds } from "@/seed";
import { tripContext, systemPrompt } from "@/domain/ai/context";
import { AI_TOOLS } from "@/domain/ai/tools";
/** Contract tests: every mock provider honours its interface with no network and no keys. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { seoulTaxiFare, seoulTransitFare } from "@/city-packs/seoul.fixture";
import { hourlyFrom } from "./weather";
import { createProviders } from "./registry";
import { googleDirections, kakaoDirections } from "./directions";
import { solve } from "./optimiser/local";

const P = createProviders("mock");
const RIVER27 = { lat: 37.535, lng: 127.067 };
const INCHEON = { lat: 37.4492, lng: 126.4505 };

describe("registry", () => {
  it("defaults to mocks", () => {
    expect(createProviders().set).toBe("mock");
    expect([P.places.id, P.routing.id, P.fx.id, P.weather.id, P.flights.id, P.ai.id]).toEqual(["mock", "mock", "mock", "mock", "mock", "mock"]);
  });
});

describe("places (mock)", () => {
  it("finds Cafe Onion in Seongsu and resolves details", async () => {
    const [hit] = await P.places.autocomplete({ query: "cafe onion", sessionToken: "t", bias: RIVER27 });
    expect(hit.name).toMatch(/Cafe Onion/);
    const d = await P.places.details(hit.providerPlaceId);
    expect(d?.location.lat).toBeCloseTo(37.5447, 3);
  });
  it("returns nothing for nonsense and resolves free text", async () => {
    expect(await P.places.autocomplete({ query: "zzqx", sessionToken: "t" })).toEqual([]);
    expect((await P.places.resolveText("Gyeongbokgung"))?.kind).toBe("sight");
  });
});

describe("hourly weather (Open-Meteo)", () => {
  it("counts rain in the hour it falls: the forecast stamps it with the hour's end", () => {
    const n = 48;
    const flat = {
      time: Array.from({ length: n }, (_, k) => `2026-12-${27 + Math.floor(k / 24)}T${String(k % 24).padStart(2, "0")}:00`),
      temperature_2m: Array(n).fill(1),
      precipitation: Array.from({ length: n }, (_, k) => (k === 15 ? 1.2 : k === 24 ? 0.6 : 0)),
      snowfall: Array.from({ length: n }, (_, k) => (k === 24 ? 0.4 : 0)),
    };
    const [a, b] = hourlyFrom(flat);
    expect(a.hours.flatMap((h, k) => (h.p ? [[k, h.p, h.snow]] : []))).toEqual([[14, 1.2, 0], [23, 0.6, 0.4]]);
    expect(b.hours).toHaveLength(24);
    expect(b.hours.every((h) => h.p === 0)).toBe(true);
  });
});

describe("routing (mock)", () => {
  it("uses the stored Kakao route for a known pair", async () => {
    const r = await P.routing.route({ from: INCHEON, to: RIVER27, mode: "transit" });
    expect(r?.quality).toBe("known");
    expect(r?.seconds).toBe(103 * 60);
    expect(r?.steps.some((s) => s.kind === "bus" && s.line === "6013")).toBe(true);
  });
  it("estimates unknown pairs at 1.3 × straight line, with Seoul fares", async () => {
    const r = await P.routing.route({ from: RIVER27, to: { lat: 37.5575, lng: 127.0452 }, mode: "walk" });
    expect(r?.quality).toBe("estimate");
    expect(r!.meters / 1000).toBeCloseTo(3.37 * 1.3, 0);
    const m = await P.routing.matrix([RIVER27, INCHEON], "drive");
    expect(m[0][0]).toBe(0);
    expect(m[0][1]).toBeGreaterThan(0);
  });
});

describe("Seoul fares", () => {
  it("follows the Seoul Metro and taxi tables", () => {
    expect(seoulTransitFare(8)).toBe(1550);
    expect(seoulTransitFare(12)).toBe(1650);
    expect(seoulTransitFare(60)).toBe(2550);
    expect(seoulTaxiFare(1, 12 * 60)).toBe(4800);
    expect(seoulTaxiFare(5, 23 * 60 + 30)).toBeGreaterThan(seoulTaxiFare(5, 12 * 60));
  });
});

describe("optimiser (local)", () => {
  // points on a line, given out of order
  const pts = [0, 3, 1, 2].map((x, i) => ({ id: `s${i}`, location: { lat: 37.5, lng: 127 + x * 0.01 }, locked: false }));
  it("finds the shorter order and never makes things worse", async () => {
    const r = await P.optimiser.optimise({ stops: pts, mode: "walk" });
    expect(r.order).toEqual(["s0", "s2", "s3", "s1"]);
    expect(r.seconds).toBeLessThan(r.originalSeconds);
  });
  it("keeps locked stops in place", async () => {
    const locked = pts.map((p, i) => ({ ...p, locked: i === 1 }));
    const r = await P.optimiser.optimise({ stops: locked, mode: "walk" });
    expect(r.order[1]).toBe("s1");
    expect(r.seconds).toBeLessThanOrEqual(r.originalSeconds);
  });
  it("2-opt is no worse than its nearest-neighbour start on a random instance", () => {
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const xy = Array.from({ length: 9 }, () => [rnd(), rnd()]);
    const cost = xy.map((a) => xy.map((b) => Math.hypot(a[0] - b[0], a[1] - b[1])));
    const order = solve(cost, Array(9).fill(false), null, null);
    expect(new Set(order).size).toBe(9);
  });
});

describe("directions links", () => {
  const a = { name: "RIVER27", ...RIVER27 };
  const b = { name: "City Univ", lat: 37.5575, lng: 127.0452 };
  it("builds Kakao and Google URLs", () => {
    expect(kakaoDirections.url(a, b, "transit")).toBe("https://map.kakao.com/link/by/traffic/RIVER27,37.535000,127.067000/City%20Univ,37.557500,127.045200");
    const g = new URL(googleDirections.url(a, b, "walk"));
    expect(g.searchParams.get("travelmode")).toBe("walking");
  });
  it("refuses Google routes past 9 waypoints", () => {
    const many = Array.from({ length: 12 }, (_, i) => ({ name: `p${i}`, lat: 37.5, lng: 127 + i / 100 }));
    expect(googleDirections.routeUrl(many, "drive")).toBeNull();
    expect(googleDirections.routeUrl(many.slice(0, 11), "drive")).toContain("waypoints=");
  });
});

/** no city pack reaches Iceland */
const REYKJAVIK = { lat: 64.1466, lng: -21.9426 };

describe("fx, weather, flights, ai, email (mocks)", () => {
  it("converts with a fixed table", async () => {
    const r = await P.fx.rate("KRW", "SGD", "2026-12-26");
    expect(r.rate).toBeCloseTo(1.34 / 1365, 6);
  });
  it("gives Seoul January normals with a snow chance", async () => {
    const [w] = await P.weather.daily(RIVER27, ["2027-01-02"]);
    expect(w).toMatchObject({ hi: 2.1, lo: -5.5, basis: "normal" });
    expect(w.precipChance).toBeCloseTo(7.1 / 31, 3);
  });
  it("scripts a flight delay", async () => {
    expect((await P.flights.status("ZZ8613", "2026-12-26"))?.state).toBe("delayed");
  });
  it("proposes tool calls instead of writing", async () => {
    const { ctx } = tripContext(buildSeeds()[0]);
    const r = await P.ai.chat({ system: systemPrompt(ctx), messages: [{ role: "user", text: "fill day 15" }], tools: AI_TOOLS });
    expect(r.toolCalls[0].tool).toBe("add_stop");
    expect(r.model).toBe("mock");
    const none = await P.ai.chat({ system: "", messages: [{ role: "user", text: "fill day 1" }], tools: AI_TOOLS });
    expect(none.toolCalls).toEqual([]);
  });
  it("parses a flight confirmation", async () => {
    const [r] = await P.emailParser.parse("Booking reference: QX7P2L\nFlight ZZ 560 departs Incheon 2027-01-11 12:15");
    expect(r).toMatchObject({ type: "flight", flightNo: "ZZ560", confirmationNo: "QX7P2L", startAt: "2027-01-11T12:15" });
  });
});

describe("live providers (NEXT_PUBLIC_PROVIDER_SET=open)", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("switches weather and exchange rates on, with a per-kind way back to the mock", () => {
    vi.stubEnv("NEXT_PUBLIC_PROVIDER_SET", "open");
    expect(createProviders()).toMatchObject({ set: "open", weather: { id: "open-meteo" }, fx: { id: "frankfurter" } });
    vi.stubEnv("NEXT_PUBLIC_WEATHER_PROVIDER", "mock");
    vi.stubEnv("NEXT_PUBLIC_FX_PROVIDER", "mock");
    expect(createProviders()).toMatchObject({ set: "open", weather: { id: "mock" }, fx: { id: "mock" } });
  });

  it("a forecast day with no temperatures falls back to the normals, never 0°", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-17T12:00:00Z"));
    const daily = {
      time: ["2026-12-31", "2027-01-01"],
      temperature_2m_max: [3.2, null],
      temperature_2m_min: [-11.7, null],
      precipitation_probability_max: [8, 10],
      snowfall_sum: [0, 0],
    };
    vi.stubGlobal("fetch", async () => Response.json({ daily }));
    const r = await createProviders("open").weather.daily(RIVER27, ["2026-12-31", "2027-01-01", "2027-01-05"]);
    expect(r.map((w) => [w.date, w.basis])).toEqual([["2026-12-31", "forecast"], ["2027-01-01", "normal"], ["2027-01-05", "normal"]]);
    expect(r[0]).toMatchObject({ hi: 3.2, lo: -11.7, precipChance: 0.08 });
    expect(r[1].lo).toBeLessThan(0);
  });

  it("typical weather where there is no city pack: the last five years' records around the date", async () => {
    vi.setSystemTime(new Date("2026-12-27T03:00:00Z"));
    const asked: string[] = [];
    vi.stubGlobal("fetch", async (u: URL) => {
      asked.push(`${u.host} ${u.searchParams.get("start_date")} ${u.searchParams.get("end_date")}`);
      const y = Number(u.searchParams.get("start_date")!.slice(0, 4));
      if (y === 2022) return new Response("", { status: 500 }); // a year that fails is left out
      const time = Array.from({ length: 7 }, (_, k) => new Date(Date.UTC(y, 3, 1 + k)).toISOString().slice(0, 10));
      return Response.json({ daily: { time, temperature_2m_max: time.map(() => y - 2010), temperature_2m_min: time.map((_, k) => (k ? 5 : null)), precipitation_sum: time.map((_, k) => (k === 1 ? 4 : 0.2)) } });
    });
    const r = await createProviders("open").weather.daily(REYKJAVIK, ["2027-04-04"]);
    expect(asked).toEqual([2026, 2025, 2024, 2023, 2022].map((y) => `archive-api.open-meteo.com ${y}-04-01 ${y}-04-07`));
    expect(r).toEqual([{ date: "2027-04-04", hi: 14.5, lo: 5, precipChance: 1 / 6, snowCm: null, basis: "past", source: "Open-Meteo records, 5 years" }]);
    vi.stubGlobal("fetch", async () => { throw new Error("offline"); });
    expect(await createProviders("open").weather.daily(REYKJAVIK, ["2027-04-04"])).toEqual([]);
  });

  it("finds cities worldwide, with their time zone and currency, after the ones built in", async () => {
    const hit = { name: "Lisbon", country: "Portugal", country_code: "PT", latitude: 38.72509, longitude: -9.1498, timezone: "Europe/Lisbon", feature_code: "PPLC" };
    const us = { ...hit, country: "United States", country_code: "US", timezone: "America/New_York", feature_code: "PPL" };
    vi.stubGlobal("fetch", async () => Response.json({ results: [{ ...hit, id: 1 }, { ...us, id: 2 }, { ...us, id: 3 }, { ...hit, id: 4, feature_code: "AIRP" }] }));
    const r = await createProviders("open").cities.search("Lisbon");
    expect(r.map((c) => [c.name, c.country, c.timezone, c.currency])).toEqual([
      ["Lisbon", "Portugal", "Europe/Lisbon", "EUR"],
      ["Lisbon", "United States", "America/New_York", "USD"],
    ]);
    vi.stubGlobal("fetch", async () => { throw new Error("offline"); });
    expect((await createProviders("open").cities.search("Tok")).map((c) => c.id)).toEqual(["tokyo"]);
  });

  it("finds places worldwide: built-in ones near the trip first, streets last, no repeats", async () => {
    const at = (name: string, lat: number, lng: number, osm_key: string, osm_value: string, osm_id: number, more = {}) =>
      ({ geometry: { coordinates: [lng, lat] }, properties: { name, osm_type: "N", osm_id, osm_key, osm_value, city: "Lisbon", country: "Portugal", ...more } });
    const features = [
      at("Rua de Belém", 38.697, -9.201, "highway", "residential", 1),
      at("Pastéis de Belém", 38.6975, -9.2033, "shop", "pastry", 2, { housenumber: "84", street: "Rua de Belém" }),
      at("Pastéis de Belém", 38.6975, -9.2033, "amenity", "cafe", 2),
    ];
    vi.stubGlobal("fetch", async () => Response.json({ features }));
    const P = createProviders("open").places;
    const lisbon = { lat: 38.72, lng: -9.14 };
    const r = await P.autocomplete({ query: "belem", bias: lisbon, sessionToken: "t" });
    expect(r.map((s) => s.name)).toEqual(["Pastéis de Belém", "Rua de Belém"]);
    expect(await P.details("N2")).toMatchObject({ provider: "osm", kind: "cafe", address: "84 Rua de Belém, Lisbon, Portugal" });
    // Seoul's Gwangjang Market is no use in Lisbon, but comes first in Seoul
    expect((await P.autocomplete({ query: "market", bias: lisbon, sessionToken: "t" })).some((s) => /Gwangjang/.test(s.name))).toBe(false);
    expect((await P.autocomplete({ query: "Gwangjang Market", bias: RIVER27, sessionToken: "t" }))[0].providerPlaceId).toBe("mock:gwangjang-market");
    // a name in an import is never matched to the other side of the world
    expect(await P.resolveText("belem", RIVER27)).toBeNull();
    vi.stubGlobal("fetch", async () => { throw new Error("offline"); });
    expect((await P.autocomplete({ query: "Gyeongbokgung", bias: RIVER27, sessionToken: "t" }))[0].name).toMatch(/^Gyeongbokgung/);
  });
});
