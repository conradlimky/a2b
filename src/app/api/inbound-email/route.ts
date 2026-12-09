/**
 * Inbound-email webhook (M9). A mail service (Postmark, Resend, Mailgun… none wired yet: ask
 * first) POSTs JSON {to, from, subject, text} with the shared secret in `x-inbound-secret`.
 * With Supabase it stores the email and adds "Needs review" bookings; in fixture mode it only
 * reports what it read (the demo data lives in the browser).
 */
import { timingSafeEqual } from "node:crypto";
import { matchTrip } from "@/domain/email-import";
import { providers } from "@/providers/registry";
import { buildSeeds } from "@/seed";
import { MAX_EMAIL_CHARS, receiveEmail, type InboundMessage } from "@/server/inbound-email";
import { inboundStoreFromEnv } from "@/server/inbound-supabase";

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
const str = (v: unknown) => (typeof v === "string" ? v : "");

export async function POST(request: Request) {
  const secret = process.env.INBOUND_EMAIL_SECRET;
  if (!secret) return Response.json({ error: "Email import is not set up (INBOUND_EMAIL_SECRET)." }, { status: 503 });
  if (!same(request.headers.get("x-inbound-secret") ?? "", secret)) return Response.json({ error: "Forbidden" }, { status: 403 });
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Expected JSON {to, from, subject, text}." }, { status: 400 });
  }
  const m: InboundMessage = { to: str(body.to), from: str(body.from), subject: str(body.subject), text: str(body.text) };
  if (!m.to || !m.text) return Response.json({ error: "`to` and `text` are required." }, { status: 400 });
  if (m.text.length > MAX_EMAIL_CHARS * 2) return Response.json({ error: "Email too large." }, { status: 413 });

  const parser = providers().emailParser;
  const store = inboundStoreFromEnv();
  if (store) {
    const result = await receiveEmail(store, parser, m);
    // an unknown address is accepted and dropped, so the reply doesn't reveal which addresses exist
    return Response.json(result, { status: result.status === "unknown_address" ? 202 : 200 });
  }
  const parsed = await parser.parse(m.text, m.subject);
  const trips = buildSeeds().map((b) => b.trip);
  const match = parsed[0] ? matchTrip(parsed[0], trips, `${m.subject}\n${m.text}`) : null;
  return Response.json({ status: "dry_run", parsed, tripId: match?.tripId ?? null });
}
