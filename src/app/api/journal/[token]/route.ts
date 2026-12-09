/**
 * The public journal behind its link (M11): entries, photos (signed links, one hour), visited
 * stops and routes. No sign-in: the token is the permission. Supabase only; the demo reads the
 * journal in the browser.
 */
import { journalReaderFromEnv } from "@/server/journal-supabase";

export async function GET(_req: Request, ctx: RouteContext<"/api/journal/[token]">) {
  const { token } = await ctx.params;
  const read = journalReaderFromEnv();
  if (!read) return Response.json({ error: "The public journal needs the Supabase backend." }, { status: 503 });
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(token)) return Response.json({ error: "Not found" }, { status: 404 });
  const j = await read(token);
  if (!j) return Response.json({ error: "Not found" }, { status: 404 });
  return Response.json(j, { headers: { "cache-control": "private, no-store" } });
}
