"use client";
/** Shown while items are selected (Ctrl/⌘/Shift-click or the row menu): move them together, or clear. */
import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { toast } from "sonner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { usePlaceItems } from "@/data/planner-hooks";
import { usePlannerView } from "./dnd";
import { MoveToItems } from "./RowMenu";
import { usePlannerUi } from "./ui-store";

export function SelectionBar() {
  const t = useTranslations("dnd");
  const { view } = usePlannerView();
  const multi = usePlannerUi((s) => s.multi);
  const setMulti = usePlannerUi((s) => s.setMulti);
  const placer = usePlaceItems(view.bundle.trip.id);
  // drop ids that no longer exist (deleted elsewhere)
  const live = multi.filter((id) => view.bundle.items.some((i) => i.id === id));
  useEffect(() => {
    if (!live.length) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !e.defaultPrevented && setMulti([]);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [live.length, setMulti]);
  if (!live.length) return null;
  return (
    <div
      role="region"
      aria-label={t("selection")}
      className="sticky bottom-3 z-20 mx-auto mt-6 flex w-fit items-center gap-2 rounded-full bg-ink py-1.5 pr-1.5 pl-4 text-[14px] text-bg shadow-lg"
    >
      <span aria-live="polite" className="font-semibold">
        {t("selected", { count: live.length })}
      </span>
      <DropdownMenu>
        <DropdownMenuTrigger className="min-h-9 rounded-full bg-bg/15 px-3 font-semibold outline-none hover:bg-bg/25 focus-visible:ring-2 focus-visible:ring-bg">
          {t("moveTo")}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="center" side="top" className="max-h-[min(70vh,480px)] w-64 overflow-y-auto">
          <MoveToItems
            current={null}
            onPick={(x) => {
              setMulti([]);
              placer.append(live, x.target, {
                onSuccess: () => toast.success(t("moved", { count: live.length, target: x.label })),
                onError: (e) => toast.error(e.message),
              });
            }}
          />
        </DropdownMenuContent>
      </DropdownMenu>
      <button
        type="button"
        onClick={() => setMulti([])}
        aria-label={t("clear")}
        className="grid size-9 place-items-center rounded-full hover:bg-bg/20 focus-visible:ring-2 focus-visible:ring-bg focus-visible:outline-none"
      >
        <X className="size-4" />
      </button>
    </div>
  );
}
