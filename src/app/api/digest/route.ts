/**
 * Scheduled digest (M10, M21). Two ways in:
 *  - POST with `x-digest-secret: DIGEST_SECRET` (any scheduler, hourly is best)
 *  - GET with `Authorization: Bearer CRON_SECRET` (Vercel Cron sends this itself; see vercel.json)
 * Makes due "Trip starts tomorrow" notifications, emails what people asked to get by email
 * (through the EmailSender provider: the mock until a mail service is chosen), then sends
 * pending web push. Fixture mode only reports which demo trips start tomorrow.
 */
import { timingSafeEqual } from "node:crypto";
import { startsTomorrow } from "@/domain/notifications";
import type { T } from "@/features/notifications/notification-text";
import { notificationKindsT } from "@/i18n";
import { providers } from "@/providers/registry";
import { buildSeeds } from "@/seed";
import { runDigest } from "@/server/digest";
import { digestStoreFromEnv } from "@/server/digest-supabase";
import { pushSenderFromEnv, runPush } from "@/server/push";
import { pushStoreFromEnv } from "@/server/push-supabase";

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
const t = notificationKindsT as unknown as T;

async function run(request: Request) {
  const store = digestStoreFromEnv();
  if (!store) {
    const now = Date.now();
    return Response.json({ status: "dry_run", startingTomorrow: buildSeeds().filter((b) => startsTomorrow(b, now)).map((b) => b.trip.title) });
  }
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? new URL(request.url).origin;
  const digest = await runDigest(store, providers().emailSender, t, appUrl);
  const pushStore = pushStoreFromEnv();
  const sender = pushSenderFromEnv();
  const push = pushStore && sender ? await runPush(pushStore, sender, t) : null;
  return Response.json({ ...digest, push });
}

export async function POST(request: Request) {
  const secret = process.env.DIGEST_SECRET;
  if (!secret) return Response.json({ error: "The digest is not set up (DIGEST_SECRET)." }, { status: 503 });
  if (!same(request.headers.get("x-digest-secret") ?? "", secret)) return Response.json({ error: "Forbidden" }, { status: 403 });
  return run(request);
}

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return Response.json({ error: "The scheduled run is not set up (CRON_SECRET)." }, { status: 503 });
  if (!same(request.headers.get("authorization") ?? "", `Bearer ${secret}`)) return Response.json({ error: "Forbidden" }, { status: 403 });
  return run(request);
}
