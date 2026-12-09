"use client";
/** /explore: published guides, searchable by title or place. */
import { Search } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { useGuides } from "@/data/guide-hooks";
import { SkyBand } from "@/features/account/SkyBand";
import { UserMenu } from "@/features/account/UserMenu";
import { NotificationBell } from "@/features/notifications/Bell";
import { SnowCap } from "@/design/SnowCap";

export function Explore() {
  const t = useTranslations("guides.explore");
  const { data, isPending } = useGuides();
  const [q, setQ] = useState("");
  const needle = q.trim().toLowerCase();
  const shown = (data ?? []).filter((g) => !needle || `${g.title} ${g.destinationLabel} ${g.summary}`.toLowerCase().includes(needle));
  return (
    <>
      <SkyBand seed="explore" size={40} actions={<><NotificationBell /><UserMenu /></>} />
      <main className="mx-auto grid w-full max-w-[960px] gap-5 px-[max(4vw,16px)] pt-4 pb-16">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="a2b-title text-[30px]">{t("title")}</h1>
            <p className="text-mute">{t("intro")}</p>
          </div>
          <label className="relative block w-full max-w-xs">
            <span className="sr-only">{t("search")}</span>
            <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-mute" />
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("search")}
              className="h-11 w-full rounded-lg border border-line bg-surface pr-3 pl-9 outline-none focus-visible:ring-2 focus-visible:ring-action" />
          </label>
        </div>
        {isPending ? (
          <Skeleton className="h-40" />
        ) : shown.length === 0 ? (
          <p className="rounded-lg border border-dashed border-line p-6 text-center text-mute">{needle ? t("noMatch") : t("empty")}</p>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {shown.map((g) => (
              <li key={g.id} className="relative rounded-[14px] border border-line bg-surface p-4" data-guide-card>
                <SnowCap seed={g.id} />
                <h2 className="a2b-title text-[20px] leading-tight">
                  <Link href={`/guides/${g.slug}`} className="after:absolute after:inset-0 hover:underline">{g.title}</Link>
                </h2>
                <p className="mt-0.5 text-[14px] text-mute">{g.destinationLabel}</p>
                {g.summary && <p className="mt-2 text-[14px]">{g.summary}</p>}
                <p className="num mt-2 text-[13px] text-mute">{t("meta", { days: g.dayCount, stops: g.stopCount, author: g.authorName || t("someone") })}</p>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}
