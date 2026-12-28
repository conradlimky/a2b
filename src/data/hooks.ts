"use client";
import { diffTrip, noChanges } from "@/domain/undo-trip";
import { useUndoStore, type UndoLabel } from "./undo-store";
import { buildPlaceItem, copyItem, moveTo, type ItemPatch, type NewPlace, type Target } from "@/domain/item-ops";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useSyncExternalStore } from "react";
import type {
  DateChange,
  NewTripInput,
  ShrinkStrategy,
} from "@/domain/trip-ops";
import { changeDates } from "@/domain/trip-ops";
import type { Item, Role, TripBundle } from "@/domain/types";
import { auth, recordCalls, repository } from ".";
import { enqueue, isNetworkError, mustQueue, offlineRead } from "./offline";
import type { AuthUser, Profile, ProfilePatch, TripPatch } from "./types";

export const keys = {
  trips: ["trips"] as const,
  trip: (id: string) => ["trips", id] as const,
  profile: ["profile"] as const,
};

// ---------- session ----------
type Session =
  { status: "loading" } | { status: "ready"; user: AuthUser | null };
let session: Session = { status: "loading" };
const listeners = new Set<() => void>();
let started = false;

function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  const set = (user: AuthUser | null) => {
    session = { status: "ready", user };
    listeners.forEach((f) => f());
  };
  auth()
    .getUser()
    .then(set, () => set(null));
  auth().subscribe(set);
}

const LOADING: Session = { status: "loading" };

/** The signed-in user's id, outside React (null while loading or signed out). */
export const currentUid = () => (session.status === "ready" ? (session.user?.id ?? null) : null);

/** Who is signed in. `loading` until the first check finishes (always on the server). */
export function useSession(): Session {
  useEffect(start, []);
  return useSyncExternalStore(
    (f) => {
      listeners.add(f);
      return () => listeners.delete(f);
    },
    () => session,
    () => LOADING,
  );
}

/** Clears cached trip data when the signed-in user switches (not on the first check). */
let lastUid: string | null | undefined;
export function useResetOnUserChange() {
  const qc = useQueryClient();
  const s = useSession();
  const uid = s.status === "ready" ? (s.user?.id ?? null) : undefined;
  useEffect(() => {
    if (uid === undefined) return;
    if (lastUid !== undefined && lastUid !== uid) qc.resetQueries();
    lastUid = uid;
  }, [uid, qc]);
}

// ---------- reads ----------
export const useTrips = (enabled = true) =>
  useQuery({
    queryKey: keys.trips,
    queryFn: () => offlineRead(currentUid(), keys.trips, () => repository().listTrips()),
    enabled,
  });
export const useTrip = (id: string) =>
  useQuery({
    queryKey: keys.trip(id),
    queryFn: () => offlineRead(currentUid(), keys.trip(id), () => repository().getTrip(id)),
  });
export const useProfile = (enabled = true) =>
  useQuery({
    queryKey: keys.profile,
    queryFn: () => repository().getProfile(),
    enabled,
  });

// ---------- writes ----------
export function useCreateTrip() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: NewTripInput) => repository().createTrip(input),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.trips }),
  });
}

export function useUpdateTrip(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (patch: TripPatch) => repository().updateTrip(id, patch),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.trips }),
  });
}

export function useDeleteTrip() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => repository().deleteTrip(id),
    onSuccess: (_r, id) => {
      qc.removeQueries({ queryKey: keys.trip(id) });
      return qc.invalidateQueries({ queryKey: keys.trips });
    },
  });
}

export function useChangeDates(bundle: TripBundle | null | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      change,
      strategy,
    }: {
      change: DateChange;
      strategy: ShrinkStrategy;
    }) =>
      repository().applyChanges(
        changeDates(bundle!, change, strategy, () => crypto.randomUUID()),
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.trips }),
  });
}

export function useInvite(tripId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      email,
      role,
    }: {
      email: string;
      role: Exclude<Role, "owner">;
    }) => repository().inviteMember(tripId, email, role),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.trip(tripId) }),
  });
}

export function useRemoveMember(tripId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (memberId: string) =>
      repository().removeMember(tripId, memberId),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.trip(tripId) }),
  });
}

export function useUpdateProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (patch: ProfilePatch) => repository().updateProfile(patch),
    onSuccess: () => qc.invalidateQueries(),
  });
}

// ---------- items (optimistic: the trip in the cache changes first, then the backend) ----------

/** What a trip write returns when it went to the outbox instead of the backend. */
export const QUEUED = "queued" as const;

/** Send now, or (offline, or older changes still waiting) record the calls into the outbox. */
async function sendOrQueue(tripId: string, run: () => Promise<void>): Promise<void | typeof QUEUED> {
  const uid = currentUid();
  const queue = async () => {
    if (!uid) throw new Error("Sign in again to save changes.");
    await enqueue(uid, tripId, await recordCalls(run));
    return QUEUED;
  };
  if (mustQueue()) return queue();
  try {
    await run();
  } catch (e) {
    if (isNetworkError(e)) return queue();
    throw e;
  }
}
export function useTripMutation<V>(
  tripId: string,
  write: (v: V, b: TripBundle) => Promise<void>,
  apply: (b: TripBundle, v: V) => TripBundle,
  /** record the changes (items, plans, day colour/title, bookings, things on lists, expenses) for undo, with this label */
  undo?: (v: V, b: TripBundle) => UndoLabel,
) {
  const qc = useQueryClient();
  const key = keys.trip(tripId);
  return useMutation({
    mutationFn: (v: V) => {
      const b = qc.getQueryData<TripBundle>(key)!;
      return sendOrQueue(tripId, () => write(v, b));
    },
    onMutate: async (v) => {
      await qc.cancelQueries({ queryKey: key });
      const prev = qc.getQueryData<TripBundle>(key);
      let undoId: string | null = null;
      if (prev) {
        const next = apply(prev, v);
        qc.setQueryData(key, next);
        const changes = undo && diffTrip(prev, next);
        if (undo && changes && !noChanges(changes)) {
          undoId = crypto.randomUUID();
          useUndoStore.getState().push({ id: undoId, tripId, label: undo(v, prev), changes });
        }
      }
      return { prev, undoId };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(key, ctx.prev);
      if (ctx?.undoId) useUndoStore.getState().drop(ctx.undoId);
    },
    // a queued write reached nothing: reading the trip back would only bring back the device copy
    onSettled: (res) => (res === QUEUED ? undefined : qc.invalidateQueries({ queryKey: keys.trips })),
  });
}

/** Adds a place to the end of a day plan or list; `add` returns the new item's id at once. */
export function useAddPlace(tripId: string) {
  const qc = useQueryClient();
  const m = useTripMutation<Item>(
    tripId,
    (item) => repository().addItem(item),
    (b, item) => ({ ...b, items: [...b.items, item] }),
    (item) => ({ key: "add", values: { name: item.name } }),
  );
  return {
    ...m,
    add(target: Target, place: NewPlace, opts?: Parameters<typeof m.mutate>[1]) {
      const item = buildPlaceItem(qc.getQueryData<TripBundle>(keys.trip(tripId))!, target, place, crypto.randomUUID(), qc.getQueryData<Profile>(keys.profile)?.defaultTravelMode);
      m.mutate(item, opts);
      return item.id;
    },
    /** the same stop again, right after it */
    copy: (id: string, opts?: Parameters<typeof m.mutate>[1]) => m.mutate(copyItem(qc.getQueryData<TripBundle>(keys.trip(tripId))!, id, crypto.randomUUID()), opts),
  };
}

export function useUpdateItem(tripId: string) {
  return useTripMutation<{ id: string; patch: ItemPatch }>(
    tripId,
    (v) => repository().updateItem(tripId, v.id, v.patch),
    (b, v) => ({ ...b, items: b.items.map((i) => (i.id === v.id ? { ...i, ...v.patch } : i)) }),
    (v, b): UndoLabel =>
      "sortKey" in v.patch
        ? { key: "move", values: { count: 1 }, toast: true }
        : { key: "edit", values: { name: b.items.find((i) => i.id === v.id)?.name ?? "" } },
  );
}

export function useMoveItem(tripId: string) {
  const update = useUpdateItem(tripId);
  const qc = useQueryClient();
  return {
    ...update,
    move: (id: string, target: Target, opts?: Parameters<typeof update.mutate>[1]) =>
      update.mutate({ id, patch: moveTo(qc.getQueryData<TripBundle>(keys.trip(tripId))!, id, target) }, opts),
  };
}

export function useDeleteItem(tripId: string) {
  return useTripMutation<string>(
    tripId,
    (id) => repository().deleteItem(tripId, id),
    (b, id) => ({ ...b, items: b.items.filter((i) => i.id !== id) }),
    (id, b) => ({ key: "delete", values: { name: b.items.find((i) => i.id === id)?.name ?? "" }, toast: true }),
  );
}
