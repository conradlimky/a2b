"use client";
/** Find in this trip: the button in the section bar, ⌘/Ctrl+K, and the box with its results. */
import { Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { groundStyle, SECTION } from "@/design/places";
import { SLOTS, type Slot } from "@/domain/packing";
import { fmt } from "@/features/budget/money";
import { usePackUi } from "@/features/packing/use-packing";
import type { TripView } from "@/features/planner/derive";
import { goToDay, goToRow, goToStop } from "@/features/planner/go-to";
import { TABS } from "@/features/planner/tabs";
import type { PlannerTab } from "@/features/planner/ui-store";
import { useCartUi } from "@/features/shopping/use-shopping";
import { clockText } from "@/lib/display";
import { fmtShortDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { findInTrip, type Hit } from "./search";

const SECTION_OF: Record<Hit["kind"], PlannerTab> = { day: "itinerary", stop: "itinerary", booking: "log", packing: "packing", shopping: "shopping", expense: "budget" };

export function Find({ view }: { view: TripView }) {
  const t = useTranslations("find");
  const [open, setOpen] = useState(false);
  const going = useRef(false);
  /** what had the focus, which gets it back when nothing was picked */
  const from = useRef<Element | null>(null);
  const show = () => {
    from.current = document.activeElement;
    setOpen(true);
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.shiftKey || e.altKey || e.key.toLowerCase() !== "k") return;
      // one box at a time: not over a form that's open
      if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return;
      e.preventDefault();
      show();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <>
      <Button variant="ghost" size="icon" className="size-11 shrink-0 text-ink" aria-label={t("open")} title={`${t("title")} (Ctrl/⌘+K)`} aria-haspopup="dialog" onClick={show}>
        <Search aria-hidden className="size-5" />
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          data-find
          aria-describedby={undefined}
          showCloseButton={false}
          className="top-[max(12px,8dvh)] flex max-h-[min(560px,70dvh)] translate-y-0 flex-col gap-0 overflow-hidden p-0 sm:max-w-lg"
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            // otherwise the place that was picked takes it
            if (!going.current && from.current instanceof HTMLElement) from.current.focus();
            going.current = false;
          }}
        >
          <DialogTitle className="sr-only">{t("title")}</DialogTitle>
          <Results
            view={view}
            onPick={(go) => {
              going.current = true;
              setOpen(false);
              go();
            }}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}

function Results({ view, onPick }: { view: TripView; onPick: (go: () => void) => void }) {
  const t = useTranslations("find");
  const ts = useTranslations("suitcase.slots");
  const tp = useTranslations("planner.tabs");
  const [q, setQ] = useState("");
  const [on, setOn] = useState(0);
  const list = useRef<HTMLUListElement>(null);
  const hits = useMemo(() => findInTrip(view, q, Object.fromEntries(SLOTS.map((s) => [s, ts(s)])) as Record<Slot, string>), [view, q, ts]);

  const where = (h: Hit): string[] => {
    switch (h.kind) {
      case "day":
        return [t("day", { n: h.day })];
      case "stop":
        return [t("day", { n: h.day }), h.plan ? t("plan", { label: h.plan }) : "", h.time ? clockText(h.time) : ""];
      case "booking":
        return [tp("log"), h.start ? fmtShortDate(h.start.slice(0, 10)) : "", h.code];
      case "packing":
        return [tp("packing"), h.slotName, h.qty > 1 ? t("times", { n: h.qty }) : ""];
      case "shopping":
        return [t(h.bought ? "bought" : "toBuy"), h.qty > 1 ? t("times", { n: h.qty }) : ""];
      case "expense":
        return [tp("budget"), fmtShortDate(h.date), fmt(h.amount, h.currency)];
    }
  };
  const pick = (h: Hit) =>
    onPick(() => {
      if (h.kind === "day") return goToDay(h.id);
      if (h.kind === "stop") return goToStop(view.bundle, h.id);
      if (h.kind === "packing") usePackUi.getState().set({ listId: h.listId, slot: h.slot, held: null });
      if (h.kind === "shopping") useCartUi.getState().set({ listId: h.listId });
      goToRow(SECTION_OF[h.kind], h.id);
    });
  const step = (to: number) => {
    if (!hits.length) return;
    const n = (to + hits.length) % hits.length;
    setOn(n);
    list.current?.children[n]?.scrollIntoView({ block: "nearest" });
  };

  return (
    <>
      <div className="flex items-center gap-2 px-4">
        <Search aria-hidden className="size-5 shrink-0 text-mute" />
        <input
          autoFocus
          role="combobox"
          aria-label={t("title")}
          aria-expanded={hits.length > 0}
          aria-controls="find-results"
          aria-activedescendant={hits[on] ? `find-${on}` : undefined}
          placeholder={t("title")}
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="go"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOn(0);
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === "ArrowDown") step(on + 1);
            else if (e.key === "ArrowUp") step(on - 1);
            else if (e.key === "Enter" && hits[on]) pick(hits[on]);
            else return;
            e.preventDefault();
          }}
          className="h-14 min-w-0 flex-1 bg-transparent text-[17px] font-semibold outline-none placeholder:font-normal placeholder:text-mute"
        />
      </div>
      <ul ref={list} id="find-results" role="listbox" aria-label={t("results")} className={cn("overflow-y-auto overscroll-contain", hits.length > 0 && "border-t-2 border-line p-1.5")}>
        {hits.map((h, i) => {
          const tab = SECTION_OF[h.kind];
          const Icon = TABS.find((x) => x.id === tab)!.icon;
          return (
            <li
              key={h.kind + h.id}
              id={`find-${i}`}
              role="option"
              aria-selected={i === on}
              data-hit={h.kind}
              onPointerMove={() => setOn(i)}
              onClick={() => pick(h)}
              className={cn("flex min-h-13 cursor-pointer items-center gap-3 rounded-xl px-2.5 py-1.5", i === on && "bg-sunk")}
            >
              <span aria-hidden className="ground grid size-9 shrink-0 place-items-center rounded-full border-2 border-edge" style={groundStyle(SECTION[tab])}>
                <Icon className="size-[18px]" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 leading-snug font-semibold [overflow-wrap:anywhere]">{h.name}</span>
                <span className="num block truncate text-[13px] text-mute">{where(h).filter(Boolean).join(" · ")}</span>
              </span>
            </li>
          );
        })}
      </ul>
      <p role="status" className={q.trim() && !hits.length ? "border-t-2 border-line p-4 text-mute" : "sr-only"}>
        {q.trim() && !hits.length ? t("none") : ""}
      </p>
    </>
  );
}
