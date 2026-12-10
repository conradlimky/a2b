import { generateVAPIDKeys } from "web-push";
import { describe, expect, it } from "vitest";
import { DEFAULT_PREFS } from "@/domain/notifications";
import type { T } from "@/features/notifications/notification-text";
import { keyBytes } from "@/features/notifications/push-client";
import { notificationKindsT } from "@/i18n";
import { mockPushSender } from "@/providers/push/mock";
import { pushMessage, pushSenderFromEnv, runPush, testPush, type Device, type PendingPush, type PushStore } from "./push";

const t = notificationKindsT as unknown as T;
const dev = (userId: string, endpoint: string): Device => ({ userId, endpoint, p256dh: "p".repeat(40), auth: "a".repeat(16) });

function store(rows: PendingPush[], devices: Device[]) {
  let claimed = false;
  const forgotten: string[] = [];
  const s: PushStore = {
    // a second run finds nothing: rows are claimed once
    claim: async () => (claimed ? [] : ((claimed = true), rows)),
    devices: async (ids) => devices.filter((d) => ids.includes(d.userId)),
    forget: async (eps) => void forgotten.push(...eps),
  };
  return { s, forgotten };
}

const mention: PendingPush = { id: "n1", kind: "mention", tripId: "trip-1", userId: "ken", prefs: {}, payload: { actor: "Maya", trip: "Japan", body: "can you book this?", stop: "Fushimi Inari" } };

describe("web push (D96)", () => {
  it("sends each notification to its person's devices, once; follows push prefs; forgets gone devices", async () => {
    const off = { ...DEFAULT_PREFS, comment: { ...DEFAULT_PREFS.comment, push: false } };
    const comment: PendingPush = { ...mention, id: "n2", kind: "comment", userId: "priya", prefs: off };
    const noDevice: PendingPush = { ...mention, id: "n3", userId: "you" };
    const { s, forgotten } = store([mention, comment, noDevice], [dev("ken", "https://push.example/ken-phone"), dev("ken", "https://push.example/ken-gone"), dev("priya", "https://push.example/priya")]);
    const sender = mockPushSender();
    const r = await runPush(s, sender, t);
    expect(r).toEqual({ notifications: 3, sent: 1, skipped: 2, gone: 1, failed: 0 });
    expect(sender.sent).toHaveLength(1);
    expect(sender.sent[0].to.endpoint).toBe("https://push.example/ken-phone");
    expect(sender.sent[0].m).toEqual({ title: "Maya mentioned you on Japan", body: "Fushimi Inari: “can you book this?”", url: "/trips/trip-1", tag: "n1" });
    expect(forgotten).toEqual(["https://push.example/ken-gone"]);
    expect(await runPush(s, sender, t)).toMatchObject({ notifications: 0, sent: 0 });
  });

  it("a notification with no trip opens the app; a test goes to every device of one person", async () => {
    expect(pushMessage({ ...mention, tripId: null }, t).url).toBe("/");
    const { s } = store([], [dev("you", "https://push.example/a"), dev("you", "https://push.example/b"), dev("ken", "https://push.example/c")]);
    const sender = mockPushSender();
    expect(await testPush(s, sender, "you", { title: "x", body: "y", url: "/" })).toMatchObject({ sent: 2 });
  });

  it("push is off without VAPID keys; keys decode for the browser", () => {
    expect(pushSenderFromEnv({})).toBeNull();
    const k = generateVAPIDKeys();
    expect(pushSenderFromEnv({ NEXT_PUBLIC_VAPID_PUBLIC_KEY: k.publicKey, VAPID_PRIVATE_KEY: k.privateKey })?.name).toBe("web-push");
    expect(pushSenderFromEnv({ NEXT_PUBLIC_VAPID_PUBLIC_KEY: k.publicKey, VAPID_PRIVATE_KEY: k.privateKey, PUSH_PROVIDER: "mock" })?.name).toBe("mock");
    const bytes = keyBytes(k.publicKey);
    expect(bytes.length).toBe(65); // an uncompressed P-256 point
    expect(bytes[0]).toBe(4);
  });
});
