"use client";
/** /explore: published guides and each city's own 1, 3 and 5-day plans (D126), searchable by title or place. */
import { Search } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { cityGuides } from "@/city-packs/itineraries";
import { Skeleton } from "@/components/ui/skeleton";
import { useGuides } from "@/data/guide-hooks";
import { PageHead } from "@/design/PageHead";
import { caseColour, caseGround, groundStyle, PAGE } from "@/design/places";
import type { Toy } from "@/three/toysScene";
import { UserMenu } from "@/features/account/UserMenu";
import { NotificationBell } from "@/features/notifications/Bell";

const TOYS: Toy[] = [
  { file: "city", name: "tower", at: [-2.1, -0.6], size: 0.9 },
  { file: "city", name: "palace", at: [0, 0.6], size: 0.8, turn: 12 },
  { file: "city", name: "torii", at: [2.3, 0.4], size: 1, turn: -18 },
];

export function Explore() {
  const t = useTranslations("guides.explore");
  const { data, isPending } = useGuides();
  const [q, setQ] = useState("");
  const needle = q.trim().toLowerCase();
  const shown = (data ?? []).filter((g) => !needle || `${g.title} ${g.destinationLabel} ${g.summary}`.toLowerCase().includes(needle));
  const cities = cityGuides().filter(({ city, plans }) => !needle || `${city.name} ${plans.map((p) => `${p.title} ${p.summary}`).join(" ")}`.toLowerCase().includes(needle));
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
        ) : shown.length === 0 ? cities.length > 0 ? null : (
          <p className="rounded-2xl border-2 border-dashed border-line p-6 text-center text-mute">{needle ? t("noMatch") : t("empty")}</p>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {shown.map((g) => (
              <li key={g.id} className="ground relative grid rounded-[20px] border-[2.5px] border-edge shadow-[0_4px_0_var(--edge)] min-h-44 content-end overflow-hidden py-4 pr-4 pl-9 transition-transform hover:-translate-y-1" style={groundStyle(caseGround(g.id))} data-guide-card>
                <span aria-hidden className="absolute inset-y-0 left-0 w-5 border-r-[2.5px] border-edge" style={{ background: caseColour(g.id) }} />
                <h2 className="a2b-title text-[24px]">
                  <Link href={`/guides/${g.slug}`} className="after:absolute after:inset-0 hover:underline">{g.title}</Link>
                </h2>
                <p className="mt-1 text-[14px] font-bold">{g.destinationLabel}</p>
                {g.summary && <p className="mt-2 text-[14px]">{g.summary}</p>}
                <p className="num mt-2 text-[13px] font-semibold">{t("meta", { days: g.dayCount, stops: g.stopCount, author: g.authorName || t("someone") })}</p>
              </li>
            ))}
          </ul>
        )}
        {cities.length > 0 && (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {cities.map(({ city, plans }) => (
              <li key={city.id} className="ground grid content-end gap-2 overflow-hidden rounded-[20px] border-[2.5px] border-edge p-4 shadow-[0_4px_0_var(--edge)]" style={groundStyle(caseGround(city.id))} data-city-guide={city.id}>
                <h2 className="a2b-title text-[22px]">{city.name}</h2>
                <p className="flex flex-wrap gap-2">
                  {plans.map((p) => (
                    <Link key={p.slug} href={`/guides/${p.slug}`} className="panel-flat num inline-flex min-h-11 items-center rounded-full px-3.5 text-[14px] font-bold hover:underline">
                      {t("cityDays", { days: p.dayCount })}
                      <span className="sr-only"> · {city.name}</span>
                    </Link>
                  ))}
                </p>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}
