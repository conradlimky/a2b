import type { TripBundle, TripSummary } from "@/domain/types";

/**
 * The only way UI code reads or writes trip data. M0 is read-only; mutations (with optimistic
 * updates and realtime) arrive with M1–M3 and are added here, implemented by both sources.
 */
export interface TripRepository {
  readonly source: "fixture" | "supabase";
  listTrips(): Promise<TripSummary[]>;
  getTrip(id: string): Promise<TripBundle | null>;
}
