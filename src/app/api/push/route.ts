/**
 * Web push (M21, D96). POST with the signed-in person's bearer token:
 *  - {}            sends every notification not yet pushed (the app calls this after a change
 *                  that may notify someone; the daily cron catches the rest)
 *  - {test: true}  sends "Push works" to the caller's own devices
 * Rate limited per person ('push' bucket). 503 until Supabase and the VAPID keys are set.
 */
import { createClient } from "@supabase/supabase-js";
import type { T } from "@/features/notifications/notification-text";
import { notificationKindsT } from "@/i18n";
import { supabaseLimiter } from "@/server/ai";
import { pushSenderFromEnv, runPush, testPush } from "@/server/push";
import { pushStoreFromEnv } from "@/server/push-supabase";

const t = notificationKindsT as unknown as T;

export async function POST(request: Request) {
  const store = pushStoreFromEnv();
  const sender = pushSenderFromEnv();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!store || !sender || !url || !key) return Response.json({ error: "Push isn't set up on this server." }, { status: 503 });
  const bearer = /^Bearer (.+)$/.exec(request.headers.get("authorization") ?? "")?.[1];
  if (!bearer) return Response.json({ error: "Sign in first." }, { status: 401 });
  let gate;
  try {
    gate = await supabaseLimiter(url, key, "push")(bearer);
  } catch {
    return Response.json({ error: "Sign in first." }, { status: 401 });
  }
  if (!gate.ok) return Response.json({ error: "rate_limited", retryAfter: gate.retryAfter }, { status: 429, headers: { "retry-after": String(gate.retryAfter) } });
  const body = (await request.json().catch(() => ({}))) as { test?: unknown };
  if (body?.test === true) {
    const { data } = await createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }).auth.getUser(bearer);
    if (!data.user) return Response.json({ error: "Sign in first." }, { status: 401 });
    return Response.json(await testPush(store, sender, data.user.id, { title: t("pushTestTitle"), body: t("pushTestBody"), url: "/settings#notifications", tag: "a2b-test" }));
  }
  return Response.json(await runPush(store, sender, t));
}
