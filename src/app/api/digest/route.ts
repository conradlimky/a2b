/**
 * Scheduled digest (M10): a scheduler (cron) POSTs here with `x-digest-secret` once an hour.
 * Makes due "Trip starts tomorrow" notifications and emails what people asked to get by email
 * (through the EmailSender provider: the mock until a mail service is chosen). Fixture mode
 * only reports which demo trips start tomorrow.
 */
import { timingSafeEqual } from "node:crypto";
import { startsTomorrow } from "@/domain/notifications";
import type { T } from "@/features/notifications/notification-text";
import { notificationKindsT } from "@/i18n";
import { providers } from "@/providers/registry";
import { buildSeeds } from "@/seed";
import { runDigest } from "@/server/digest";
import { digestStoreFromEnv } from "@/server/digest-supabase";

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
const t = notificationKindsT as unknown as T;

export async function POST(request: Request) {
  const secret = process.env.DIGEST_SECRET;
  if (!secret) return Response.json({ error: "The digest is not set up (DIGEST_SECRET)." }, { status: 503 });
  if (!same(request.headers.get("x-digest-secret") ?? "", secret)) return Response.json({ error: "Forbidden" }, { status: 403 });
  const store = digestStoreFromEnv();
  if (!store) {
    const now = Date.now();
    return Response.json({ status: "dry_run", startingTomorrow: buildSeeds().filter((b) => startsTomorrow(b, now)).map((b) => b.trip.title) });
  }
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? new URL(request.url).origin;
  return Response.json(await runDigest(store, providers().emailSender, t, appUrl));
}
