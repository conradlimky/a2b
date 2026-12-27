/**
 * Offline layer between the query cache and the backend: trip copies on the device, the
 * outbox of changes made without a connection, and files kept offline (D14).
 */
import type { QueryClient, QueryKey } from "@tanstack/react-query";
import { create } from "zustand";
import { offlineDb, type Call, type SavedFile } from "./db";
import { isNetworkError, isOnline } from "./network";
import { replayEntries, type ReplayResult } from "./replay";

export { isNetworkError, isOnline, OfflineError } from "./network";

/** trips kept per person (most recently opened first) */
export const RECENT_TRIPS = 10;

interface OfflineState {
  online: boolean;
  /** changes waiting in the outbox */
  pending: number;
  syncing: boolean;
  /** query keys (JSON) showing a saved copy, with when it was saved */
  saved: Record<string, number>;
}
export const useOffline = create<OfflineState>(() => ({ online: true, pending: 0, syncing: false, saved: {} }));

const keyOf = (uid: string, key: QueryKey) => `${uid}|${JSON.stringify(key)}`;
const tripIdOf = (key: QueryKey) => (key[0] === "trips" && typeof key[1] === "string" ? key[1] : null);
/** data objects already on the device (just fetched, or read from the device copy) */
const fromCopy = new WeakSet<object>();

function setSaved(key: QueryKey, at: number | null) {
  const k = JSON.stringify(key);
  const saved = { ...useOffline.getState().saved };
  if (at == null) {
    if (!(k in saved)) return;
    delete saved[k];
  } else saved[k] = at;
  useOffline.setState({ saved });
}

export async function putSnapshot(uid: string, key: QueryKey, data: unknown) {
  const db = offlineDb();
  if (!db) return;
  const tripId = tripIdOf(key);
  await db.snapshots.put({ key: keyOf(uid, key), uid, tripId, data, savedAt: Date.now() });
  if (!tripId) return;
  const trips = (await db.snapshots.where("uid").equals(uid).toArray()).filter((s) => s.tripId);
  const old = trips.sort((a, b) => b.savedAt - a.savedAt).slice(RECENT_TRIPS);
  if (old.length) await db.snapshots.bulkDelete(old.map((s) => s.key));
}

export async function savedTrips(uid: string): Promise<Map<string, number>> {
  const db = offlineDb();
  if (!db) return new Map();
  const all = await db.snapshots.where("uid").equals(uid).toArray();
  return new Map(all.filter((s) => s.tripId).map((s) => [s.tripId!, s.savedAt]));
}

/** Read from the backend; with no connection, fall back to the copy on this device. */
export async function offlineRead<T>(uid: string | null, key: QueryKey, fetch: () => Promise<T>): Promise<T> {
  try {
    const data = await fetch();
    setSaved(key, null);
    // fetched data is saved at once (a quick navigation away would cancel a debounced save)
    if (uid && data != null) {
      if (typeof data === "object") fromCopy.add(data);
      void putSnapshot(uid, key, data);
    }
    return data;
  } catch (e) {
    const db = offlineDb();
    if (!uid || !db || !isNetworkError(e)) throw e;
    const copy = await db.snapshots.get(keyOf(uid, key));
    if (!copy) throw e;
    if (copy.data && typeof copy.data === "object") fromCopy.add(copy.data);
    setSaved(key, copy.savedAt);
    return copy.data as T;
  }
}

/** Keep the device copy in step with the cache: optimistic changes and realtime refetches. */
export function persistTrips(qc: QueryClient, uid: () => string | null) {
  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  return qc.getQueryCache().subscribe((ev) => {
    const q = ev.query;
    if (ev.type !== "updated" || ev.action.type !== "success" || q.queryKey[0] !== "trips" || q.queryKey.length > 2) return;
    const data = q.state.data;
    const who = uid();
    if (!who || data == null || (typeof data === "object" && fromCopy.has(data))) return;
    const k = JSON.stringify(q.queryKey);
    clearTimeout(timers.get(k));
    // without a connection this copy is the only one: save it at once, the app may be closed next
    if (!isOnline()) void putSnapshot(who, q.queryKey, data);
    else timers.set(k, setTimeout(() => void putSnapshot(who, q.queryKey, data), 300));
  });
}

// ---------- outbox ----------

export async function refreshPending(uid: string | null) {
  const db = offlineDb();
  const pending = db && uid ? await db.outbox.where("uid").equals(uid).count() : 0;
  useOffline.setState({ pending });
}

export async function enqueue(uid: string, tripId: string, calls: Call[]) {
  const db = offlineDb();
  if (!db) throw new Error("This browser can't keep changes offline.");
  await db.outbox.add({ uid, tripId, calls, createdAt: Date.now() });
  await refreshPending(uid);
}

/** Should a new write go to the outbox? (offline, or older changes still waiting, to keep the order) */
export const mustQueue = () => !isOnline() || useOffline.getState().pending > 0 || useOffline.getState().syncing;

export async function replay(uid: string, run: (c: Call) => Promise<unknown>): Promise<ReplayResult | null> {
  const db = offlineDb();
  if (!db || useOffline.getState().syncing) return null;
  const entries = await db.outbox.where("uid").equals(uid).toArray();
  if (!entries.length) return null;
  useOffline.setState({ syncing: true });
  try {
    return await replayEntries(entries, run, async (e) => {
      await db.outbox.delete(e.seq!);
      await refreshPending(uid);
    });
  } finally {
    useOffline.setState({ syncing: false });
    await refreshPending(uid);
  }
}

// ---------- files kept offline ----------

export async function keepFile(f: Omit<SavedFile, "savedAt">) {
  await offlineDb()?.files.put({ ...f, savedAt: Date.now() });
}
export const keptFile = async (id: string) => (await offlineDb()?.files.get(id)) ?? null;
export const dropFile = async (id: string) => void (await offlineDb()?.files.delete(id));
export async function keptFileIds(uid: string, tripId: string): Promise<Set<string>> {
  const all = (await offlineDb()?.files.where("tripId").equals(tripId).toArray()) ?? [];
  return new Set(all.filter((f) => f.uid === uid).map((f) => f.id));
}
