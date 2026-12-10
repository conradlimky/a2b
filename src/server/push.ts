/**
 * Sending web push (M21, D96): claim the notifications not yet pushed (one statement, so two runs
 * never send one twice), send each to the devices of its person if they want that kind by push,
 * and forget subscriptions the push service says are gone. Storage and sender are injected.
 */
import { readPrefs, wants, type AppNotification } from "@/domain/notifications";
import { notificationText, type T } from "@/features/notifications/notification-text";
import type { PushMessage, PushSender, PushTarget } from "@/providers/push/types";
import { mockPushSender } from "@/providers/push/mock";
import { webPushSender } from "@/providers/push/web";

export interface PendingPush extends Pick<AppNotification, "id" | "kind" | "payload" | "tripId"> {
  userId: string;
  prefs: unknown;
}

export interface Device extends PushTarget {
  userId: string;
}

export interface PushStore {
  /** marks recent unpushed notifications pushed and returns them */
  claim(): Promise<PendingPush[]>;
  devices(userIds: string[]): Promise<Device[]>;
  forget(endpoints: string[]): Promise<void>;
}

export interface PushRun {
  notifications: number;
  sent: number;
  /** wanted no push, or had no device */
  skipped: number;
  gone: number;
  failed: number;
}

/** What a notification says on a lock screen; opens its trip. */
export function pushMessage(n: Pick<AppNotification, "id" | "kind" | "payload" | "tripId">, t: T): PushMessage {
  const { title, detail } = notificationText(n, t);
  return { title, body: detail, url: n.tripId ? `/trips/${n.tripId}` : "/", tag: n.id };
}

async function deliver(sender: PushSender, devices: Device[], m: PushMessage, out: PushRun, gone: Set<string>) {
  for (const d of devices) {
    const r = await sender.send(d, m);
    if (r === "sent") out.sent++;
    else if (r === "gone") {
      out.gone++;
      gone.add(d.endpoint);
    } else out.failed++;
  }
}

export async function runPush(store: PushStore, sender: PushSender, t: T): Promise<PushRun> {
  const rows = await store.claim();
  const out: PushRun = { notifications: rows.length, sent: 0, skipped: 0, gone: 0, failed: 0 };
  const wanted = rows.filter((r) => wants(readPrefs(r.prefs), r.kind, "push"));
  out.skipped = rows.length - wanted.length;
  const devices = wanted.length ? await store.devices([...new Set(wanted.map((r) => r.userId))]) : [];
  const gone = new Set<string>();
  for (const r of wanted) {
    const mine = devices.filter((d) => d.userId === r.userId);
    if (!mine.length) out.skipped++;
    await deliver(sender, mine, pushMessage(r, t), out, gone);
  }
  if (gone.size) await store.forget([...gone]);
  return out;
}

/** "Send a test" from Settings: to every device of one person. */
export async function testPush(store: PushStore, sender: PushSender, userId: string, m: PushMessage): Promise<PushRun> {
  const out: PushRun = { notifications: 0, sent: 0, skipped: 0, gone: 0, failed: 0 };
  const gone = new Set<string>();
  await deliver(sender, await store.devices([userId]), m, out, gone);
  if (gone.size) await store.forget([...gone]);
  return out;
}

/** The sender from the environment: real web push with VAPID keys, else null (push is off). */
export function pushSenderFromEnv(env: Record<string, string | undefined> = process.env): PushSender | null {
  const publicKey = env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey) return null;
  if (env.PUSH_PROVIDER === "mock") return mockPushSender();
  const subject = env.VAPID_SUBJECT || env.NEXT_PUBLIC_APP_URL || "mailto:push@a2b.localhost";
  return webPushSender({ subject, publicKey, privateKey });
}
