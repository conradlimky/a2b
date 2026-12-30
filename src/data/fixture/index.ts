/**
 * Fixture backend: auth and trips in the browser, no server. Enforces the same rules as the
 * database's RLS (members see a trip; editors change it; owners delete it and manage people).
 */
import { readPrefs } from "@/domain/notifications";
import { targetExists } from "@/domain/item-ops";
import { applyChangeSet, buildNewTrip } from "@/domain/trip-ops";
import type { Member } from "@/domain/types";
import {
  RepoError,
  type AuthApi,
  type AuthUser,
  type Backend,
  type TripRepository,
} from "../types";
import { me, membership, tripFor, write } from "./access";
import { plannerMethods } from "./planner";
import { tripLogMethods } from "./triplog";
import { collabMethods } from "./collab";
import { budgetMethods } from "./budget";
import { checklistMethods } from "./checklists";
import { notificationMethods } from "./notifications";
import { guideMethods } from "./guides";
import { journalMethods } from "./journal";
import { fixtureRealtime } from "./realtime";
import { isOnline, OfflineError } from "../offline/network";
import { defaultProfile, load, save, type FixtureState } from "./store";

const uuid = () => crypto.randomUUID();
const subs = new Set<(u: AuthUser | null) => void>();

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
  async accessToken() {
    return null;
  },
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
  ...plannerMethods,
  ...tripLogMethods,
  ...collabMethods,
  ...budgetMethods,
  ...checklistMethods,
  ...notificationMethods,
  ...guideMethods,
  ...journalMethods,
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
      inviteToken: uuid(),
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
    if (!item.dayPlanId || !targetExists(b, { dayPlanId: item.dayPlanId })) throw new RepoError("invalid", "That day isn't on this trip.");
    if (b.items.some((x) => x.id === item.id)) throw new RepoError("invalid", "That item already exists.");
    write(s, i, { ...b, items: [...b.items, item] });
  },
  async addItems(items) {
    if (!items.length) return;
    const s = load();
    const { b, i } = tripFor(s, items[0].tripId, "editor");
    if (items.some((x) => x.tripId !== b.trip.id || !x.dayPlanId || !targetExists(b, { dayPlanId: x.dayPlanId }))) throw new RepoError("invalid", "That day isn't on this trip.");
    const ids = new Set([...b.items, ...items].map((x) => x.id));
    if (ids.size !== b.items.length + items.length) throw new RepoError("invalid", "That item already exists.");
    write(s, i, { ...b, items: [...b.items, ...items] });
  },
  async updateItem(tripId, itemId, patch) {
    const s = load();
    const { b, i } = tripFor(s, tripId, "editor");
    const item = b.items.find((x) => x.id === itemId);
    if (!item) throw new RepoError("not_found", "That item is gone.");
    const next = { ...item, ...patch };
    if (!next.dayPlanId || !targetExists(b, { dayPlanId: next.dayPlanId })) throw new RepoError("invalid", "An item belongs to a day on this trip.");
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
    return u ? { ...defaultProfile(u), ...s.profiles[u.id], notificationPrefs: readPrefs(s.profiles[u.id]?.notificationPrefs) } : null;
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

/**
 * The demo's data lives in this browser, but it behaves like a server: with the network off
 * (navigator.onLine false) every repository call fails as a real request would, so the
 * offline copies and the outbox are exercised in demo mode and e2e too.
 */
const behindNetwork = (r: TripRepository): TripRepository =>
  Object.fromEntries(
    Object.entries(r).map(([k, f]) => [
      k,
      (...args: unknown[]) => (isOnline() ? (f as (...a: unknown[]) => unknown)(...args) : Promise.reject(new OfflineError())),
    ]),
  ) as unknown as TripRepository;

export const fixtureBackend: Backend = { auth, repo: behindNetwork(repo), realtime: fixtureRealtime };
