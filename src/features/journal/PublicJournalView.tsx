"use client";
/** /j/[token]: the journal as others see it: entries, photos and routes, nothing else. */
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Skeleton } from "@/components/ui/skeleton";
import { usePublicJournal } from "@/data/journal-hooks";
import { fmtLongDate } from "@/lib/format";
import { PageCard, PageHead } from "@/design/PageHead";
import { PAGE } from "@/design/places";
import type { Toy } from "@/three/toysScene";
import { RouteSketch } from "./RouteSketch";

const TOYS: Toy[] = [
  { file: "goods", name: "camera", at: [-1.9, 0.2], size: 1.6, turn: 18, look: { tint: "#d92a3a" } },
  { file: "goods", name: "book", at: [0.2, 0.7], size: 1.5, turn: -10, look: { tint: "#5a43cf" } },
  { file: "goods", name: "beanie", at: [2.1, 0], size: 1.5, look: { tint: "#0f9d76" } },
];

export function PublicJournalView({ token }: { token: string }) {
  const t = useTranslations("journal.public");
  const { data, isPending } = usePublicJournal(token);
  if (isPending) return <Skeleton className="m-8 h-80" />;
  if (!data)
    return (
      <PageCard place={PAGE.lost}>
        <div>
          <p className="text-[17px]">{t("missing")}</p>
          <Link href="/" className="mt-3 inline-block font-semibold text-action hover:underline">{t("openA2B")}</Link>
        </div>
      </PageCard>
    );
  return (
    <>
      <PageHead place={PAGE.journal} title={data.title} toys={TOYS}>
        {data.destinationLabel && <p className="text-[17px] font-bold">{data.destinationLabel}</p>}
      </PageHead>
      <main className="mx-auto grid w-full max-w-[760px] gap-6 px-[max(4vw,16px)] pt-8 pb-16">
        {data.days.length === 0 ? (
          <p className="rounded-2xl border-2 border-dashed border-line p-6 text-center text-mute">{t("empty")}</p>
        ) : (
          data.days.map((d) => (
            <article key={d.n} className="panel grid gap-4 overflow-hidden p-5" data-public-day={d.n} style={{ borderTopWidth: 14, borderTopColor: d.colour }}>
              <h2 className="a2b-title text-[22px]">
                {[t("dayN", { n: d.n }), d.date ? fmtLongDate(d.date) : "", d.title].filter(Boolean).join(" · ")}
              </h2>
              {d.body && <p className="whitespace-pre-wrap">{d.body}</p>}
              <RouteSketch planned={d.planned} route={d.route} colour={d.colour} />
              {d.photos.length > 0 && (
                <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {d.photos.map((p, k) => (
                    <li key={p.id} data-public-photo>
                      <figure className="grid gap-1">
                        <div className="overflow-hidden rounded-xl border-[2.5px] border-edge bg-sunk" style={{ aspectRatio: `${p.width} / ${p.height}` }}>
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
