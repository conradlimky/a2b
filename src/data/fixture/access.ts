/** Fixture access rules, mirroring RLS: members read, editors write, owners manage. */
import type { Member, Role, TripBundle } from "@/domain/types";
import { RepoError, type AuthUser } from "../types";
import { save, type FixtureState } from "./store";

export const RANK: Record<Role, number> = { viewer: 1, editor: 2, owner: 3 };

export function me(s: FixtureState): AuthUser {
  const u = s.users.find((x) => x.id === s.sessionUserId);
  if (!u) throw new RepoError("signed_out", "Sign in first.");
  return u;
}

export function membership(b: TripBundle, userId: string): Member | undefined {
  return b.members.find((m) => m.userId === userId && m.status === "active");
}

/** The trip, if the signed-in user has at least `min` on it. Not-a-member looks like not-found. */
export function tripFor(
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

export function write(s: FixtureState, i: number, b: TripBundle) {
  const trips = [...s.trips];
  trips[i] = b;
  save({ ...s, trips });
}

