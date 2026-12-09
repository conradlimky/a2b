"use client";
import { CloudOff, RefreshCw } from "lucide-react";
import { useTranslations } from "next-intl";
import { useShallow } from "zustand/react/shallow";
import { useOffline } from "@/data/offline";

/** A slim bar while offline or sending saved changes. */
export function OfflineBanner() {
  const t = useTranslations("offline");
  const { online, pending, syncing, saved } = useOffline(useShallow((s) => s));
  const copies = Object.values(saved);
  if (online && !syncing && !copies.length) return null;
  const at = copies.length ? new Date(Math.min(...copies)) : null;
  return (
    <div
      role="status"
      data-offline={online ? (syncing ? "syncing" : "copy") : "offline"}
      className="flex items-center justify-center gap-2 bg-ink px-4 py-1.5 text-center text-[13px] text-bg"
    >
      {syncing ? <RefreshCw className="size-3.5 animate-spin" aria-hidden /> : <CloudOff className="size-3.5" aria-hidden />}
      <span>
        {syncing
          ? t("syncing", { n: pending })
          : !online
            ? pending
              ? t("offlinePending", { n: pending })
              : t("offline")
            : t("showingCopy")}
        {at && !syncing ? ` ${t("savedAt", { time: at.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) })}` : ""}
      </span>
    </div>
  );
}
