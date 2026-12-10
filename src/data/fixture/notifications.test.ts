import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { JAPAN_TRIP_ID } from "@/seed";
import { DEFAULT_PREFS } from "@/domain/notifications";
import { fixtureBackend } from ".";
import { setFixtureState } from "./store";

const { auth, repo } = fixtureBackend;
const as = (email: string) => auth.signInWithPassword(email, "");
const SEOUL = "5b38e009-0b96-47a3-98b2-7a05a96006e7";

beforeEach(() => setFixtureState(null));
afterEach(() => vi.useRealTimers());

describe("fixture notifications", () => {
  it("a comment mentions one person and tells the rest; prefs can turn a kind off; read marks stick", async () => {
    await as("priya@a2b.test");
    await repo.updateProfile({ notificationPrefs: { ...DEFAULT_PREFS, comment: { inApp: false, email: false, push: false } } });
    await as("maya@a2b.test");
    const t = (await repo.getTrip(JAPAN_TRIP_ID))!;
    const ken = t.members.find((m) => m.displayName === "Ken")!.id; // mentions hold member ids
    const item = t.items[0];
    await repo.addComment({ id: crypto.randomUUID(), tripId: JAPAN_TRIP_ID, itemId: item.id, dayId: null, authorId: (await auth.getUser())!.id, body: "@Ken can you book this?", mentions: [ken], createdAt: new Date().toISOString() });
    expect(await repo.listNotifications()).toEqual([]); // not to the author
    await as("ken@a2b.test");
    const [n] = await repo.listNotifications();
    expect(n).toMatchObject({ kind: "mention", tripId: JAPAN_TRIP_ID, readAt: null, payload: { actor: "Maya", stop: item.name } });
    await repo.markNotificationsRead([n.id]);
    expect((await repo.listNotifications())[0].readAt).not.toBeNull();
    await as("priya@a2b.test");
    expect(await repo.listNotifications()).toEqual([]); // comments turned off
  });

  it("the owner hears when someone joins", async () => {
    await as("maya@a2b.test");
    await repo.inviteMember(JAPAN_TRIP_ID, "nia@example.com", "viewer");
    const token = (await repo.getTrip(JAPAN_TRIP_ID))!.members.find((m) => m.inviteEmail === "nia@example.com")!.inviteToken!;
    await auth.signUp("nia@example.com", "", "Nia");
    await repo.acceptInvite(token);
    await as("maya@a2b.test");
    expect((await repo.listNotifications())[0]).toMatchObject({ kind: "joined", payload: { actor: "Nia" } });
    await repo.markNotificationsRead("all");
    expect((await repo.listNotifications()).every((x) => x.readAt)).toBe(true);
  });

  it("Trip starts tomorrow appears once, the day before in Seoul", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(Date.UTC(2026, 11, 24, 12))); // 24 Dec 21:00 KST
    await as("you@a2b.test");
    expect((await repo.listNotifications()).filter((x) => x.kind === "trip_soon")).toEqual([]);
    vi.setSystemTime(new Date(Date.UTC(2026, 11, 25, 1))); // 25 Dec 10:00 KST
    const soon = (await repo.listNotifications()).filter((x) => x.kind === "trip_soon");
    expect(soon).toHaveLength(1);
    expect(soon[0]).toMatchObject({ tripId: SEOUL, payload: { date: "2026-12-26" } });
    expect((await repo.listNotifications()).filter((x) => x.kind === "trip_soon")).toHaveLength(1);
  });

  it("a browser's push subscription is kept per person and moves to whoever saved it last (M21)", async () => {
    const sub = { endpoint: "https://push.example/abc", p256dh: "p".repeat(40), auth: "a".repeat(16) };
    await as("maya@a2b.test");
    await repo.savePushSubscription(sub);
    await expect(repo.savePushSubscription({ ...sub, endpoint: "http://insecure.example" })).rejects.toMatchObject({ code: "invalid" });
    await as("ken@a2b.test");
    await repo.savePushSubscription(sub);
    const { load } = await import("./store");
    expect(load().pushSubscriptions?.map((x) => x.endpoint)).toEqual(["https://push.example/abc"]);
    await as("maya@a2b.test");
    await repo.deletePushSubscription(sub.endpoint); // not Maya's any more: nothing happens
    expect(load().pushSubscriptions).toHaveLength(1);
    await as("ken@a2b.test");
    await repo.deletePushSubscription(sub.endpoint);
    expect(load().pushSubscriptions).toEqual([]);
  });
});
