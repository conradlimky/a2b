/** One fare calculator for every city (D125): what a pack's tables come to for a distance or a time. */
import type { CityFares, CycleFares, FareTables, TaxiFares, TaxiMeter, TransitTable } from "./types";

export function transitFare(table: TransitTable, km: number): number {
  if (table.kind === "flat") return table.fare;
  if (table.kind === "bands") return (table.bands.find(([upTo]) => km <= upTo) ?? table.bands[table.bands.length - 1])[1];
  let fare = table.base;
  let from = table.baseKm;
  for (const s of table.steps) {
    if (km <= from) break;
    fare += Math.ceil((Math.min(km, s.toKm ?? Infinity) - from) / s.everyKm) * s.add;
    from = s.toKm ?? Infinity;
  }
  return fare;
}

/** The meter in force when a ride leaves (midday when it has no time), with a "plus 20%" band worked out. */
export function taxiBand(taxi: TaxiFares, depart: number | null): TaxiMeter & { label: string } {
  const m = depart == null ? 720 : ((depart % 1440) + 1440) % 1440;
  const band = taxi.bands.find((b) => (b.from <= b.to ? b.from <= m && m < b.to : m >= b.from || m < b.to)) ?? taxi.bands[0];
  const first = taxi.bands[0] as TaxiMeter;
  if (!("pct" in band)) return band;
  const up = 1 + band.pct / 100;
  return { label: band.label, flag: first.flag * up, flagM: first.flagM, stepM: first.stepM, step: first.step * up };
}

/** The flag fall, then one step for each `stepM` metres started, to the nearest `round`. */
export function taxiFare(taxi: TaxiFares, km: number, depart: number | null): number {
  const b = taxiBand(taxi, depart);
  return Math.round((b.flag + Math.ceil(Math.max(0, km * 1000 - b.flagM) / b.stepM) * b.step) / taxi.round) * taxi.round;
}

export const cycleFare = (c: CycleFares, minutes: number) => c.firstFee + Math.ceil(Math.max(0, minutes - c.firstMinutes) / c.everyMinutes) * c.fee;

export function cityFares(tables: FareTables): CityFares {
  const { transit, taxi, cycle } = tables;
  return {
    tables,
    transit: transit ? (km) => transitFare(transit.table, km) : null,
    taxi: taxi ? (km, depart) => taxiFare(taxi, km, depart) : null,
    cycle: cycle ? (minutes) => cycleFare(cycle, minutes) : null,
  };
}
