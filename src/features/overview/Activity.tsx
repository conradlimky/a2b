"use client";
import { useTranslations } from "next-intl";
import { useActivity } from "@/data/collab-hooks";
import type { ActivityEntry, Member } from "@/domain/types";
import { personColour } from "@/features/live/live-store";
import { initials } from "@/features/account/UserMenu";

const rtf = new Intl.RelativeTimeFormat("en-GB", { numeric: "auto" });
export function ago(iso: string, now = Date.now()): string {
  const s = Math.round((new Date(iso).getTime() - now) / 1000);
  const a = Math.abs(s);
  if (a < 45) return rtf.format(0, "second");
  if (a < 3600) return rtf.format(Math.round(s / 60), "minute");
  if (a < 86400) return rtf.format(Math.round(s / 3600), "hour");
  return rtf.format(Math.round(s / 86400), "day");
}

/** Recent changes by anyone on the trip, newest first; consecutive moves of one stop fold together. */
export function Activity({ tripId, members }: { tripId: string; members: Member[] }) {
  const t = useTranslations("activity");
  const to = useTranslations("overview");
  const { data = [] } = useActivity(tripId);
  const name = (id: string | null) => members.find((m) => m.userId === id)?.displayName ?? t("someone");
  const lines = data.filter((e, k) => !(k > 0 && same(data[k - 1], e)));
  if (!lines.length) return <p className="text-[14px] text-mute">{to("activityEmpty")}</p>;
  return (
    <ol aria-label={to("activity")} className="grid gap-2">
      {lines.slice(0, 30).map((e) => {
        const key = `verbs.${e.verb}.${e.entity}`;
        const joined = e.entity === "trip_members" && e.verb === "update" && e.fields.includes("status");
        const what = joined ? t("joined") : t.has(key) ? t(key, { label: e.label || "…" }) : `${e.verb} ${e.entity}`;
        return (
          <li key={e.id} data-activity className="flex items-start gap-2.5 text-[14px]">
            <span aria-hidden className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full text-[10px] font-bold text-white"
              style={{ background: e.actorId ? personColour(e.actorId) : "var(--mute)" }}>
              {initials(name(e.actorId))}
            </span>
            <span className="min-w-0 flex-1">
              {t("line", { who: name(e.actorId), what })}
              <time dateTime={e.createdAt} className="ml-2 text-[12.5px] text-mute">{ago(e.createdAt)}</time>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

const same = (a: ActivityEntry, b: ActivityEntry) =>
  a.actorId === b.actorId && a.entityId === b.entityId && a.verb === b.verb && (a.verb === "move" || a.verb === "update");
