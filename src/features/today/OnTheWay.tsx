"use client";
/** Things on the shopping list that a shop near one of the day's stops sells, to tick off there. */
import { useQueries } from "@tanstack/react-query";
import { MapPin } from "lucide-react";
import { useTranslations } from "next-intl";
import { countryOfTrip } from "@/country-guides";
import { qtyOf } from "@/domain/packing";
import { dateInTz } from "@/domain/today";
import type { Item } from "@/domain/types";
import type { DayView, TripView } from "@/features/planner/derive";
import { mapAppAt } from "@/features/planner/map-app";
import { neededFor, shopRun } from "@/features/shopping/advice";
import { useShopping } from "@/features/shopping/use-shopping";
import { fmtKm } from "@/lib/display";
import { hasLatLng, type LatLng } from "@/lib/geo";
import { providers } from "@/providers/registry";
import { useNow } from "./use-now";

/** `items` = the stops still ahead */
export function OnTheWay({ view, d, items }: { view: TripView; d: DayView; items: Item[] }) {
  const t = useTranslations("today");
  const now = useNow();
  const shop = useShopping(view.bundle);
  const { shopping, directions } = providers();
  const country = countryOfTrip(view.bundle.trip);
  const want = shop.items.filter((i) => !i.done);
  const tips = useQueries({ queries: want.map((i) => ({ queryKey: ["shopping", country, i.text], queryFn: () => shopping.tip({ text: i.text, country }), staleTime: Infinity })) });
  const going = items.filter((i): i is Item & LatLng => hasLatLng(i)).map((i) => ({ name: i.name, lat: i.lat, lng: i.lng, day: d.n }));
  // what's needed first comes first
  const due = new Map(want.map((i) => [i.id, neededFor(view.bundle, i.text, d.n)?.day ?? Infinity]));
  const things = want.map((item, k) => ({ item, shops: tips[k].data?.shops ?? [] })).sort((x, y) => Math.sign(due.get(x.item.id)! - due.get(y.item.id)!) || 0);
  const run = shopRun(things, shopping.branches, going);
  const over = d.date != null && d.date < dateInTz(now, d.tz);
  if (over || !run.length) return null;
  const maps = directions(mapAppAt(view.bundle.trip, going[0], d));
  return (
    <section aria-labelledby="today-shops" className="grid gap-3 rounded-2xl border-2 border-line p-3" data-on-the-way>
      <h3 id="today-shops" className="font-semibold">{t("shops")}</h3>
      {run.map((g) => (
        <div key={g.shop.name} data-shop={g.shop.name}>
          <div className="flex items-center gap-2">
            <p className="min-w-0 flex-1 text-[14px]">
              <b className="font-extrabold">{g.shop.name}</b> {g.shop.name !== g.stop.name && <span className="text-mute">{t("shopFrom", { distance: fmtKm(g.km * 1000), stop: g.stop.name })}</span>}
            </p>
            <a href={maps.placeUrl({ name: g.shop.local ?? g.shop.name, lat: g.lat, lng: g.lng })} target="_blank" rel="noreferrer" aria-label={t("shopMap", { name: g.shop.name })} className="grid size-11 shrink-0 place-items-center rounded-full text-action hover:bg-sunk">
              <MapPin aria-hidden className="size-5" />
            </a>
          </div>
          {[...new Set(g.items.map((i) => due.get(i.id)!))].map((day) => (
            <div key={day}>
              {g.items.some((i) => Number.isFinite(due.get(i.id))) && <p className="text-[13px] text-mute">{Number.isFinite(day) ? t("shopDue", { n: day }) : t("shopAny")}</p>}
              <ul className="flex flex-wrap gap-x-5">
                {g.items.filter((i) => due.get(i.id) === day).map((i) => (
                  <li key={i.id}>
                    <label className="flex min-h-11 items-center gap-2 font-semibold">
                      {shop.editable && <input type="checkbox" onChange={() => shop.save(i, { done: true })} className="size-5 shrink-0 accent-[var(--action)]" />}
                      <span className="[overflow-wrap:anywhere]">
                        {i.text}
                        {qtyOf(i) > 1 && ` ×${qtyOf(i)}`}
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      ))}
    </section>
  );
}
