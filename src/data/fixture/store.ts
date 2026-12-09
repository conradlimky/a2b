/**
 * The fixture "database": seed trips plus anything created in this browser, kept in
 * localStorage (memory only on the server and in tests). One object, saved on every write.
 */
import type { TripBundle } from "@/domain/types";
import { buildSeeds, DEMO_USERS } from "@/seed";
import type { AuthUser, Profile } from "../types";

/** bumped when the shape changes (v2: M4 attachments, booking details); older state is replaced by the seed */
export const STORE_KEY = "a2b.fixture.v2";

export interface FixtureState {
  version: 2;
  users: AuthUser[];
  profiles: Record<string, Profile>;
  trips: TripBundle[];
  sessionUserId: string | null;
}

export const defaultProfile = (u: AuthUser, homeCurrency = "SGD"): Profile => ({
  id: u.id,
  name: u.name,
  homeCurrency,
  units: "km",
  timeFormat: "24",
  defaultTravelMode: "transit",
});

export function freshState(): FixtureState {
  const users = DEMO_USERS.map(({ id, email, name }) => ({ id, email, name }));
  return {
    version: 2,
    users,
    profiles: Object.fromEntries(
      DEMO_USERS.map((u) => [u.id, defaultProfile(u, u.homeCurrency)]),
    ),
    trips: buildSeeds(),
    sessionUserId: null,
  };
}

const hasStorage = () => typeof window !== "undefined" && !!window.localStorage;
let state: FixtureState | null = null;

export function load(): FixtureState {
  if (state) return state;
  if (hasStorage()) {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      const parsed = raw ? (JSON.parse(raw) as FixtureState) : null;
      if (parsed?.version === 2) return (state = parsed);
    } catch {
      /* corrupt: start again */
    }
  }
  return (state = freshState());
}

export function save(next: FixtureState): void {
  state = next;
  if (!hasStorage()) return;
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(next));
  } catch {
    /* quota or private mode: the change still lives for this visit */
  }
}

/** Put the demo data back as shipped (keeps who is signed in). */
export function resetFixture(): void {
  const keep = load().sessionUserId;
  save({ ...freshState(), sessionUserId: keep });
}

/** For tests. */
export function setFixtureState(s: FixtureState | null): void {
  state = s;
}
