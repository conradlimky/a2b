import { fixtureBackend } from "./fixture";
import { supabaseBackend } from "./supabase";
import type { Backend } from "./types";

export type {
  AuthApi,
  AuthUser,
  Backend,
  Profile,
  TripRepository,
} from "./types";
export { RepoError } from "./types";

/** NEXT_PUBLIC_DATA_SOURCE=fixture (default: in-browser demo data, no backend) | supabase. */
export function dataSource(): "fixture" | "supabase" {
  return process.env.NEXT_PUBLIC_DATA_SOURCE === "supabase"
    ? "supabase"
    : "fixture";
}

export const backend = (): Backend =>
  dataSource() === "supabase" ? supabaseBackend : fixtureBackend;
export const repository = () => backend().repo;
export const auth = () => backend().auth;
export const realtime = () => backend().realtime;
