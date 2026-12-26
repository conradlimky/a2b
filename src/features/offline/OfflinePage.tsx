"use client";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useTrips } from "@/data/hooks";
import { fmtDateRange } from "@/lib/format";
import { PageHead } from "@/design/PageHead";
import { PAGE } from "@/design/places";
import { useSavedTrips } from "./useSavedTrips";

/** "This page isn't on this device": the trips that are, as links. */
export function OfflinePage() {
  const t = useTranslations("offline");
  const { data: trips } = useTrips();
  const { data: saved } = useSavedTrips();
  const here = (trips ?? []).filter((x) => saved?.has(x.id));
  return (
    <>
    <PageHead place={PAGE.lost} title={t("pageTitle")} />
    <main className="mx-auto grid w-full max-w-xl gap-4 px-5 pt-6 pb-16">
      <p className="text-mute">{t("pageBody")}</p>
      {here.length > 0 && (
        <>
          <h2 className="font-semibold">{t("onDevice")}</h2>
          <ul className="grid gap-2">
            {here.map((x) => (
              <li key={x.id}>
                <Link href={`/trips/${x.id}`} className="panel-flat block p-3 hover:bg-pop hover:text-pop-ink">
                  <span className="font-semibold">{x.title}</span>
                  <span className="block text-[13px] text-mute">{fmtDateRange(x.startDate, x.endDate)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
      <Link href="/" className="font-semibold text-action hover:underline">
        {t("allTrips")}
      </Link>
    </main>
    </>
  );
}
