/** Whose accounts a build carries (D132): the demo ones only in tests; on the owner's computer, theirs. Pure. */
import type { TripBundle } from "@/domain/types";
import { DEMO_USERS, JAPAN_TRIP_ID } from "@/seed";
import { DEMO_GUIDES } from "@/seed/guides";
import type { FixtureState } from "./store";

export interface Accounts {
  demo: boolean;
  owner: { name: string; email: string } | null;
}

const YOU = DEMO_USERS[0];
const isDemo = (id: string | null) => DEMO_USERS.some((u) => u.id === id);

/** "You" becomes the owner: same id, so every trip, comment and expense stays theirs. */
function claim(s: FixtureState, owner: NonNullable<Accounts["owner"]>): FixtureState {
  // an account they had already made with that address becomes the same person
  const twin = s.users.find((u) => u.id !== YOU.id && u.email === owner.email);
  if (twin) s = JSON.parse(JSON.stringify({ ...s, users: s.users.filter((u) => u !== twin) }).replaceAll(twin.id, YOU.id)) as FixtureState;
  const you = s.users.find((u) => u.id === YOU.id);
  if (you?.email === owner.email) return s;
  const named = (b: TripBundle): TripBundle => ({
    ...b,
    members: b.members.map((m) => (m.userId === YOU.id && m.displayName === YOU.name ? { ...m, displayName: owner.name } : m)),
  });
  const profile = s.profiles[YOU.id];
  return {
    ...s,
    users: [{ id: YOU.id, ...owner }, ...s.users.filter((u) => u.id !== YOU.id)],
    profiles: profile ? { ...s.profiles, [YOU.id]: { ...profile, name: profile.name === YOU.name ? owner.name : profile.name } } : s.profiles,
    trips: s.trips.map(named),
  };
}

/** Takes the demo accounts and their Japan trip out of a state; one that has a trip of its own stays, with the trip. */
export function realAccounts(s: FixtureState, { demo, owner }: Accounts): FixtureState {
  if (demo) return s;
  if (owner) s = claim(s, owner);
  const trips = s.trips.filter((b) => b.trip.id !== JAPAN_TRIP_ID || b.members.some((m) => m.userId && m.status === "active" && !isDemo(m.userId)));
  const stays = (id: string) =>
    !isDemo(id) || (id === YOU.id && !!owner) || trips.some((b) => b.trip.id !== JAPAN_TRIP_ID && b.members.some((m) => m.userId === id && m.status === "active"));
  const gone = new Set(s.trips.filter((b) => !trips.includes(b)).map((b) => b.trip.id));
  return {
    ...s,
    trips,
    users: s.users.filter((u) => stays(u.id)),
    profiles: Object.fromEntries(Object.entries(s.profiles).filter(([id]) => stays(id))),
    sessionUserId: s.sessionUserId && stays(s.sessionUserId) ? s.sessionUserId : null,
    guides: s.guides?.filter((g) => !g.tripId || !gone.has(g.tripId)).map((g) => DEMO_GUIDES.find((d) => d.id === g.id) ?? g),
    notifications: s.notifications?.filter((n) => stays(n.userId)),
    pushSubscriptions: s.pushSubscriptions?.filter((p) => stays(p.userId)),
  };
}
