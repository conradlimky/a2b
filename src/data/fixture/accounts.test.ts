import { describe, expect, it } from "vitest";
import { DEMO_USERS, JAPAN_TRIP_ID, SEOUL_TRIP_ID } from "@/seed";
import { realAccounts } from "./accounts";
import { defaultProfile, freshState } from "./store";

const [you, maya] = DEMO_USERS;
const owner = { name: "Sam Tan", email: "sam@example.com" };
const none = { demo: false, owner: null };
const ids = (s: ReturnType<typeof freshState>) => s.trips.map((b) => b.trip.id);

describe("accounts a build carries (D132)", () => {
  it("leaves the demo accounts alone in tests", () => {
    const s = freshState();
    expect(realAccounts(s, { demo: true, owner: null })).toBe(s);
  });

  it("gives the Seoul trip to its owner with everything in it, and keeps them signed in", () => {
    const s = { ...freshState(), sessionUserId: you.id };
    const before = structuredClone(s.trips.find((b) => b.trip.id === SEOUL_TRIP_ID)!);
    const next = realAccounts(s, { demo: false, owner });
    expect(next.users).toEqual([{ id: you.id, ...owner }]);
    expect(next.profiles[you.id].name).toBe(owner.name);
    expect(next.sessionUserId).toBe(you.id);
    expect(ids(next)).toEqual([SEOUL_TRIP_ID]);
    const after = next.trips[0];
    expect(after.members.map((m) => m.displayName)).toEqual([owner.name]);
    expect({ ...after, members: before.members }).toEqual(before);
    expect(realAccounts(next, { demo: false, owner })).toEqual(next);
  });

  it("joins an account the owner had already made with that address", () => {
    const s = freshState();
    const mine = { id: "11111111-1111-4111-8111-111111111111", ...owner };
    const seoul = s.trips[0];
    s.users.push(mine);
    s.profiles[mine.id] = defaultProfile(mine);
    s.trips.push({ ...seoul, trip: { ...seoul.trip, id: "mine" }, members: seoul.members.map((m) => ({ ...m, userId: mine.id })) });
    const next = realAccounts({ ...s, sessionUserId: mine.id }, { demo: false, owner });
    expect(next.users).toEqual([{ id: you.id, ...owner }]);
    expect(next.sessionUserId).toBe(you.id);
    expect(next.trips.map((b) => b.members[0].userId)).toEqual([you.id, you.id]);
  });

  it("takes all of them away where nobody owns a trip, and signs them out", () => {
    const s = freshState();
    s.trips = s.trips.filter((b) => b.trip.id === JAPAN_TRIP_ID);
    const next = realAccounts({ ...s, sessionUserId: maya.id }, none);
    expect(next).toMatchObject({ users: [], profiles: {}, trips: [], sessionUserId: null });
    expect(next.guides!.map((g) => [g.slug, g.authorName])).toEqual([["seoul-in-two-winter-days", "A2B"]]);
  });

  it("keeps a trip somebody made, with the account it belongs to", () => {
    const s = freshState();
    const japan = s.trips.find((b) => b.trip.id === JAPAN_TRIP_ID)!;
    s.trips = [japan, { ...japan, trip: { ...japan.trip, id: "own" }, members: japan.members.filter((m) => m.userId === maya.id) }];
    const next = realAccounts(s, none);
    expect(ids(next)).toEqual(["own"]);
    expect(next.users.map((u) => u.id)).toEqual([maya.id]);
  });
});
