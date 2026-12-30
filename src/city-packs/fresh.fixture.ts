/**
 * Tests only: the city-pack modules as a page that has loaded nothing yet sees them, over a
 * made-up index (`vitest.setup.ts` loads Seoul into the shared copy). Import what you test with
 * `await import(...)` after calling this.
 */
import { vi } from "vitest";
import type * as Generated from "./generated";
import { seoulData } from "./seoul.fixture";
import type { CountryGuide, PackData, PackMeta } from "./types";

export const meta = (id: string, countryCode: string, lat: number, lng: number, radiusKm: number, currency = "JPY"): PackMeta => ({
  id, name: id, countryCode, center: { lat, lng }, radiusKm, timezone: "UTC", currency, areas: [], itineraries: [], landmarks: false,
});

/** Seoul's facts moved to another city, for tests that need a second pack. */
export const packFor = (m: PackMeta, over: Partial<PackData> = {}): PackData => ({ ...seoulData, id: m.id, name: m.name, countryCode: m.countryCode, center: m.center, radiusKm: m.radiusKm, currency: m.currency, holidays: { dates: {}, source: null }, routes: {}, ...over });

export const guide = (code: string, dates: Record<string, string>, mapApp: CountryGuide["mapApp"] = "google") =>
  ({ code, name: code, checked: "2026-12-30", mapApp, holidays: { dates, source: null }, apps: [] }) as unknown as CountryGuide;

export async function freshPacks(over: Partial<typeof Generated> = {}) {
  vi.resetModules();
  const real = await vi.importActual<typeof Generated>("@/city-packs/generated");
  vi.doMock("@/city-packs/generated", () => ({ ...real, ...over }));
  return import("@/city-packs");
}
