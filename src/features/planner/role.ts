"use client";
import { createContext, useContext } from "react";
import { useSession } from "@/data/hooks";
import type { Role, TripBundle } from "@/domain/types";

/** True under a share link: everyone, the owner included, sees the trip read-only. */
export const ReadOnly = createContext(false);
export const useReadOnly = () => useContext(ReadOnly);

/** The signed-in user's role on this trip (viewer if not found, signed out, or read-only). */
export function useRole(bundle: TripBundle): Role {
  const readOnly = useContext(ReadOnly);
  const s = useSession();
  const user = s.status === "ready" ? s.user : null;
  if (readOnly || !user) return "viewer";
  return bundle.members.find((m) => m.userId === user.id && m.status === "active")?.role ?? "viewer";
}

export const canEdit = (r: Role) => r !== "viewer";
