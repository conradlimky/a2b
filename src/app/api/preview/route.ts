/**
 * A product link's title and picture (D116). POST {url} → {title, image}, or 404 when the page
 * gives none. For our own pages only, and signed-in people when there are accounts.
 */
import { createClient } from "@supabase/supabase-js";
import { take, type Bucket } from "@/domain/rate-limit";
import { linkPreview } from "@/server/link-preview";

/** 20 links at once, then one every 3 s */
const LIMIT = { capacity: 20, perSecond: 1 / 3 };
const buckets = new Map<string, Bucket>();

export async function POST(request: Request) {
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
  const gate = take(buckets.get(who), Date.now(), LIMIT);
  buckets.set(who, gate.bucket);
  if (!gate.ok) return Response.json({ error: "rate_limited" }, { status: 429, headers: { "retry-after": String(gate.retryAfter) } });
  const body = (await request.json().catch(() => null)) as { url?: unknown } | null;
  const found = typeof body?.url === "string" ? await linkPreview(body.url) : null;
  return found ? Response.json(found) : Response.json({ error: "no preview" }, { status: 404 });
}
