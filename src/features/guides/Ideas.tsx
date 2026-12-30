"use client";
/**
 * Itinerary → "Ideas": places from published guides for the same city and well-known places
 * nearby, without the ones already in the trip. Fetched only once opened.
 */
import { Lightbulb, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { NativeSelect } from "@/components/form";
import { Skeleton } from "@/components/ui/skeleton";
import { repository } from "@/data";
import { useAddPlace } from "@/data/hooks";
import type { GuideContent } from "@/domain/guides";
import { placeFromDetails } from "@/domain/item-ops";
import { candidateToPlace, guideCandidates, recommend, type Candidate, type Recommendation } from "@/domain/recommend";
import type { ItemKind, TripBundle } from "@/domain/types";
import { boundsOf, type Bounds, type LatLng } from "@/lib/geo";
import { providers } from "@/providers/registry";
import type { TripView } from "@/features/planner/derive";

const KINDS: ItemKind[] = ["sight", "food", "cafe", "outdoor", "activity", "shop", "night"];
const MAX_GUIDES = 4;

export async function candidates(b: TripBundle): Promise<Candidate[]> {
  const pack = b.trip.cityPack;
  const label = b.trip.destinationLabel.toLowerCase();
  const all = await repository().listGuides();
  const same = all.filter((g) => (pack && g.cityPack === pack) || (label && g.destinationLabel.toLowerCase() === label)).slice(0, MAX_GUIDES);
  const guides = (await Promise.all(same.map((g) => repository().getGuide(g.slug)))).flatMap((g): GuideContent[] => (g ? [{ ...g.content, title: g.title }] : []));
  const pts = b.items.flatMap((i) => (i.lat != null && i.lng != null ? [{ lat: i.lat, lng: i.lng }] : []));
  const area = boundsOf(pts.length ? pts : b.trip.center ? [b.trip.center] : []);
  const near = await Promise.all([
    area && nearby({ south: area.south - 0.03, west: area.west - 0.03, north: area.north + 0.03, east: area.east + 0.03 }),
    b.trip.center && nearbyPoint(b.trip.center),
  ]);
  return [...guideCandidates(guides), ...near.flatMap((x) => x ?? [])];
}

async function nearby(area: Bounds): Promise<Candidate[]> {
  const found = await Promise.all(KINDS.map((k) => providers().places.nearby(k, area, 8)));
  return found.flat().map((p) => {
    const { placeRef, openingHoursText, closedWeekdays } = placeFromDetails(p);
    return { name: p.name, kind: p.kind, lat: p.location.lat, lng: p.location.lng, address: p.address, source: "", hours: p.openingHours, hoursText: openingHoursText, closedWeekdays, placeRef, minutes: p.visit?.minutes };
  });
}

/** within a short walk of a point */
export const nearbyPoint = ({ lat, lng }: LatLng) => {
  const dLng = 0.009 / Math.cos((lat * Math.PI) / 180);
  return nearby({ south: lat - 0.009, north: lat + 0.009, west: lng - dLng, east: lng + dLng });
};

function Idea({ r, view }: { r: Recommendation; view: TripView }) {
  const t = useTranslations("guides.ideas");
  const add = useAddPlace(view.bundle.trip.id);
  const [day, setDay] = useState(view.days[0]?.plans[0]?.plan.id ?? "");
  return (
    <li className="grid gap-1.5 rounded-lg border-2 border-line bg-surface p-3" data-idea={r.name}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-2">
        <span className="font-semibold">{r.name}</span>
        <span className="text-[13px] text-mute">{r.guides.length ? t("fromGuides", { count: r.guides.length, title: r.guides[0] }) : t("nearby")}</span>
      </div>
      {r.address && <p className="text-[13px] text-mute">{r.address}</p>}
      <div className="flex flex-wrap items-center justify-end gap-2">
        <NativeSelect aria-label={t("dayFor", { name: r.name })} value={day} onChange={(e) => setDay(e.target.value)} className="h-10 max-w-[180px]">
          {view.days.map((d) => <option key={d.day.id} value={d.plans[0].plan.id}>{t("dayN", { n: d.n })}</option>)}
        </NativeSelect>
        <button type="button" disabled={!day} aria-label={t("add", { name: r.name })}
          onClick={() => add.add({ dayPlanId: day }, candidateToPlace(r), {
            onSuccess: () => toast.success(t("added", { name: r.name, n: view.days.find((d) => d.plans[0].plan.id === day)?.n ?? 1 })),
            onError: (e) => toast.error(e.message),
          })}
          className="inline-flex min-h-10 items-center gap-1 rounded-lg bg-action px-3 font-semibold text-action-ink hover:opacity-90">
          <Plus aria-hidden className="size-4" /> {t("addShort")}
        </button>
      </div>
    </li>
  );
}

function IdeasList({ view }: { view: TripView }) {
  const t = useTranslations("guides.ideas");
  const { data, isPending, isError } = useQuery({
    queryKey: ["trips", view.bundle.trip.id, "ideas"],
    queryFn: () => candidates(view.bundle),
    staleTime: 5 * 60_000,
  });
  if (isPending) return <Skeleton className="h-24" />;
  if (isError) return <p className="text-mute">{t("failed")}</p>;
  const recs = recommend(view.bundle, data);
  if (!recs.length) return <p className="text-mute">{t("none")}</p>;
  return <ul className="grid gap-2">{recs.map((r) => <Idea key={r.name} r={r} view={view} />)}</ul>;
}

export function Ideas({ view }: { view: TripView }) {
  const t = useTranslations("guides.ideas");
  const [open, setOpen] = useState(false);
  return (
    <details className="mt-3 rounded-2xl border-2 border-line bg-sunk/50 print:hidden" onToggle={(e) => setOpen(e.currentTarget.open)} data-ideas>
      <summary className="flex min-h-11 cursor-pointer items-center gap-2 px-3 font-semibold">
        <Lightbulb aria-hidden className="size-4 text-action" /> {t("title")}
      </summary>
      <div className="grid gap-2 px-3 pb-3">
        {open && <IdeasList view={view} />}
      </div>
    </details>
  );
}
