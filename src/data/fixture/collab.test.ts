import { beforeEach, describe, expect, it } from "vitest";
import { JAPAN_TRIP_ID } from "@/seed";
import { RepoError } from "../types";
import { fixtureBackend } from ".";
import { setFixtureState } from "./store";

const { auth, repo } = fixtureBackend;
const as = (email: string) => auth.signInWithPassword(email, "");
const code = async (p: Promise<unknown>) => {
  try {
    await p;
    return "ok";
  } catch (e) {
    return e instanceof RepoError ? e.code : String(e);
  }
};
const trip = async () => (await repo.getTrip(JAPAN_TRIP_ID))!;
const member = async (name: string) => (await trip()).members.find((m) => m.displayName === name)!;

beforeEach(() => setFixtureState(null));

describe("fixture collaboration", () => {
  it("owner changes roles and hands the trip over; editors can't change roles", async () => {
    await as("ken@a2b.test");
    expect(await code(repo.setMemberRole(JAPAN_TRIP_ID, (await member("Priya")).id, "editor"))).toBe("forbidden");
    await as("maya@a2b.test");
    await repo.setMemberRole(JAPAN_TRIP_ID, (await member("Priya")).id, "editor");
    expect((await member("Priya")).role).toBe("editor");
    expect(await code(repo.leaveTrip(JAPAN_TRIP_ID))).toBe("forbidden");
    await repo.transferOwnership(JAPAN_TRIP_ID, (await member("Ken")).id);
    expect((await trip()).members.filter((m) => m.role === "owner").map((m) => m.displayName)).toEqual(["Ken"]);
    expect((await member("Maya")).role).toBe("editor");
    await repo.leaveTrip(JAPAN_TRIP_ID);
    expect(await code(repo.getTrip(JAPAN_TRIP_ID))).toBe("ok");
    expect(await repo.getTrip(JAPAN_TRIP_ID).catch(() => null)).toBeNull();
  });

  it("an invite link works once, for the invited email only", async () => {
    await as("maya@a2b.test");
    await repo.inviteMember(JAPAN_TRIP_ID, "nia@example.com", "viewer");
    const token = (await trip()).members.find((m) => m.inviteEmail === "nia@example.com")!.inviteToken!;
    expect(await repo.invitePreview(token)).toMatchObject({ title: expect.stringContaining("Japan"), role: "viewer", owner: "Maya" });
    await auth.signUp("someone@example.com", "", "Sam");
    expect(await code(repo.acceptInvite(token))).toBe("forbidden");
    await auth.signUp("nia@example.com", "", "Nia");
    expect(await repo.acceptInvite(token)).toBe(JAPAN_TRIP_ID);
    expect((await member("Nia")).status).toBe("active");
    expect(await repo.invitePreview(token)).toBeNull();
    expect(await code(repo.acceptInvite(token))).toBe("not_found");
  });

  it("viewers comment; only the author or the owner deletes; activity records who did what", async () => {
    await as("priya@a2b.test");
    const b = await trip();
    const me = (await auth.getUser())!;
    const ken = b.members.find((m) => m.displayName === "Ken")!;
    const c = { id: crypto.randomUUID(), tripId: JAPAN_TRIP_ID, itemId: b.items[0].id, dayId: null, authorId: me.id, body: "@Ken can we go early?", mentions: [ken.id], createdAt: new Date().toISOString() };
    await repo.addComment(c);
    expect(await code(repo.addComment({ ...c, id: crypto.randomUUID(), authorId: ken.userId! }))).toBe("forbidden");
    await repo.updateComment(JAPAN_TRIP_ID, c.id, { body: "@Ken can we go early?!", mentions: [ken.id] });
    expect((await trip()).comments[0]).toMatchObject({ body: "@Ken can we go early?!", authorId: me.id, createdAt: c.createdAt });
    await as("ken@a2b.test");
    expect(await code(repo.updateComment(JAPAN_TRIP_ID, c.id, { body: "No", mentions: [] }))).toBe("forbidden");
    expect(await code(repo.deleteComment(JAPAN_TRIP_ID, c.id))).toBe("forbidden");
    await repo.updateItem(JAPAN_TRIP_ID, b.items[0].id, { name: "Renamed stop" });
    const log = await repo.listActivity(JAPAN_TRIP_ID);
    expect(log[0]).toMatchObject({ verb: "update", entity: "items", label: "Renamed stop", fields: ["name"], actorId: ken.userId });
    expect(log[1]).toMatchObject({ verb: "update", entity: "comments", label: "@Ken can we go early?!" });
    expect(log[2]).toMatchObject({ verb: "insert", entity: "comments", label: "@Ken can we go early?" });
    await as("maya@a2b.test");
    await repo.deleteComment(JAPAN_TRIP_ID, c.id);
    expect((await trip()).comments).toEqual([]);
  });

  it("a share link shows a redacted copy to anyone, until it is turned off", async () => {
    await as("ken@a2b.test");
    expect(await code(repo.setSharing(JAPAN_TRIP_ID, true))).toBe("forbidden");
    await as("maya@a2b.test");
    const token = (await repo.setSharing(JAPAN_TRIP_ID, true))!;
    expect(token).toMatch(/^[\w-]{22}$/);
    await auth.signOut();
    const shared = (await repo.getSharedTrip(token))!;
    expect(shared.trip.title).toContain("Japan");
    expect(shared.members.every((m) => m.inviteEmail == null && m.userId == null)).toBe(true);
    expect(shared.reservations.every((r) => !r.confirmationNo && r.cost == null)).toBe(true);
    expect(shared.expenses).toEqual([]);
    await as("maya@a2b.test");
    await repo.setSharing(JAPAN_TRIP_ID, false);
    expect(await repo.getSharedTrip(token)).toBeNull();
  });
});
