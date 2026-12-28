"use client";
/** Plan A/B for one day: tabs, map visibility, and (editors) add, rename, make main, delete. */
import { textOn } from "@/lib/colour";
import { ArrowLeftRight, Eye, EyeOff, MoreHorizontal, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { toast } from "sonner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAddPlan, useDeletePlan, usePromotePlan, useSwapDays, useUpdatePlan } from "@/data/planner-hooks";
import { nextPlanLabel, swapPlans } from "@/domain/plan-ops";
import { fmtDay } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { DayView, PlanView } from "./derive";
import { usePlannerView } from "./dnd";
import { FocusDayItem } from "./FocusDayItem";
import { usePlannerUi } from "./ui-store";

interface Props {
  tripId: string;
  view: DayView;
  current: PlanView;
  editable: boolean;
  onNameDay: () => void;
}

/** Plan actions for a day (editors): add the next plan, rename, make main, delete. */
export function PlanMenu({ tripId, view, current, onRename, onNameDay }: Omit<Props, "editable"> & { onRename: () => void }) {
  const t = useTranslations("plans");
  const { day, n, plans } = view;
  const plan = current.plan;
  const { showPlan } = usePlannerUi.getState();
  const add = useAddPlan(tripId);
  const promote = usePromotePlan(tripId);
  const del = useDeletePlan(tripId);
  const onError = (e: Error) => toast.error(e.message);
  const next = nextPlanLabel(plans.map((p) => p.plan));
  const after = useRef<(() => void) | null>(null);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={t("menu", { n })}
        data-rename
        className="grid size-8 place-items-center rounded-md text-mute outline-none hover:bg-sunk focus-visible:ring-2 focus-visible:ring-action"
      >
        <MoreHorizontal className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-60"
        // a name field takes over once the menu has let go of the focus
        onCloseAutoFocus={(e) => {
          if (!after.current) return;
          e.preventDefault();
          after.current();
          after.current = null;
        }}
      >
        <FocusDayItem dayId={day.id} />
        <DropdownMenuItem onSelect={() => void (after.current = onNameDay)}>
          <Pencil /> {t(day.title ? "renameDay" : "nameDay")}
        </DropdownMenuItem>
        {next && (
          <DropdownMenuItem onSelect={() => showPlan(day.id, add.add(day.id))}>
            <Plus /> {t("add", { label: next })}
          </DropdownMenuItem>
        )}
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>
            <ArrowLeftRight /> {t("swap")}
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent className="max-h-[min(70vh,480px)] w-64 overflow-y-auto">
            <SwapDays tripId={tripId} view={view} current={current} />
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        {plans.length > 1 && (
          <>
            <DropdownMenuItem onSelect={() => void (after.current = onRename)}>
              <Pencil /> {t("rename", { label: plan.label })}
            </DropdownMenuItem>
            {!plan.isPrimary && (
              <>
                <DropdownMenuItem
                  onSelect={() =>
promote.mutate(plan.id, { onError })
                  }
                >
                  <Star /> {t("promote", { label: plan.label })}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  variant="destructive"
                  onSelect={() => {
                    if (current.items.length && !window.confirm(t("confirmDelete", { label: plan.label, count: current.items.length }))) return;
                    del.mutate(plan.id, { onError });
                  }}
                >
                  <Trash2 /> {t("delete", { label: plan.label })}
                </DropdownMenuItem>
              </>
            )}
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** The other days whose main plan can trade stops with this one. */
function SwapDays({ tripId, view, current }: Omit<Props, "editable" | "onNameDay">) {
  const t = useTranslations("planner");
  const trip = usePlannerView().view;
  const { swap } = useSwapDays(tripId);
  return trip.days
    .filter((d) => d.day.id !== view.day.id && swapPlans(trip.bundle, current.plan.id, d.plans[0].plan.id).items.length > 0)
    .map((d) => (
      <DropdownMenuItem key={d.day.id} onSelect={() => swap(current.plan.id, d.plans[0].plan.id, { onError: (e) => toast.error(e.message) })}>
        <i aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ background: d.colour }} />
        <span className="min-w-0">
          {[t("day", { n: d.n }), d.date && fmtDay(d.date)].filter(Boolean).join(" · ")}
          {d.day.title && <span className="block truncate text-[12.5px] opacity-75">{d.day.title}</span>}
        </span>
      </DropdownMenuItem>
    ));
}

/** Tabs for a day with more than one plan, the map eye toggle and the plan menu. */
export function PlanBar({ tripId, view, current, editable, onNameDay }: Props) {
  const t = useTranslations("plans");
  const tp = useTranslations("planner");
  const { day, n, colour, plans } = view;
  const plan = current.plan;
  const hidden = usePlannerUi((s) => s.hiddenPlans[plan.id] ?? plan.hiddenOnMap);
  const { togglePlan, showPlan } = usePlannerUi.getState();
  const rename = useUpdatePlan(tripId);
  const [editing, setEditing] = useState(false);
  const onError = (e: Error) => toast.error(e.message);
  if (plans.length < 2) return null;
  return (
    <div className="mt-3 flex flex-wrap items-center gap-1.5">
      <div role="tablist" aria-label={tp("day", { n })} className="flex flex-wrap gap-1.5">
        {plans.map((p) => {
          const on = p.plan.id === plan.id;
          return editing && on ? (
            <input
              key={p.plan.id}
              autoFocus
              aria-label={t("rename", { label: p.plan.label })}
              defaultValue={p.plan.title}
              placeholder={t("titleHint")}
              onBlur={(e) => {
                setEditing(false);
                const title = e.target.value.trim();
                if (title !== p.plan.title) rename.mutate({ id: p.plan.id, patch: { title } }, { onError });
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.currentTarget.blur();
                if (e.key === "Escape") setEditing(false);
              }}
              className="h-8 w-48 rounded-full border border-action bg-surface px-3 text-[13px] outline-none"
            />
          ) : (
            <button
              key={p.plan.id}
              role="tab"
              type="button"
              aria-selected={on}
              onClick={() => showPlan(day.id, p.plan.id)}
              className={cn(
                "min-h-8 rounded-full border px-3 text-[13px] font-semibold",
                on ? "border-transparent" : "border-line text-mute hover:border-ink/40",
              )}
              style={on ? { background: colour, color: textOn(colour) } : undefined}
            >
              {tp("plan", { label: p.plan.label })}
              {p.plan.title ? `: ${p.plan.title}` : ""}
            </button>
          );
        })}
      </div>
      <button
        type="button"
        onClick={() => togglePlan(plan.id, !hidden)}
        aria-pressed={!hidden}
        className="ml-auto inline-flex min-h-8 items-center gap-1 rounded-md px-1.5 text-[12.5px] text-mute hover:text-ink"
      >
        {hidden ? <EyeOff aria-hidden className="size-3.5" /> : <Eye aria-hidden className="size-3.5" />}
        {hidden ? tp("planHidden") : t("onMap")}
        <span className="sr-only"> ({tp("plan", { label: plan.label })})</span>
      </button>
      {editable && <PlanMenu tripId={tripId} view={view} current={current} onRename={() => setEditing(true)} onNameDay={onNameDay} />}
    </div>
  );
}
