"use client";
/** /explore: published guides and one card per city with its own plans (D126, D133), searchable by title or place. */
import { Search } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { cityGuides } from "@/city-packs/itineraries";
import { packMeta } from "@/city-packs/meta";
import { Skeleton } from "@/components/ui/skeleton";
import { useGuides } from "@/data/guide-hooks";
import { PageHead } from "@/design/PageHead";
import { PAGE } from "@/design/places";
import type { Toy } from "@/three/toysScene";
import { UserMenu } from "@/features/account/UserMenu";
import { NotificationBell } from "@/features/notifications/Bell";
import { GuideCard } from "./GuideCard";
import { guideGroups } from "./groups";

const TOYS: Toy[] = [
  { file: "city", name: "tower", at: [-2.1, -0.6], size: 0.9 },
  { file: "city", name: "palace", at: [0, 0.6], size: 0.8, turn: 12 },
  { file: "city", name: "torii", at: [2.3, 0.4], size: 1, turn: -18 },
];

export function Explore() {
  const t = useTranslations("guides.explore");
  const locale = useLocale();
  const { data, isPending } = useGuides();
  const [q, setQ] = useState("");
  const needle = q.trim().toLowerCase();
  const country = new Intl.DisplayNames(locale, { type: "region" });
  const cards = guideGroups(data ?? [], cityGuides(), packMeta, (code) => country.of(code) ?? code)
    .filter((c) => !needle || `${c.place} ${c.plans.map((p) => `${p.title} ${p.summary}`).join(" ")}`.toLowerCase().includes(needle));
  return (
    <>
      <PageHead place={PAGE.explore} title={t("title")} toys={TOYS} actions={<><NotificationBell /><UserMenu /></>} />
      <main className="mx-auto grid w-full max-w-[960px] gap-5 px-[max(4vw,16px)] pt-6 pb-16">
          <label className="relative block w-full max-w-md">
            <span className="sr-only">{t("search")}</span>
            <Search aria-hidden className="pointer-events-none absolute top-1/2 left-4 z-10 size-4 -translate-y-1/2 text-mute" />
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("search")}
              className="panel h-12 w-full !rounded-full pr-4 pl-10 font-semibold outline-none focus-visible:ring-3 focus-visible:ring-action" />
          </label>
        {isPending ? (
          <Skeleton className="h-40" />
        ) : cards.length === 0 ? (
          <p className="rounded-2xl border-2 border-dashed border-line p-6 text-center text-mute">{needle ? t("noMatch") : t("empty")}</p>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {cards.map((c) => <GuideCard key={c.id} group={c} />)}
          </ul>
        )}
      </main>
    </>
  );
}
