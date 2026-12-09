"use client";
/**
 * Runs once in the app: tracks the connection, keeps trip copies on the device, sends the
 * outbox when the connection comes back, and registers the service worker (production builds).
 */
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { toast } from "sonner";
import { sendCall } from "@/data";
import { currentUid, keys, useSession } from "@/data/hooks";
import { persistTrips, refreshPending, replay, useOffline } from "@/data/offline";
import { pingPeers } from "@/features/live/live-store";

const swEnabled = () =>
  process.env.NODE_ENV === "production" && process.env.NEXT_PUBLIC_SW !== "off" && typeof navigator !== "undefined" && "serviceWorker" in navigator;

export function OfflineSync() {
  const qc = useQueryClient();
  const t = useTranslations("offline");
  const s = useSession();
  const uid = s.status === "ready" ? (s.user?.id ?? null) : null;
  const path = usePathname();

  useEffect(() => persistTrips(qc, currentUid), [qc]);

  useEffect(() => {
    const sync = async () => {
      if (!uid || !navigator.onLine) return;
      const r = await replay(uid, sendCall);
      if (!r) return;
      if (r.sent.length || r.refused.length) {
        await qc.invalidateQueries({ queryKey: keys.trips });
        pingPeers();
      }
      if (r.sent.length) toast.success(t("synced", { n: r.sent.length }), { id: "a2b-sync" });
      if (r.refused.length) {
        const why = r.refused[0].error instanceof Error ? r.refused[0].error.message : String(r.refused[0].error);
        toast.error(t("refused", { n: r.refused.length, why }), { duration: 10_000 });
      }
    };
    const set = () => {
      useOffline.setState({ online: navigator.onLine });
      if (navigator.onLine) void sync();
    };
    set();
    void refreshPending(uid).then(sync);
    window.addEventListener("online", set);
    window.addEventListener("offline", set);
    return () => {
      window.removeEventListener("online", set);
      window.removeEventListener("offline", set);
    };
  }, [uid, qc, t]);

  useEffect(() => {
    if (swEnabled()) navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {});
  }, []);

  // pages reached by client-side navigation never pass the worker: ask it to keep them
  useEffect(() => {
    if (!swEnabled() || path.startsWith("/auth")) return;
    const id = setTimeout(async () => {
      const reg = await navigator.serviceWorker.ready;
      const assets = performance
        .getEntriesByType("resource")
        .map((e) => e.name)
        .filter((n) => n.includes("/_next/static/"));
      reg.active?.postMessage({ type: "keep", path, assets });
    }, 1500);
    return () => clearTimeout(id);
  }, [path]);

  return null;
}
