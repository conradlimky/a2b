"use client";
/** Fill the gap (M15, D89): free time under a day's stops, in the plan and in Today, and ideas that fit each window. */
import { useQuery } from "@tanstack/react-query";
import { Hourglass, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";
import { useAddPlace, useProfile } from "@/data/hooks";
import { freeWindows, gapIdeas, type FreeWindow } from "@/domain/gaps";
import { buildPlaceItem } from "@/domain/item-ops";
import { recommend, type Candidate } from "@/domain/recommend";
import { candidates, nearbyPoint } from "@/features/guides/Ideas";
import { clock } from "@/lib/display";
import { hasLatLng } from "@/lib/geo";
import { keyBetween } from "@/lib/order";
import { fmtDuration, fmtHM, weekday } from "@/lib/time";
import type { DayView, PlanView, TripView } from "./derive";
import { usePlannerView } from "./dnd";

interface Props {
  day: DayView;
  plan: PlanView;
  /** outside the planner's drag and drop, which otherwise knows it */
  trip?: TripView;
  /** minutes after midnight: only what's left of the day counts */
  now?: number | null;
}

export function FreeTime({ day, plan, trip, now }: Props) {
  const t = useTranslations("gaps");
  const soon = now == null ? 0 : Math.ceil(now / 5) * 5;
  const windows = freeWindows(plan.items, { now: soon, staying: day.stays.sleeping.length > 0 });
  if (!windows.length) return null;
  return (
    <div className="mt-2 grid gap-1.5 print:hidden" data-free-time>
      {windows.map((w) => (
        <Window key={w.after.id} w={w} day={day} plan={plan} trip={trip} label={t("free", { from: clock(w.from), to: clock(w.to), length: fmtDuration(w.to - w.from) })} />
      ))}
    </div>
  );
}

function Window({ label, trip, ...rest }: Omit<Props, "now"> & { w: FreeWindow; label: string }) {
  const t = useTranslations("gaps");
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-2xl border-2 border-dashed border-line px-3 py-1.5" data-window={fmtHM(rest.w.from)}>
      <div className="flex flex-wrap items-center gap-2">
        <Hourglass className="size-3.5 text-mute" aria-hidden />
        <span className="num text-[13.5px]">{label}</span>
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="ml-auto min-h-9 px-1 text-[13.5px] font-semibold text-action hover:underline">
          {open ? t("hide") : t("ideas")}
          <span className="sr-only"> ({label})</span>
        </button>
      </div>
      {open && (trip ? <WindowIdeas {...rest} trip={trip} /> : <PlannerIdeas {...rest} />)}
    </div>
  );
}

type IdeasProps = Omit<Props, "now" | "trip"> & { w: FreeWindow };
const PlannerIdeas = (props: IdeasProps) => <WindowIdeas {...props} trip={usePlannerView().view} />;

function WindowIdeas({ w, day, plan, trip: view }: IdeasProps & { trip: TripView }) {
  const t = useTranslations("gaps");
  const tripId = view.bundle.trip.id;
  const add = useAddPlace(tripId);
  const usual = useProfile().data?.defaultTravelMode;
  // the same list (and cache) as Itinerary → Ideas
  const { data, isPending } = useQuery({ queryKey: ["trips", tripId, "ideas"], queryFn: () => candidates(view.bundle), staleTime: 5 * 60_000 });
  const spot = [w.after, w.before].find(hasLatLng) ?? null;
  const near = useQuery({
    queryKey: ["nearby", spot && `${spot.lat!.toFixed(3)},${spot.lng!.toFixed(3)}`],
    queryFn: () => nearbyPoint({ lat: spot!.lat!, lng: spot!.lng! }),
    enabled: !!spot,
    // found places are kept on the device; this asks again for those that couldn't be reached
    staleTime: 60_000,
  });
  if (isPending || near.isLoading) return <Skeleton className="my-1.5 h-10" />;
  const pool = recommend(view.bundle, [...(data ?? []), ...(near.data ?? [])], Infinity).map((r): Candidate => ({ ...r, source: r.guides[0] ?? "" }));
  const ideas = gapIdeas(w, pool, day.date ? weekday(day.date) : null);
  if (!ideas.length) return <p className="py-1.5 text-[13.5px] text-mute">{t("none")}</p>;

  const put = (c: Candidate, start: number, minutes: number) => {
    const k = plan.items.indexOf(w.after);
    const sortKey = keyBetween(w.after.sortKey, plan.items[k + 1]?.sortKey ?? null);
    const item = {
      ...buildPlaceItem(view.bundle, { dayPlanId: plan.plan.id }, { name: c.name, lat: c.lat, lng: c.lng, address: c.address, kind: c.kind }, crypto.randomUUID(), usual),
      sortKey,
      startTime: fmtHM(start),
      durationMinutes: minutes,
    };
    add.mutate(item, {
      onSuccess: () => toast.success(t("added", { name: c.name, time: clock(start) })),
      onError: (e) => toast.error(e.message),
    });
  };

  return (
    <ul className="grid gap-1 py-1.5">
      {ideas.map(({ c, fit }) => (
        <li key={c.name} className="flex flex-wrap items-center gap-x-3 gap-y-1" data-gap-idea={c.name}>
          <span className="min-w-0 flex-1">
            <span className="font-semibold">{c.name}</span>
            <span className="block text-[13px] text-mute">
              {[
                t("slot", { from: clock(fit.start), to: clock(fit.start + fit.minutes) }),
                t("travel", { there: fit.travelIn, on: fit.travelOut, next: w.before ? "yes" : "no" }),
                !fit.hoursKnown && t("hoursUnknown"),
              ].filter(Boolean).join(" · ")}
            </span>
          </span>
          <button type="button" onClick={() => put(c, fit.start, fit.minutes)}
            className="inline-flex min-h-10 items-center gap-1 rounded-lg bg-action px-3 font-semibold text-action-ink hover:opacity-90">
            <Plus className="size-4" aria-hidden /> {t("addAt", { time: clock(fit.start) })}
            <span className="sr-only"> ({c.name})</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
