/**
 * Fixture backend: auth and trips in the browser, no server. Enforces the same rules as the
 * database's RLS (members see a trip; editors change it; owners delete it and manage people).
 */
import { targetExists } from "@/domain/item-ops";
import { applyChangeSet, buildNewTrip } from "@/domain/trip-ops";
import type { Member, Role, TripBundle } from "@/domain/types";
import {
  RepoError,
  type AuthApi,
  type AuthUser,
  type Backend,
  type TripRepository,
} from "../types";
import { defaultProfile, load, save, type FixtureState } from "./store";

const RANK: Record<Role, number> = { viewer: 1, editor: 2, owner: 3 };
const uuid = () => crypto.randomUUID();
const subs = new Set<(u: AuthUser | null) => void>();

function me(s: FixtureState): AuthUser {
  const u = s.users.find((x) => x.id === s.sessionUserId);
  if (!u) throw new RepoError("signed_out", "Sign in first.");
  return u;
}

function membership(b: TripBundle, userId: string): Member | undefined {
  return b.members.find((m) => m.userId === userId && m.status === "active");
}

/** The trip, if the signed-in user has at least `min` on it. Not-a-member looks like not-found. */
function tripFor(
  s: FixtureState,
  id: string,
  min: Role,
): { b: TripBundle; i: number } {
  const u = me(s);
  const i = s.trips.findIndex((t) => t.trip.id === id);
  const m = i >= 0 ? membership(s.trips[i], u.id) : undefined;
  if (!m)
    throw new RepoError(
      "not_found",
      "This trip doesn't exist or you don't have access.",
    );
  if (RANK[m.role] < RANK[min])
    throw new RepoError("forbidden", `Only ${min}s can do that.`);
  return { b: s.trips[i], i };
}

function write(s: FixtureState, i: number, b: TripBundle) {
  const trips = [...s.trips];
  trips[i] = b;
  save({ ...s, trips });
}

const notify = (s: FixtureState) => {
  const u = s.users.find((x) => x.id === s.sessionUserId) ?? null;
  subs.forEach((f) => f(u));
};

function signInAs(email: string, name?: string) {
  const s = load();
  let u = s.users.find(
    (x) => x.email.toLowerCase() === email.trim().toLowerCase(),
  );
  const next = { ...s };
  if (!u) {
    if (!name)
      throw new RepoError(
        "invalid",
        "No local account with that email. Create one first.",
      );
    u = { id: uuid(), email: email.trim().toLowerCase(), name: name.trim() };
    next.users = [...s.users, u];
    next.profiles = { ...s.profiles, [u.id]: defaultProfile(u) };
  }
  next.sessionUserId = u.id;
  save(next);
  notify(next);
}

const auth: AuthApi = {
  kind: "fixture",
  async getUser() {
    const s = load();
    return s.users.find((x) => x.id === s.sessionUserId) ?? null;
  },
  subscribe(cb) {
    subs.add(cb);
    return () => subs.delete(cb);
  },
  async signInWithPassword(email) {
    signInAs(email);
  },
  async signUp(email, _password, name) {
    signInAs(email, name || email.split("@")[0]);
    return { confirmEmail: false };
  },
  async sendMagicLink(email) {
    signInAs(email, email.split("@")[0]);
  },
  async completeRedirect() {},
  async signOut() {
    const s = { ...load(), sessionUserId: null };
    save(s);
    notify(s);
  },
  demoUsers() {
    return load().users;
  },
};

const repo: TripRepository = {
  source: "fixture",
  async listTrips() {
    const s = load();
    const u = me(s);
    return s.trips
      .filter((b) => membership(b, u.id))
      .map((b) => ({
        myRole: membership(b, u.id)!.role,
        id: b.trip.id,
        title: b.trip.title,
        destinationLabel: b.trip.destinationLabel,
        startDate: b.trip.startDate,
        endDate: b.trip.endDate,
        numDays: b.trip.numDays,
        // stops on each day's primary plan, as the trip hero counts them
        stopCount: b.items.filter(
          (i) =>
            i.type === "place" &&
            b.plans.some((p) => p.isPrimary && p.id === i.dayPlanId),
        ).length,
        memberCount: b.members.filter((m) => m.status === "active").length,
      }));
  },
  async getTrip(id) {
    try {
      return structuredClone(tripFor(load(), id, "viewer").b);
    } catch (e) {
      if (e instanceof RepoError && e.code === "not_found") return null;
      throw e;
    }
  },
  async createTrip(input) {
    const s = load();
    const u = me(s);
    const b = buildNewTrip(
      {
        ...input,
        owner: { userId: u.id, displayName: s.profiles[u.id]?.name ?? u.name },
      },
      uuid,
    );
    save({ ...s, trips: [...s.trips, b] });
    return b.trip.id;
  },
  async updateTrip(id, patch) {
    const s = load();
    const { b, i } = tripFor(s, id, "editor");
    if (patch.title !== undefined && !patch.title.trim())
      throw new RepoError("invalid", "A trip needs a name.");
    write(s, i, { ...b, trip: { ...b.trip, ...patch } });
  },
  async deleteTrip(id) {
    const s = load();
    tripFor(s, id, "owner");
    save({ ...s, trips: s.trips.filter((t) => t.trip.id !== id) });
  },
  async applyChanges(c) {
    const s = load();
    const { b, i } = tripFor(s, c.tripId, "editor");
    write(s, i, applyChangeSet(b, c));
  },
  async inviteMember(tripId, email, role) {
    const s = load();
    const { b, i } = tripFor(s, tripId, "owner");
    const addr = email.trim().toLowerCase();
    if (
      b.members.some(
        (m) =>
          m.inviteEmail === addr ||
          s.users.find((x) => x.id === m.userId)?.email === addr,
      )
    )
      throw new RepoError("invalid", `${addr} is already on this trip.`);
    // stays pending until the person accepts (invite links arrive in M7), as in the database
    const m: Member = {
      id: uuid(),
      tripId,
      userId: null,
      displayName: addr.split("@")[0],
      inviteEmail: addr,
      role,
      status: "pending",
    };
    write(s, i, { ...b, members: [...b.members, m] });
  },
  async removeMember(tripId, memberId) {
    const s = load();
    const { b, i } = tripFor(s, tripId, "owner");
    if (b.members.find((m) => m.id === memberId)?.role === "owner")
      throw new RepoError("invalid", "The owner can't be removed.");
    write(s, i, { ...b, members: b.members.filter((m) => m.id !== memberId) });
  },
  async addItem(item) {
    const s = load();
    const { b, i } = tripFor(s, item.tripId, "editor");
    const target = item.dayPlanId ? { dayPlanId: item.dayPlanId } : item.listId ? { listId: item.listId } : null;
    if (!target || !targetExists(b, target)) throw new RepoError("invalid", "That day or list isn't on this trip.");
    if (b.items.some((x) => x.id === item.id)) throw new RepoError("invalid", "That item already exists.");
    write(s, i, { ...b, items: [...b.items, item] });
  },
  async updateItem(tripId, itemId, patch) {
    const s = load();
    const { b, i } = tripFor(s, tripId, "editor");
    const item = b.items.find((x) => x.id === itemId);
    if (!item) throw new RepoError("not_found", "That item is gone.");
    const next = { ...item, ...patch };
    const target = next.dayPlanId ? { dayPlanId: next.dayPlanId } : next.listId ? { listId: next.listId } : null;
    if (!target || (next.dayPlanId && next.listId) || !targetExists(b, target)) throw new RepoError("invalid", "An item belongs to exactly one day or list.");
    write(s, i, { ...b, items: b.items.map((x) => (x.id === itemId ? next : x)) });
  },
  async deleteItem(tripId, itemId) {
    const s = load();
    const { b, i } = tripFor(s, tripId, "editor");
    write(s, i, { ...b, items: b.items.filter((x) => x.id !== itemId) });
  },
  async getProfile() {
    const s = load();
    const u = s.users.find((x) => x.id === s.sessionUserId);
    return u ? (s.profiles[u.id] ?? defaultProfile(u)) : null;
  },
  async updateProfile(patch) {
    const s = load();
    const u = me(s);
    const next: FixtureState = {
      ...s,
      profiles: {
        ...s.profiles,
        [u.id]: { ...(s.profiles[u.id] ?? defaultProfile(u)), ...patch },
      },
    };
    if (patch.name) {
      next.users = s.users.map((x) =>
        x.id === u.id ? { ...x, name: patch.name! } : x,
      );
      next.trips = s.trips.map((b) => ({
        ...b,
        members: b.members.map((m) =>
          m.userId === u.id ? { ...m, displayName: patch.name! } : m,
        ),
      }));
    }
    save(next);
    notify(next);
  },
};

export const fixtureBackend: Backend = { auth, repo };
