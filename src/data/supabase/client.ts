/** The browser Supabase client and result helpers shared by the Supabase backend. */
import { createBrowserClient } from "@supabase/ssr";
import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js";
import { RepoError } from "../types";
import type { Database } from "./database.types";

export type DB = SupabaseClient<Database>;
let client: DB | null = null;

export function db(): DB {
  if (client) return client;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key)
    throw new RepoError(
      "invalid",
      "Supabase isn't configured: set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.local.",
    );
  // /auth/callback swaps the link's code for a session itself: a code works once
  return (client = createBrowserClient<Database>(url, key, { auth: { detectSessionInUrl: false } }));
}

export function fail(error: PostgrestError | null) {
  if (!error) return;
  const code =
    error.code === "42501"
      ? "forbidden"
      : error.code === "PGRST116"
        ? "not_found"
        : "invalid";
  throw new RepoError(code, error.message);
}
/** single value (may be null) */
export function check<T>(res: {
  data: T | null;
  error: PostgrestError | null;
}): T | null {
  fail(res.error);
  return res.data;
}
/** list of rows */
export function rows<T>(res: { data: T[] | null; error: PostgrestError | null }): T[] {
  fail(res.error);
  return res.data ?? [];
}
/** drop undefined fields, keeping the column types */
export const defined = <T extends object>(o: T): Partial<T> =>
  Object.fromEntries(
    Object.entries(o).filter(([, v]) => v !== undefined),
  ) as Partial<T>;

/** For reads: the restored session's user, without asking the auth server (RLS checks the token). */
export async function signedInId(): Promise<string> {
  const { data } = await db().auth.getSession();
  if (!data.session) throw new RepoError("signed_out", "Sign in first.");
  return data.session.user.id;
}

export async function userId(): Promise<string> {
  const { data } = await db().auth.getUser();
  if (!data.user) throw new RepoError("signed_out", "Sign in first.");
  return data.user.id;
}

