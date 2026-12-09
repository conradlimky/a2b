"use client";
import type { Role, TripBundle } from "@/domain/types";
import { useUser } from "@/features/account/RequireAuth";

/** The signed-in user's role on this trip (viewer if not found). */
export function useRole(bundle: TripBundle): Role {
  const user = useUser();
  return bundle.members.find((m) => m.userId === user.id && m.status === "active")?.role ?? "viewer";
}

export const canEdit = (r: Role) => r !== "viewer";
