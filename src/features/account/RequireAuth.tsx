"use client";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useResetOnUserChange, useSession } from "@/data/hooks";
import type { AuthUser } from "@/data/types";

/** Renders children for a signed-in user; otherwise sends them to sign in and back. */
export function RequireAuth({
  children,
  fallback,
}: {
  children: ReactNode;
  fallback: ReactNode;
}) {
  const s = useSession();
  const router = useRouter();
  const path = usePathname();
  useResetOnUserChange();
  const signedOut = s.status === "ready" && !s.user;
  useEffect(() => {
    if (signedOut) router.replace(`/sign-in?next=${encodeURIComponent(path)}`);
  }, [signedOut, router, path]);
  return s.status === "ready" && s.user ? children : fallback;
}

/** The signed-in user, for components rendered inside <RequireAuth>. */
export function useUser(): AuthUser {
  const s = useSession();
  if (s.status !== "ready" || !s.user)
    throw new Error("useUser() outside <RequireAuth>");
  return s.user;
}
