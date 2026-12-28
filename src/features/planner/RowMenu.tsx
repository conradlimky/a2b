"use client";
/** The ⋯ menu on an item row: details, select, move up/down, "Move to day ▸" (keyboard-friendly moves), delete. */
import { ArrowDown, ArrowUp, CheckSquare, Clock, Copy, Info, MoreHorizontal, Pencil, Square, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef } from "react";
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
import { useAddPlace, useDeleteItem } from "@/data/hooks";
import { usePlaceItems } from "@/data/planner-hooks";
import type { Target } from "@/domain/item-ops";
import type { Item } from "@/domain/types";
import { usePlannerView } from "./dnd";
import { targetKey, type MoveTarget } from "./targets";
import { usePlannerUi } from "./ui-store";
import { isFixed } from "@/domain/today";
import { usePushTimes } from "@/features/today/push";

const SHIFTS = [-15, 15, 30, 60];

/** Move-to choices as menu items, grouped by day. */
export function MoveToItems({ current, onPick }: { current: string | null; onPick: (t: MoveTarget) => void }) {
  const { targets } = usePlannerView();
  return targets.map((x) => (
    <DropdownMenuItem key={x.key} disabled={x.key === current} onSelect={() => onPick(x)} className="min-h-9 gap-2">
      <i aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ background: x.colour }} />
      <span className="font-semibold">{x.label}</span>
      {x.detail && <span className="ml-auto pl-3 text-[12px] text-mute">{x.detail}</span>}
    </DropdownMenuItem>
  ));
}

interface Props {
  item: Item;
  target: Target;
  index: number;
  count: number;
  picked: boolean;
  onRename: () => void;
}

export function RowMenu({ item, target, index, count, picked, onRename }: Props) {
  const t = useTranslations("dnd");
  const { view } = usePlannerView();
  const placer = usePlaceItems(view.bundle.trip.id);
  const { openDetails, toggleMulti } = usePlannerUi.getState();
  const onError = (e: Error) => toast.error(e.message);
  const step = (to: number) => placer.place([item.id], target, to, { onError });
  const del = useDeleteItem(view.bundle.trip.id);
  const add = useAddPlace(view.bundle.trip.id);
  const naming = useRef(false);
  const push = usePushTimes(view.bundle.trip.id);
  const planItems = view.days.flatMap((d) => d.plans).find((p) => p.plan.id === target.dayPlanId)?.items ?? [];
  const shiftable = !!item.startTime && !isFixed(item);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={t("menu", { name: item.name })}
        data-rename
        className="-my-1 grid size-8 shrink-0 place-items-center self-start rounded-md text-mute opacity-60 outline-none group-hover:opacity-100 hover:bg-sunk focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-action data-[state=open]:opacity-100"
      >
        <MoreHorizontal className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-60"
        // the field takes over once the menu has let go of the focus
        onCloseAutoFocus={(e) => {
          if (!naming.current) return;
          naming.current = false;
          e.preventDefault();
          onRename();
        }}
      >
        <DropdownMenuItem onSelect={() => openDetails(item.id)}>
          <Info /> {t("details")}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => void (naming.current = true)}>
          <Pencil /> {t("rename")}
        </DropdownMenuItem>
        {!item.reservationId && (
          <DropdownMenuItem onSelect={() => add.copy(item.id, { onError })}>
            <Copy /> {t("copy")}
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onSelect={() => toggleMulti(item.id)}>
          {picked ? <CheckSquare /> : <Square />} {picked ? t("deselect") : t("select")}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem disabled={index === 0} onSelect={() => step(index - 1)}>
          <ArrowUp /> {t("up")}
        </DropdownMenuItem>
        <DropdownMenuItem disabled={index >= count - 1} onSelect={() => step(index + 1)}>
          <ArrowDown /> {t("down")}
        </DropdownMenuItem>
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>{t("moveTo")}</DropdownMenuSubTrigger>
          <DropdownMenuSubContent className="max-h-[min(70vh,480px)] w-64 overflow-y-auto">
            <MoveToItems
              current={targetKey(target)}
              onPick={(x) =>
                placer.append([item.id], x.target, {
                  onSuccess: () => toast.success(t("moved", { count: 1, target: x.label })),
                  onError,
                })
              }
            />
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        {shiftable && (
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>
              <Clock className="size-4 text-mute" /> {t("shift")}
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent className="w-64">
              <p className="px-2 py-1.5 text-[12.5px] text-mute">{t("shiftHint")}</p>
              {SHIFTS.map((m) => (
                <DropdownMenuItem key={m} onSelect={() => push(planItems, item.id, m)}>
                  {t("shiftBy", { minutes: m })}
                </DropdownMenuItem>
              ))}
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        )}
        <DropdownMenuSeparator />
        {/* the promise, not mutate's onError: this row is gone by the time a save fails */}
        <DropdownMenuItem variant="destructive" onSelect={() => void del.mutateAsync(item.id).catch(onError)}>
          <Trash2 /> {t("delete")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
