"use client";
/** /j/[token]: the journal as others see it: entries, photos and routes, nothing else. */
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Skeleton } from "@/components/ui/skeleton";
import { usePublicJournal } from "@/data/journal-hooks";
import { fmtLongDate } from "@/lib/format";
import { SkyBand } from "@/features/account/SkyBand";
import { RouteSketch } from "./RouteSketch";

export function PublicJournalView({ token }: { token: string }) {
  const t = useTranslations("journal.public");
  const { data, isPending } = usePublicJournal(token);
  if (isPending) return <Skeleton className="m-8 h-80" />;
  if (!data)
    return (
      <main className="grid min-h-dvh place-items-center p-8 text-center">
        <div>
          <p className="text-[17px]">{t("missing")}</p>
          <Link href="/" className="mt-3 inline-block font-semibold text-action hover:underline">{t("openA2B")}</Link>
        </div>
      </main>
    );
  return (
    <>
      <SkyBand seed={`journal-${token}`} size={40} />
      <main className="mx-auto -mt-16 grid w-full max-w-[760px] gap-6 px-[max(4vw,16px)] pb-16">
        <header className="relative rounded-[14px] border border-line bg-surface p-5">
          <p className="text-[13px] font-semibold tracking-wide text-mute uppercase">{t("kicker")}</p>
          <h1 className="a2b-title text-[30px] leading-tight">{data.title}</h1>
          {data.destinationLabel && <p className="text-mute">{data.destinationLabel}</p>}
        </header>
        {data.days.length === 0 ? (
          <p className="rounded-lg border border-dashed border-line p-6 text-center text-mute">{t("empty")}</p>
        ) : (
          data.days.map((d) => (
            <article key={d.n} className="grid gap-3 rounded-[14px] border border-line bg-surface p-5" data-public-day={d.n} style={{ borderTop: `4px solid ${d.colour}` }}>
              <h2 className="text-[19px] font-bold">
                {[t("dayN", { n: d.n }), d.date ? fmtLongDate(d.date) : "", d.title].filter(Boolean).join(" · ")}
              </h2>
              {d.body && <p className="whitespace-pre-wrap">{d.body}</p>}
              <RouteSketch planned={d.planned} route={d.route} colour={d.colour} />
              {d.photos.length > 0 && (
                <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {d.photos.map((p, k) => (
                    <li key={p.id} data-public-photo>
                      <figure className="grid gap-1">
                        <div className="overflow-hidden rounded-lg bg-sunk" style={{ aspectRatio: `${p.width} / ${p.height}` }}>
                          {/* eslint-disable-next-line @next/next/no-img-element -- signed or data URLs */}
                          <img src={p.url} alt={p.caption || t("photoAlt", { n: k + 1, day: d.n })} width={p.width} height={p.height} className="size-full object-cover" loading="lazy" />
                        </div>
                        {(p.caption || p.stop) && (
                          <figcaption className="text-[13px]">
                            {p.caption && <span className="block">{p.caption}</span>}
                            {p.stop && <span className="block text-mute">{t("at", { stop: p.stop })}</span>}
                          </figcaption>
                        )}
                      </figure>
                    </li>
                  ))}
                </ul>
              )}
            </article>
          ))
        )}
        <p className="text-center text-[13px] text-mute">{t("madeWith")} <Link href="/" className="font-semibold text-action hover:underline">A2B</Link></p>
      </main>
    </>
  );
}
