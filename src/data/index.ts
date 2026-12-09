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
import type { Call } from "./offline/db";

/** While a write runs offline, repository calls are recorded for the outbox instead of sent. */
let recorder: Call[] | null = null;
const recordingRepo = (calls: Call[]) =>
  new Proxy({} as Backend["repo"], {
    get: (_t, method) => (...args: unknown[]) => {
      calls.push({ method: String(method), args: structuredClone(args) });
      return Promise.resolve(undefined);
    },
  });

/** Runs a write against a recorder and returns the calls it would have made. */
export async function recordCalls(write: () => Promise<unknown>): Promise<Call[]> {
  const calls: Call[] = [];
  recorder = calls;
  try {
    // the proxy captured by each repository() call keeps recording after this returns
    const done = write();
    recorder = null;
    await done;
  } finally {
    recorder = null;
  }
  return calls;
}

/** Sends one recorded call (outbox replay). */
export const sendCall = (c: Call) =>
  (backend().repo as unknown as Record<string, (...a: unknown[]) => Promise<unknown>>)[c.method](...c.args);

export const repository = () => (recorder ? recordingRepo(recorder) : backend().repo);
export const auth = () => backend().auth;
export const realtime = () => backend().realtime;
