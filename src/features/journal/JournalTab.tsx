"use client";
/** The Journal tab: pick a day, then tick off stops, write, add photos; the owner can share it publicly. */
import { Copy } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { NativeSelect } from "@/components/form";
import { Skeleton } from "@/components/ui/skeleton";
import { useJournal, useJournalSharing } from "@/data/journal-hooks";
import type { Journal } from "@/domain/journal";
import { fmtDay } from "@/lib/format";
import type { TripView } from "@/features/planner/derive";
import { canEdit as canEditRole, useRole } from "@/features/planner/role";
import { JournalDay } from "./JournalDay";

function ShareJournal({ tripId, token }: { tripId: string; token: string | null }) {
  const t = useTranslations("journal.share");
  const set = useJournalSharing(tripId);
  const url = token ? `${typeof window === "undefined" ? "" : window.location.origin}/j/${token}` : "";
  return (
    <div className="grid gap-2 rounded-lg border-2 border-line p-3" data-journal-share={token ? "on" : "off"}>
      <label className="flex min-h-11 items-center gap-3">
        <input key={String(!!token)} type="checkbox" defaultChecked={!!token} className="size-5 accent-[var(--action)]"
          onChange={(e) => set.mutate(e.target.checked, { onError: (err) => toast.error(err.message) })} />
        <span className="font-semibold">{t("toggle")}</span>
      </label>
      <p className="text-[13px] text-mute">{t("what")}</p>
      {token && (
        <div className="flex flex-wrap items-center gap-2">
          <input readOnly value={url} aria-label={t("link")} className="h-10 min-w-0 flex-1 rounded border border-line bg-sunk px-2 text-[13px]" data-journal-url />
          <button type="button" onClick={() => navigator.clipboard.writeText(url).then(() => toast.success(t("copied")))}
            className="inline-flex min-h-10 items-center gap-1 rounded px-3 font-semibold text-action hover:bg-sunk">
            <Copy aria-hidden className="size-4" /> {t("copy")}
          </button>
        </div>
      )}
    </div>
  );
}

const today = () => new Date().toISOString().slice(0, 10);

export function JournalTab({ view }: { view: TripView }) {
  const t = useTranslations("journal");
  const role = useRole(view.bundle);
  const editable = canEditRole(role);
  const { data, isPending } = useJournal(view.bundle.trip.id);
  const [picked, setPicked] = useState<string | null>(null);
  const start = view.days.find((d) => d.date === today()) ?? view.days[0];
  const d = view.days.find((x) => x.day.id === picked) ?? start;
  if (isPending || !d) return <Skeleton className="m-4 h-60" />;
  const j: Journal = data ?? { entries: [], photos: [], shareToken: null };
  const has = (x: (typeof view.days)[number]) =>
    !!j.entries.find((e) => e.dayId === x.day.id)?.body.trim() ||
    j.photos.some((p) => p.dayId === x.day.id) ||
    x.plans.some((p) => p.items.some((i) => i.visited));
  return (
    <div className="grid gap-5 px-[max(3vw,10px)] py-4">
      <p className="text-mute">{t("intro")}</p>
      {role === "owner" && <ShareJournal tripId={view.bundle.trip.id} token={j.shareToken} />}
      <NativeSelect aria-label={t("pickDay")} value={d.day.id} onChange={(e) => setPicked(e.target.value)} className="max-w-md">
        {view.days.map((x) => (
          <option key={x.day.id} value={x.day.id}>
            {[t("dayN", { n: x.n }), x.date ? fmtDay(x.date) : "", x.day.title, has(x) ? "✓" : ""].filter(Boolean).join(" · ")}
          </option>
        ))}
      </NativeSelect>
      <JournalDay view={view} d={d} journal={j} canEdit={editable} />
    </div>
  );
}
