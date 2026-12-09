"use client";
import { AddPlace } from "@/features/places/AddPlace";
import type { LatLng } from "@/lib/geo";
import { canEdit, useRole } from "./role";
import {
  BedDouble,
  Car,
  Plane,
  Ticket,
  TrainFront,
  type LucideIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { SnowCap } from "@/design/SnowCap";
import type { ReservationType } from "@/domain/types";
import { fmtDay, fmtMoney } from "@/lib/format";
import { DayCard } from "./DayCard";
import type { TripView } from "./derive";
import { ItemRow } from "./ItemRow";

export const RES_ICON: Record<ReservationType, LucideIcon> = {
  flight: Plane,
  lodging: BedDouble,
  car_rental: Car,
  train: TrainFront,
  bus: TrainFront,
  ferry: Ticket,
  restaurant: Ticket,
  activity: Ticket,
  other: Ticket,
};

/** Day chips: jump to a day, each with its colour and a mini sky. */
function DayChips({ view }: { view: TripView }) {
  const t = useTranslations("planner");
  return (
    <nav
      aria-label={t("dayChips")}
      className="flex gap-1.5 overflow-x-auto pt-3 pb-1"
    >
      {view.days.map((d) => (
        <a
          key={d.day.id}
          href={`#day-${d.day.id}`}
          className="grid min-w-[62px] shrink-0 rounded-lg border border-line bg-surface px-2 py-1 text-[12px] hover:border-action"
        >
          <span className="flex items-center gap-1 font-bold">
            <i
              aria-hidden
              className="size-2.5 rounded-full"
              style={{ background: d.colour }}
            />
            {d.n}
          </span>
          <span className="text-mute">
            {d.date
              ? fmtDay(d.date).split(" ").slice(1).join(" ")
              : t("day", { n: d.n })}
          </span>
        </a>
      ))}
    </nav>
  );
}

function Bookings({ view }: { view: TripView }) {
  const t = useTranslations("planner");
  if (!view.reservations.length) return null;
  return (
    <section
      aria-labelledby="bookings-h"
      className="relative mt-7 rounded-xl border border-line bg-surface p-4"
    >
      <SnowCap seed="bookings" />
      <h2 id="bookings-h" className="a2b-title text-[19px]">
        {t("bookings")}
      </h2>
      <ul className="mt-2 grid gap-1.5">
        {view.reservations.map((r) => {
          const Icon = RES_ICON[r.type];
          return (
            <li key={r.id} className="flex items-baseline gap-2.5 text-[14px]">
              <Icon
                aria-hidden
                className="size-4 shrink-0 translate-y-0.5 text-violet"
              />
              <span className="min-w-0 flex-1">
                <b className="font-semibold">{r.title}</b>
                {r.startAt && (
                  <span className="num ml-2 text-mute">{`${fmtDay(r.startAt.slice(0, 10))} ${r.startAt.slice(11, 16)}`}</span>
                )}
              </span>
              {r.cost ? (
                <span className="num text-mute">
                  {fmtMoney(r.cost, r.currency ?? view.bundle.trip.currency)}
                </span>
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Lists({ view, editable, bias }: { view: TripView; editable: boolean; bias: LatLng | null }) {
  const t = useTranslations("planner");
  if (!view.lists.length) return null;
  return (
    <section aria-labelledby="lists-h" className="mt-9">
      <h2 id="lists-h" className="a2b-title text-[22px]">
        {t("lists")}
      </h2>
      {view.lists.map((l) => (
        <div
          key={l.list.id}
          className="relative mt-5 rounded-xl border border-line bg-surface p-4"
        >
          <SnowCap seed={l.list.id} />
          <h3 className="flex items-center gap-2 text-[16px] font-bold">
            <i
              aria-hidden
              className="size-3 rounded-full"
              style={{ background: l.colour }}
            />
            {l.list.title}
            <span className="text-[13px] font-medium text-mute">
              {l.items.length}
            </span>
          </h3>
          <ul className="mt-1 grid">
            {l.items.map((it) => (
              <ItemRow
                key={it.id}
                item={it}
                label={undefined}
                colour={l.colour}
                currency={view.bundle.trip.currency}
                closed={false}
              />
            ))}
          </ul>
          {editable && <AddPlace tripId={view.bundle.trip.id} target={{ listId: l.list.id }} targetLabel={l.list.title} bias={bias} />}
        </div>
      ))}
    </section>
  );
}

export function Itinerary({ view }: { view: TripView }) {
  const editable = canEdit(useRole(view.bundle));
  const bias = view.city?.center ?? view.bundle.trip.center;
  return (
    <div className="px-[max(3vw,14px)] pb-24">
      <DayChips view={view} />
      <Bookings view={view} />
      {view.days.map((d) => (
        <DayCard
          key={d.day.id}
          view={d}
          city={view.city}
          currency={view.bundle.trip.currency}
          tripId={view.bundle.trip.id}
          editable={editable}
          bias={bias}
        />
      ))}
      <Lists view={view} editable={editable} bias={bias} />
    </div>
  );
}
