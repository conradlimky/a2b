"use client";
/** "Optimise route" for one day plan: preview the quicker order and the time saved, then apply (undoable). */
import { Route } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useTripMutation } from "@/data/hooks";
import { repository } from "@/data/index";
import { applyItemUpdates, type ItemUpdate } from "@/domain/plan-ops";
import {
  anchored,
  canOptimise,
  dayEnds,
  optimiseStops,
  reorder,
} from "@/domain/optimise";
import type { Item } from "@/domain/types";
import { fmtDuration } from "@/lib/time";
import type { RoutableMode } from "@/providers/routing/types";
import { providers } from "@/providers/registry";
import type { OptimiseResult } from "@/providers/optimiser/types";
import type { DayView, PlanView } from "./derive";

export function useApplyOrder(tripId: string) {
  return useTripMutation<ItemUpdate[]>(
    tripId,
    (us) => repository().updateItems(tripId, us),
    applyItemUpdates,
    () => ({ key: "optimise", toast: true }),
  );
}

export function OptimiseButton({
  tripId,
  view,
  plan,
  mode,
  label,
}: {
  tripId: string;
  view: DayView;
  plan: PlanView;
  mode: RoutableMode;
  label: string;
}) {
  const t = useTranslations("optimise");
  const apply = useApplyOrder(tripId);
  const [open, setOpen] = useState(false);
  const [ends, setEnds] = useState(true);
  const hasTimed = plan.items.some((i) => i.startTime != null && !anchored(i));
  const [keepTimed, setKeepTimed] = useState(true);
  const [result, setResult] = useState<OptimiseResult | null>(null);
  const [busy, setBusy] = useState(false);
  const lodging = dayEnds(view.stays);
  const hasEnds = !!(lodging.start || lodging.end);
  if (!canOptimise(plan.items)) return null;

  async function run(useEnds: boolean, keep: boolean) {
    setBusy(true);
    setResult(null);
    try {
      const r = await providers().optimiser.optimise({
        stops: optimiseStops(plan.items, keep),
        mode,
        start: useEnds ? lodging.start : null,
        end: useEnds ? lodging.end : null,
      });
      setResult(r);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const byId = new Map(plan.items.map((i) => [i.id, i]));
  const better = result && result.originalSeconds - result.seconds >= 60;
  const newOrder: Item[] = result
    ? result.order.map((id) => byId.get(id)!).filter(Boolean)
    : [];

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        className="min-h-9"
        onClick={() => {
          setOpen(true);
          void run(ends && hasEnds, keepTimed && hasTimed);
        }}
      >
        <Route /> {t("button")}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("title", { day: label })}</DialogTitle>
            <DialogDescription>{t("description")}</DialogDescription>
          </DialogHeader>
          {hasEnds && (
            <label className="flex min-h-11 items-center gap-2 text-[14px]">
              <input
                type="checkbox"
                className="size-5 accent-[var(--action)]"
                checked={ends}
                onChange={(e) => {
                  setEnds(e.target.checked);
                  void run(e.target.checked, keepTimed && hasTimed);
                }}
              />
              {lodging.startName &&
              lodging.endName &&
              lodging.startName !== lodging.endName
                ? t("fromTo", {
                    start: lodging.startName,
                    end: lodging.endName,
                  })
                : t("fromAndBack", {
                    name: lodging.endName ?? lodging.startName ?? "",
                  })}
            </label>
          )}
          {hasTimed && (
            <label className="flex min-h-11 items-center gap-2 text-[14px]">
              <input
                type="checkbox"
                className="size-5 accent-[var(--action)]"
                checked={keepTimed}
                onChange={(e) => {
                  setKeepTimed(e.target.checked);
                  void run(ends && hasEnds, e.target.checked);
                }}
              />
              {t("keepTimed")}
            </label>
          )}
          {busy && <p className="text-mute">{t("working")}</p>}
          {result && (
            <>
              <p role="status" className="font-semibold" data-saving>
                {better
                  ? t("saves", {
                      saved: fmtDuration(
                        Math.round(
                          (result.originalSeconds - result.seconds) / 60,
                        ),
                      ),
                      before: fmtDuration(
                        Math.round(result.originalSeconds / 60),
                      ),
                      after: fmtDuration(Math.round(result.seconds / 60)),
                    })
                  : t("already")}
              </p>
              <ol className="grid gap-1 text-[14px]" aria-label={t("newOrder")}>
                {newOrder.map((it, k) => (
                  <li key={it.id} className="flex items-center gap-2">
                    <span className="num w-6 text-right text-mute">
                      {k + 1}
                    </span>
                    <span className="flex-1 truncate">{it.name}</span>
                    {optimiseStops([it], keepTimed)[0]?.locked && (
                      <span className="text-[12px] text-mute">
                        {t("stays")}
                      </span>
                    )}
                  </li>
                ))}
              </ol>
            </>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              className="h-11"
              onClick={() => setOpen(false)}
            >
              {t("cancel")}
            </Button>
            <Button
              className="h-11"
              disabled={!better || apply.isPending}
              onClick={() => {
                apply.mutate(reorder(plan.items, result!.order), {
                  onError: (e) => toast.error(e.message),
                });
                setOpen(false);
              }}
            >
              {t("apply")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
