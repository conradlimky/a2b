import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { seoulTaxiFare } from "@/city-packs/seoul.fixture";
import { decodePolyline } from "@/lib/polyline";

const A = { lat: 37.5665, lng: 126.978 };
const B = { lat: 37.5512, lng: 126.9882 };
const LINE = "_p~iF~ps|U_ulLnnqC_mqNvxq`@"; // the format's own example
const found = (snap = 5) => ({ code: "Ok", routes: [{ duration: 2214.1, distance: 2767.7, geometry: LINE }], waypoints: [{ distance: snap }, { distance: 5 }] });

/** a fresh module each time: it remembers answers and when it last asked */
const load = async () => (await import("./osrm")).osrmRouting;
const reply = (body: unknown, status = 200) => vi.fn(async (u: string) => (void u, new Response(JSON.stringify(body), { status })));

beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("street routes (OSRM)", () => {
  it("decodes a polyline", () => {
    expect(decodePolyline(LINE)).toEqual([[38.5, -120.2], [40.7, -120.95], [43.252, -126.453]]);
  });

  it("asks once per leg, then answers without waiting", async () => {
    const fetch = reply(found());
    vi.stubGlobal("fetch", fetch);
    const r = await load();
    const leg = { from: A, to: B, mode: "walk" as const };
    expect(r.now(leg).quality).toBe("estimate");
    const [x, y] = await Promise.all([r.route(leg), r.route(leg)]);
    expect(x).toMatchObject({ quality: "routed", seconds: 2214, meters: 2768, fare: 0 });
    expect(y).toEqual(x);
    expect(r.now(leg)).toEqual(x);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch.mock.calls[0][0]).toContain("/routed-foot/route/v1/driving/126.97800,37.56650;126.98820,37.55120?");
  });

  it("prices a taxi on the real distance", async () => {
    vi.stubGlobal("fetch", reply(found()));
    const got = await (await load()).route({ from: A, to: B, mode: "drive", departMinutes: 720 });
    expect(got?.fare).toBe(seoulTaxiFare(2.7677, 720));
  });

  it("leaves a second between requests", async () => {
    const fetch = reply(found());
    vi.stubGlobal("fetch", fetch);
    const r = await load();
    const both = Promise.all([r.route({ from: A, to: B, mode: "walk" }), r.route({ from: B, to: A, mode: "walk" })]);
    await vi.advanceTimersByTimeAsync(900);
    expect(fetch).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(300);
    expect(fetch).toHaveBeenCalledTimes(2);
    await both;
  });

  it("keeps the estimate for public transport, far-off streets and distances nobody walks", async () => {
    const fetch = reply(found(900));
    vi.stubGlobal("fetch", fetch);
    const r = await load();
    expect((await r.route({ from: A, to: B, mode: "transit" }))?.quality).toBe("estimate");
    expect((await r.route({ from: A, to: { lat: 35.68, lng: 139.76 }, mode: "walk" }))?.quality).toBe("estimate");
    // two stops at one address
    expect((await r.route({ from: A, to: A, mode: "transit" }))?.quality).toBe("estimate");
    await r.matrix([A, A, A], "transit");
    expect(fetch).not.toHaveBeenCalled();
    const far = await r.route({ from: A, to: B, mode: "walk" });
    expect(far?.quality).toBe("estimate");
    expect(far?.retry).toBeUndefined();
  });

  it("falls back at once when the server can't be reached, and tries again after a minute", async () => {
    const down = vi.fn(async () => Promise.reject(new TypeError("offline")));
    vi.stubGlobal("fetch", down);
    const r = await load();
    for (const to of [B, { lat: 37.56, lng: 126.99 }]) expect(await r.route({ from: A, to, mode: "walk" })).toMatchObject({ quality: "estimate", retry: true });
    expect(down).toHaveBeenCalledTimes(1);
    vi.stubGlobal("fetch", reply(found()));
    await vi.advanceTimersByTimeAsync(61_000);
    expect((await r.route({ from: A, to: B, mode: "walk" }))?.quality).toBe("routed");
  });

  it("fills the optimiser's table, with estimates for pairs it has no way between", async () => {
    vi.stubGlobal("fetch", reply({ code: "Ok", durations: [[0, 100], [null, 0]] }));
    const m = await (await load()).matrix([A, B], "walk");
    expect(m[0]).toEqual([0, 100]);
    expect(m[1][0]).toBeGreaterThan(1000);
  });
});
