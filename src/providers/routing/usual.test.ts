import { describe, expect, it } from "vitest";
import pack from "@/city-packs/data/seoul/pack.json";
import { haversineKm } from "@/lib/geo";
import { usualMinutes } from "./usual";

describe("usual public transport times", () => {
  const real = Object.entries(pack.routes as unknown as Record<string, [number]>).map(([key, [minutes]]) => {
    const [lat, lng, lat2, lng2] = key.split(/[>,]/).map(Number);
    return { km: haversineKm({ lat, lng }, { lat: lat2, lng: lng2 }), minutes };
  });
  const miss = (rows: typeof real) => rows.reduce((n, r) => n + Math.abs(usualMinutes("transit", r.km) - r.minutes), 0) / rows.length;
  it("are close to 64 real journeys: under 5 minutes out on short hops, under 10 overall", () => {
    expect(real).toHaveLength(64);
    expect(miss(real.filter((r) => r.km < 5))).toBeLessThan(5);
    expect(miss(real)).toBeLessThan(10);
  });
  it("never take longer than walking", () => {
    expect(usualMinutes("transit", 0.3)).toBe(usualMinutes("walk", 0.3));
  });
});
