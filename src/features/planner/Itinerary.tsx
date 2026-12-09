"use client";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { BedDouble, Car, Plane, Ticket, TrainFront, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { SnowCap } from "@/design/SnowCap";
import type { ReservationType } from "@/domain/types";
import { AddPlace } from "@/features/places/AddPlace";
import { fmtDay, fmtMoney } from "@/lib/format";
import type { LatLng } from "@/lib/geo";
import { cn } from "@/lib/utils";
import { DayCard } from "./DayCard";
import type { DayView, ListView, TripView } from "./derive";
import { PlannerDnd, useDropTarget } from "./dnd";
import { ItemRow } from "./ItemRow";
import { canEdit, useRole } from "./role";
import { SelectionBar } from "./SelectionBar";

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

/** A day chip: jump to the day; while dragging, drop here to add to the end of its Plan A. */
function DayChip({ d, editable }: { d: DayView; editable: boolean }) {
  const t = useTranslations("planner");
  const { setNodeRef: dropRef, isOver } = useDropTarget({ dayPlanId: d.plans[0].plan.id }, !editable, true);
  return (
    <a
      ref={dropRef}
      href={`#day-${d.day.id}`}
      data-day-chip={d.n}
      className={cn(
        "grid min-w-[62px] shrink-0 rounded-lg border border-line bg-surface px-2 py-1 text-[12px] hover:border-action",
        isOver && "border-action ring-2 ring-action",
      )}
    >
      <span className="flex items-center gap-1 font-bold">
        <i aria-hidden className="size-2.5 rounded-full" style={{ background: d.colour }} />
        {d.n}
      </span>
      <span className="text-mute">{d.date ? fmtDay(d.date).split(" ").slice(1).join(" ") : t("day", { n: d.n })}</span>
    </a>
  );
}

function Bookings({ view }: { view: TripView }) {
  const t = useTranslations("planner");
  if (!view.reservations.length) return null;
  return (
    <section aria-labelledby="bookings-h" className="relative mt-7 rounded-xl border border-line bg-surface p-4">
      <SnowCap seed="bookings" />
      <h2 id="bookings-h" className="a2b-title text-[19px]">
        {t("bookings")}
      </h2>
      <ul className="mt-2 grid gap-1.5">
        {view.reservations.map((r) => {
          const Icon = RES_ICON[r.type];
          return (
            <li key={r.id} className="flex items-baseline gap-2.5 text-[14px]">
              <Icon aria-hidden className="size-4 shrink-0 translate-y-0.5 text-violet" />
              <span className="min-w-0 flex-1">
                <b className="font-semibold">{r.title}</b>
                {r.startAt && (
                  <span className="num ml-2 text-mute">{`${fmtDay(r.startAt.slice(0, 10))} ${r.startAt.slice(11, 16)}`}</span>
                )}
              </span>
              {r.cost ? <span className="num text-mute">{fmtMoney(r.cost, r.currency ?? view.bundle.trip.currency)}</span> : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function ListCard({ l, view, editable, bias }: { l: ListView; view: TripView; editable: boolean; bias: LatLng | null }) {
  const t = useTranslations("planner");
  const target = { listId: l.list.id };
  const { setNodeRef: dropRef, isOver } = useDropTarget(target, !editable);
  return (
    <section
      ref={dropRef}
      aria-labelledby={`list-${l.list.id}`}
      className={cn("relative mt-5 rounded-xl border border-line bg-surface p-4", isOver && "ring-2 ring-action")}
    >
      <SnowCap seed={l.list.id} />
      <h3 id={`list-${l.list.id}`} className="flex items-center gap-2 text-[16px] font-bold">
        <i aria-hidden className="size-3 rounded-full" style={{ background: l.colour }} />
        {l.list.title}
        <span className="text-[13px] font-medium text-mute">{l.items.length}</span>
      </h3>
      <SortableContext items={l.items.map((i) => i.id)} strategy={verticalListSortingStrategy}>
        {l.items.length ? (
          <ul className="mt-1 grid">
            {l.items.map((it, k) => (
              <ItemRow
                key={it.id}
                item={it}
                label={undefined}
                colour={l.colour}
                currency={view.bundle.trip.currency}
                closed={false}
                target={target}
                index={k}
                count={l.items.length}
                editable={editable}
              />
            ))}
          </ul>
        ) : (
          <p className="mt-2 rounded-lg border border-dashed border-line p-3 text-[14px] text-mute">{t("dropHere")}</p>
        )}
      </SortableContext>
      {editable && <AddPlace tripId={view.bundle.trip.id} target={target} targetLabel={l.list.title} bias={bias} />}
    </section>
  );
}

export function Itinerary({ view }: { view: TripView }) {
  const t = useTranslations("planner");
  const editable = canEdit(useRole(view.bundle));
  const bias = view.city?.center ?? view.bundle.trip.center;
  return (
    <PlannerDnd view={view}>
      <div className="px-[max(3vw,14px)] pb-24">
        <nav
          aria-label={t("dayChips")}
          className="sticky top-[45px] z-[5] -mx-[max(3vw,14px)] flex gap-1.5 overflow-x-auto bg-bg/95 px-[max(3vw,14px)] pt-3 pb-2 backdrop-blur"
        >
          {view.days.map((d) => (
            <DayChip key={d.day.id} d={d} editable={editable} />
          ))}
        </nav>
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
        {view.lists.length > 0 && (
          <div className="mt-9">
            <h2 className="a2b-title text-[22px]">{t("lists")}</h2>
            {view.lists.map((l) => (
              <ListCard key={l.list.id} l={l} view={view} editable={editable} bias={bias} />
            ))}
          </div>
        )}
        {editable && <SelectionBar />}
      </div>
    </PlannerDnd>
  );
}
