/**
 * The fixture "database": seed trips plus anything created in this browser, kept in
 * localStorage (memory only on the server and in tests). One object, saved on every write.
 * Tabs of the same browser are the demo's "other people": each tab keeps its own signed-in
 * user (sessionStorage) and hears the others' writes over a BroadcastChannel.
 */
import type { ActivityEntry, TripBundle } from "@/domain/types";
import { buildSeeds, DEMO_USERS } from "@/seed";
import type { AuthUser, Profile } from "../types";
import { DEFAULT_PREFS, type AppNotification } from "@/domain/notifications";
import type { Guide } from "@/domain/guides";
import type { Journal } from "@/domain/journal";
import { DEMO_GUIDES } from "@/seed/guides";
import accounts from "@/seed/data/accounts.json";
import { realAccounts } from "./accounts";
import { seedUpdate, SEOUL_VERSION } from "./seed-update";

/** bumped when the shape changes (v2: M4 attachments; v3: M5 comments, activity, sharing); older state is replaced by the seed */
export const STORE_KEY = "a2b.fixture.v6";
/** this tab's signed-in user ("" = signed out); new tabs start from the last sign-in */
const TAB_KEY = "a2b.fixture.tab-user";
const BUS = "a2b-fixture";

export interface FixtureState {
  version: 5;
  users: AuthUser[];
  profiles: Record<string, Profile>;
  trips: TripBundle[];
  /** this tab's user once loaded; in storage, the last user to sign in anywhere */
  sessionUserId: string | null;
  /** newest first, per trip, capped */
  activity: Record<string, ActivityEntry[]>;
  /** everyone's notifications, newest first (M10; missing in older saved state) */
  notifications?: StoredNotification[];
  /** browsers that turned push on (M21); optional, so no STORE_KEY bump */
  pushSubscriptions?: { userId: string; endpoint: string; p256dh: string; auth: string }[];
  /** published guides (M11); missing in older saved state = the demo guide only */
  guides?: StoredGuide[];
  /** journal per trip (M11) */
  journals?: Record<string, Journal>;
  /** which version of the built-in Seoul lists this state has */
  seoulVersion?: number;
}

export type StoredGuide = Guide & { authorId: string };

export interface StoredNotification extends AppNotification {
  userId: string;
  /** de-duplicates the digest (`tripSoonKey`) */
  key?: string;
}

export const defaultProfile = (u: AuthUser, homeCurrency = "SGD"): Profile => ({
  id: u.id,
  name: u.name,
  homeCurrency,
  units: "km",
  timeFormat: "24",
  defaultTravelMode: "transit",
  inboundToken: u.id.replace(/-/g, "").slice(0, 12),
  notificationPrefs: DEFAULT_PREFS,
});

export function freshState(): FixtureState {
  const users = DEMO_USERS.map(({ id, email, name }) => ({ id, email, name }));
  return realAccounts({
    version: 5,
    users,
    profiles: Object.fromEntries(
      DEMO_USERS.map((u) => [u.id, defaultProfile(u, u.homeCurrency)]),
    ),
    trips: buildSeeds(),
    sessionUserId: null,
    activity: {},
    guides: DEMO_GUIDES,
    journals: {},
    seoulVersion: SEOUL_VERSION,
  }, accounts);
}

const hasStorage = () => typeof window !== "undefined" && !!window.localStorage;
let state: FixtureState | null = null;
/** the stored text `state` was read from or saved as: another tab's save changes it */
let lastRaw: string | null = null;

function tabUser(): string | null | undefined {
  try {
    const v = sessionStorage.getItem(TAB_KEY);
    return v == null ? undefined : v || null;
  } catch {
    return undefined;
  }
}

export function load(): FixtureState {
  if (!hasStorage()) return (state ??= freshState());
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(STORE_KEY);
  } catch {
    /* unreadable: keep what we have */
  }
  if (state && raw === lastRaw) return state;
  lastRaw = raw;
  let s: FixtureState | null = null;
  try {
    const parsed = raw ? (JSON.parse(raw) as FixtureState) : null;
    if (parsed?.version === 5) s = seedUpdate(parsed);
  } catch {
    /* corrupt: start again */
  }
  const mine = tabUser();
  if (s && mine !== undefined) s = { ...s, sessionUserId: mine };
  if (s) s = realAccounts(s, accounts);
  state = s ?? freshState();
  // pin this tab to whoever it started as, so another tab's sign-in doesn't switch it
  if (mine === undefined) {
    try {
      sessionStorage.setItem(TAB_KEY, state.sessionUserId ?? "");
    } catch {
      /* no session storage */
    }
  }
  return state;
}

// ---------- other tabs ----------
type ChangeListener = (tripIds: string[] | null) => void;
const listeners = new Set<ChangeListener>();
let bus: BroadcastChannel | null = null;
function channel(): BroadcastChannel | null {
  if (bus || typeof BroadcastChannel === "undefined") return bus;
  bus = new BroadcastChannel(BUS);
  bus.onmessage = (e: MessageEvent<{ type: string; trips: string[] | null }>) => {
    if (e.data?.type !== "saved") return;
    state = null; // re-read what the other tab saved (keeping this tab's user)
    listeners.forEach((f) => f(e.data.trips));
  };
  // the message can get here before the data does: read again once it's really there
  if (typeof window !== "undefined")
    window.addEventListener("storage", (e) => {
      if (e.key !== STORE_KEY || e.newValue === lastRaw) return;
      state = null;
      listeners.forEach((f) => f(null));
    });
  return bus;
}
/** Called when another tab saved; `null` = anything may have changed. */
export function onFixtureChange(f: ChangeListener): () => void {
  channel();
  listeners.add(f);
  return () => listeners.delete(f);
}

/** `trips` = the trips this write touched (null: not trip data, e.g. a profile). */
export function save(next: FixtureState, trips: string[] | null = null): void {
  state = next;
  if (!hasStorage()) return;
  try {
    sessionStorage.setItem(TAB_KEY, next.sessionUserId ?? "");
  } catch {
    /* no session storage: share the last sign-in */
  }
  try {
    const raw = JSON.stringify(next);
    localStorage.setItem(STORE_KEY, raw);
    lastRaw = raw;
  } catch {
    /* quota or private mode: the change still lives for this visit */
  }
  channel()?.postMessage({ type: "saved", trips });
}

/** Put the trips back as shipped (keeps the accounts and who is signed in). */
export function resetFixture(): void {
  const { users, profiles, sessionUserId } = load();
  save({ ...freshState(), users, profiles, sessionUserId });
}

/** For tests. */
export function setFixtureState(s: FixtureState | null): void {
  state = s;
}
