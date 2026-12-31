/** Demo only (D104): save a trip to a file and open one, as this browser is the only place it lives. */
import { readTripFile, writeTripFile, type TripFile } from "@/domain/trip-file";
import { RepoError } from "../types";
import { me, RANK, membership, tripFor } from "./access";
import { files, putFiles } from "./files";
import { load, save } from "./store";

export function tripFile(tripId: string): string {
  const s = load();
  const { b } = tripFor(s, tripId, "viewer");
  return writeTripFile(b, s.journals?.[tripId] ?? { entries: [], photos: [], shareToken: null }, files(), me(s).id, new Date().toISOString());
}

/** What a file holds, and the title of the trip here that it would replace. */
export function checkTripFile(raw: string): { file: TripFile; replaces: string | null } | null {
  const s = load();
  const file = readTripFile(raw, me(s).id);
  return file && { file, replaces: s.trips.find((t) => t.trip.id === file.bundle.trip.id)?.trip.title ?? null };
}

export function openTripFile(f: TripFile): string {
  const s = load();
  const id = f.bundle.trip.id;
  const old = s.trips.find((t) => t.trip.id === id);
  if (old && RANK[membership(old, me(s).id)?.role ?? "viewer"] < RANK.editor) throw new RepoError("forbidden", "Only editors can do that.");
  // the files first: they are what can run out of room
  putFiles({ ...Object.fromEntries(Object.entries(files()).filter(([p]) => !p.startsWith(`${id}/`))), ...f.files });
  const b = { ...f.bundle, trip: { ...f.bundle.trip, shareToken: old?.trip.shareToken ?? null } };
  save({
    ...s,
    trips: old ? s.trips.map((t) => (t === old ? b : t)) : [...s.trips, b],
    journals: { ...s.journals, [id]: { ...f.journal, shareToken: s.journals?.[id]?.shareToken ?? null } },
  }, [id]);
  return id;
}
