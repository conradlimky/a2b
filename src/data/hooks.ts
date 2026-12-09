"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useSyncExternalStore } from "react";
import type {
  DateChange,
  NewTripInput,
  ShrinkStrategy,
} from "@/domain/trip-ops";
import { changeDates } from "@/domain/trip-ops";
import type { Role, TripBundle } from "@/domain/types";
import { auth, repository } from ".";
import type { AuthUser, ProfilePatch, TripPatch } from "./types";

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
    queryFn: () => repository().listTrips(),
    enabled,
  });
export const useTrip = (id: string) =>
  useQuery({
    queryKey: keys.trip(id),
    queryFn: () => repository().getTrip(id),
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
