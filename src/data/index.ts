import { fixtureRepository } from "./fixture";
import type { TripRepository } from "./types";

export type { TripRepository } from "./types";

/** NEXT_PUBLIC_DATA_SOURCE=fixture (default) | supabase. The Supabase repository lands in M1 with auth. */
export function dataSource(): "fixture" | "supabase" {
  return process.env.NEXT_PUBLIC_DATA_SOURCE === "supabase" ? "supabase" : "fixture";
}

export function repository(): TripRepository {
  if (dataSource() === "supabase" && typeof window !== "undefined")
    console.warn("A2B: the Supabase data source arrives in M1; using the in-memory seed for now.");
  return fixtureRepository;
}
