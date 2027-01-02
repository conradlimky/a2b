/** Who may use a route that reads other sites: our own pages only, signed-in people when there are accounts, and not too often. */
import { createClient } from "@supabase/supabase-js";
import { take, type Bucket } from "@/domain/rate-limit";

/** a check that answers with the refusal, or null to go on */
export function ownPagesOnly(limit: { capacity: number; perSecond: number }) {
  const buckets = new Map<string, Bucket>();
  return async (request: Request): Promise<Response | null> => {
    // browsers say where a request comes from, and pages can't change it
    if (request.headers.get("sec-fetch-site") !== "same-origin") return Response.json({ error: "Only from A2B's own pages." }, { status: 403 });
    let who = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
    if (process.env.NEXT_PUBLIC_DATA_SOURCE === "supabase") {
      const bearer = /^Bearer (.+)$/.exec(request.headers.get("authorization") ?? "")?.[1];
      const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
      const user = bearer && url && key ? (await createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }).auth.getUser(bearer)).data.user : null;
      if (!user) return Response.json({ error: "Sign in first." }, { status: 401 });
      who = user.id;
    }
    if (buckets.size > 5000) buckets.clear();
    const gate = take(buckets.get(who), Date.now(), limit);
    buckets.set(who, gate.bucket);
    return gate.ok ? null : Response.json({ error: "rate_limited" }, { status: 429, headers: { "retry-after": String(gate.retryAfter) } });
  };
}
