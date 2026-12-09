"use client";
import { useTranslations } from "next-intl";
import { initials } from "@/features/account/UserMenu";
import { personColour, useLive } from "./live-store";

/** Avatars of the other people looking at this trip right now. */
export function PresenceBar({ className }: { className?: string }) {
  const t = useTranslations("live");
  const peers = useLive((s) => s.peers);
  if (!peers.length) return null;
  return (
    <div role="group" aria-label={t("here")} data-presence className={className}>
      <ul className="flex -space-x-1.5">
        {peers.slice(0, 6).map((p) => (
          <li key={p.userId}>
            <span
              title={t("isHere", { name: p.name })}
              aria-label={t("isHere", { name: p.name })}
              className="grid size-8 place-items-center rounded-full border-2 border-white text-[12px] font-bold text-white"
              style={{ background: personColour(p.userId) }}
            >
              <span aria-hidden>{initials(p.name)}</span>
            </span>
          </li>
        ))}
      </ul>
      {peers.length > 6 && <span className="ml-1 text-[12px]">+{peers.length - 6}</span>}
    </div>
  );
}
