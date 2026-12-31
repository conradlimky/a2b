"use client";
import { Crosshair, Link2, Loader2, MapPin, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState, type KeyboardEvent } from "react";
import { toast } from "sonner";
import { inputClass } from "@/components/form";
import { useAddPlace, useDeleteItem } from "@/data/hooks";
import { placeFromDetails, type NewPlace, type Target } from "@/domain/item-ops";
import { usePlannerUi } from "@/features/planner/ui-store";
import type { LatLng } from "@/lib/geo";
import { cn } from "@/lib/utils";
import { linkIn, sharedText } from "./parse";
import { useSearchRegion, type Scope } from "./search-region";
import { usePlaceSearch } from "./usePlaceSearch";

interface Option {
  key: string;
  icon: "pin" | "link" | "place";
  title: string;
  secondary?: string;
  run: () => Promise<NewPlace | null>;
}

const round = (n: number) => n.toFixed(5).replace(/0+$/, "").replace(/\.$/, "");

/** "Add a place" box for one day plan or list: search, paste a map link, type lat, lng, drop a pin, or add just a name with "+" (no pin, D134). */
export function AddPlace({ tripId, target, targetLabel, bias }: { tripId: string; target: Target; targetLabel: string; bias: LatLng | null }) {
  const t = useTranslations("places");
  const tc = useTranslations("common");
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [active, setActive] = useState(0);
  const listId = useId();
  const { region, scope, within, setScope } = useSearchRegion(tripId, bias, open);
  const search = usePlaceSearch(text, bias, within);
  const add = useAddPlace(tripId);
  const del = useDeleteItem(tripId);

  const options: Option[] = [];
  const p = search.parsed;
  if (p?.kind === "coords")
    options.push({ key: "coords", icon: "pin", title: t("pinAt", { lat: round(p.location.lat), lng: round(p.location.lng) }), run: async () => ({ name: "", ...p.location }) });
  if (p?.kind === "link" && p.location) {
    const provider = t(p.provider);
    const loc = p.location;
    options.push({
      key: "link",
      icon: "link",
      title: p.name ? t("fromLink", { name: p.name, provider }) : t("linkPin", { provider }),
      secondary: `${round(loc.lat)}, ${round(loc.lng)}`,
      run: async () => ({ name: p.name ?? "", ...loc, urls: [linkIn(text) ?? text.trim()] }),
    });
  }
  for (const s of search.suggestions)
    options.push({
      key: s.providerPlaceId,
      icon: "place",
      title: s.name,
      secondary: s.secondary,
      run: async () => {
        const d = await search.pick(s.providerPlaceId);
        return d ? placeFromDetails(d) : { name: s.name, ...s.location };
      },
    });

  async function choose(o: Option) {
    // empty the box first, so a second Enter can't add it again
    setText("");
    setActive(0);
    const place = await o.run();
    if (!place) return;
    const id = add.add(target, place, { onError: (e) => toast.error(e.message) });
    const name = place.name || t("pinAt", { lat: round(place.lat ?? 0), lng: round(place.lng ?? 0) });
    toast.success(t("added", { name, target: targetLabel }), { id: "a2b-undo", action: { label: t("undo"), onClick: () => del.mutate(id) } });
  }

  const showEmpty = text.trim().length >= 2 && !search.pending && !search.loading && !options.length && !search.failed && p?.kind !== "unresolved";
  const typed = p ? "" : text.trim();
  const nameOnly: Option = { key: "name", icon: "place", title: typed, run: async () => ({ name: typed, lat: null, lng: null }) };

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") setActive((a) => Math.min(options.length - 1, a + 1));
    else if (e.key === "ArrowUp") setActive((a) => Math.max(0, a - 1));
    else if (e.key === "Enter" && options[active]) void choose(options[active]);
    // only once the search has had its say, so a quick Enter doesn't lose the pin
    else if (e.key === "Enter" && typed && (search.failed || showEmpty)) void choose(nameOnly);
    else if (e.key === "Escape") {
      setOpen(false);
      setText("");
    }
    else return;
    e.preventDefault();
  };

  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} aria-label={t("addTo", { target: targetLabel })} className="mt-2 inline-flex min-h-10 items-center gap-1.5 rounded-lg px-2 text-[14px] font-semibold text-action hover:bg-sunk">
        <Plus className="size-4" /> {t("add")}
      </button>
    );

  return (
    <div className="mt-2 grid gap-1.5">
      <div className="flex items-start gap-1.5">
      <div className="relative min-w-0 flex-1">
        <input
          role="combobox"
          aria-expanded={options.length > 0}
          aria-controls={listId}
          aria-activedescendant={options[active] ? `${listId}-${active}` : undefined}
          aria-label={t("addTo", { target: targetLabel })}
          placeholder={t("search")}
          autoFocus
          value={text}
          onChange={(e) => (setText(e.target.value), setActive(0))}
          onPaste={(e) => {
            // a text box joins pasted lines together, and the name would run into the address
            const shared = sharedText(e.clipboardData.getData("text"));
            if (!shared) return;
            e.preventDefault();
            setText(shared);
            setActive(0);
          }}
          onKeyDown={onKey}
          className={cn(inputClass, "w-full pr-9")}
        />
        {search.loading && <Loader2 aria-label={t("searching")} className="absolute top-3.5 right-3 size-4 animate-spin text-mute" />}
        {options.length > 0 && (
          <ul id={listId} role="listbox" className="absolute inset-x-0 top-full z-20 mt-1 max-h-80 overflow-auto rounded-lg border-2 border-line bg-surface shadow-lg">
            {options.map((o, k) => {
              const Icon = o.icon === "link" ? Link2 : o.icon === "pin" ? Crosshair : MapPin;
              return (
                <li
                  key={o.key}
                  id={`${listId}-${k}`}
                  role="option"
                  aria-selected={k === active}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => void choose(o)}
                  onMouseEnter={() => setActive(k)}
                  className={cn("flex cursor-pointer items-start gap-2 px-3 py-2.5 text-[14.5px]", k === active && "bg-sunk")}
                >
                  <Icon aria-hidden className="mt-0.5 size-4 shrink-0 text-mute" />
                  <span className="grid">
                    <b className="font-semibold">{o.title}</b>
                    {o.secondary && <span className="text-[13px] text-mute">{o.secondary}</span>}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
        <button type="button" disabled={!typed} onClick={() => void choose(nameOnly)} aria-label={t("addName")} title={t("addName")}
          className="inline-grid size-11 shrink-0 place-items-center rounded-lg bg-action text-action-ink hover:opacity-90 disabled:opacity-40">
          <Plus aria-hidden className="size-5" />
        </button>
      </div>
      {p?.kind === "unresolved" && <p className="text-[13px] text-warn">{t(p.provider === "google" ? "shortLink" : "noPlaceLink")}</p>}
      {search.failed && (
        <p role="status" className="flex flex-wrap items-center gap-x-2 text-[13px] text-warn">
          {t("noAnswer")}
          <button type="button" onClick={search.retry} className="min-h-10 rounded-lg px-2 text-[13.5px] font-semibold text-action hover:bg-sunk">
            {t("tryAgain")}
          </button>
        </p>
      )}
      {showEmpty && (region && scope !== "world" ? (
        <p className="flex flex-wrap items-center gap-x-2 text-[13px] text-mute">
          {t("noResultsIn", { region: scope === "area" ? region.area! : region.country })}
          <button type="button" onClick={() => setScope(scope === "area" ? "country" : "world")} className="min-h-10 rounded-lg px-2 text-[13.5px] font-semibold text-action hover:bg-sunk">
            {scope === "area" ? t("searchAll", { country: region.country }) : t("searchAnywhere")}
          </button>
        </p>
      ) : <p className="text-[13px] text-mute">{t("noResults")}</p>)}
      <div className="flex flex-wrap items-center gap-1">
        {region && (
          <label className="flex items-center gap-2 pl-1 text-[13.5px] text-mute">
            {t("searchIn")}
            <select value={scope} onChange={(e) => setScope(e.target.value as Scope)} className="min-h-10 max-w-44 rounded-lg border-2 border-line bg-surface px-2 font-semibold text-ink">
              {region.area && <option value="area">{region.area}</option>}
              <option value="country">{region.country}</option>
              <option value="world">{t("anywhere")}</option>
            </select>
          </label>
        )}
        <button
          type="button"
          onClick={() => usePlannerUi.getState().setPinDrop({ target, label: targetLabel })}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-lg px-2 text-[13.5px] font-semibold text-mute hover:bg-sunk hover:text-ink"
        >
          <Crosshair className="size-4" /> {t("dropPin")}
        </button>
        <button type="button" onClick={() => (setOpen(false), setText(""))} className="min-h-10 rounded-lg px-2 text-[13.5px] text-mute hover:bg-sunk">
          {tc("close")}
        </button>
      </div>
    </div>
  );
}
