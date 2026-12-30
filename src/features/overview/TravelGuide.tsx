"use client";
/** Travel guide (D128): a country's emergency numbers, essentials and the apps people there use. */
import { useQueries } from "@tanstack/react-query";
import { Check, ExternalLink, Phone, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { NativeSelect, Segmented } from "@/components/form";
import { countryGuide, loadCountryGuide, type CountryGuide } from "@/country-guides";
import type { TripView } from "@/features/planner/derive";
import { appGroups, countriesOf, emergencyCalls, ESSENTIALS, MARKS } from "./travel-guide";

const HEAD = "text-[13px] font-bold text-mute";

/** Nothing until a guide has arrived; nothing at all for a country without one, or when it can't be fetched. */
export function TravelGuide({ view }: { view: TripView }) {
  const codes = useMemo(() => countriesOf(view), [view]);
  const found = useQueries({
    queries: codes.map((cc) => ({
      queryKey: ["country-guide", cc],
      queryFn: () => loadCountryGuide(cc),
      // usually here already: a city's pack brings its country's guide along
      initialData: () => countryGuide(cc) ?? undefined,
      // a guide never changes; one that didn't arrive is asked for again
      staleTime: (q: { state: { data?: CountryGuide | null } }) => (q.state.data ? Infinity : 0),
      retry: false,
    })),
  });
  const guides = found.flatMap((q) => (q.data ? [q.data] : []));
  return guides.length ? <GuideCard guides={guides} /> : null;
}

export function GuideCard({ guides }: { guides: CountryGuide[] }) {
  const t = useTranslations("countryGuide");
  const [code, setCode] = useState(guides[0].code);
  const guide = guides.find((g) => g.code === code) ?? guides[0];
  const { essentials: e } = guide;
  const options = guides.map((g) => ({ value: g.code, label: g.name }));
  const calls = emergencyCalls(e.emergency);
  const rows = ESSENTIALS.flatMap((key) => {
    const value = key === "plugs" ? e.plugs && t("plugs", { types: e.plugs.types.join(", "), volts: e.plugs.volts, hz: e.plugs.hz }) : e[key]?.value;
    return value ? [{ key, value }] : [];
  });
  const groups = appGroups(guide.apps ?? []);
  return (
    <section className="panel-flat grid gap-4 p-5" aria-label={t("title")} data-travel-guide={guide.code}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h2 className="a2b-title text-[20px]">{t("title")}</h2>
        {guides.length === 1 && <p className="font-semibold text-mute">{guide.name}</p>}
        {guides.length > 1 && guides.length <= 4 && <Segmented value={guide.code} options={options} onChange={setCode} label={t("country")} />}
        {guides.length > 4 && (
          <NativeSelect aria-label={t("country")} value={guide.code} onChange={(ev) => setCode(ev.target.value)} className="max-w-full">
            {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </NativeSelect>
        )}
      </div>
      {calls.length > 0 && (
        <div className="grid gap-1.5">
          <h3 className={HEAD}>{t("emergency")}</h3>
          <ul className="flex flex-wrap gap-2" data-emergency>
            {calls.map((c) => (
              <li key={c.number} className="max-w-full">
                <a href={c.href} className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-full border-2 border-line px-3.5 py-1 font-semibold hover:border-edge hover:bg-sunk">
                  <Phone aria-hidden className="size-4 shrink-0 text-action" />
                  <span className="min-w-0 [overflow-wrap:anywhere]">{c.labels.join(", ")}</span>{" "}
                  <span className="num shrink-0 font-extrabold">{c.number}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
      {rows.length > 0 && (
        <div className="grid gap-1.5">
          <h3 className={HEAD}>{t("essentials")}</h3>
          <dl className="columns-[20rem] gap-8" data-essentials>
            {rows.map((r) => (
              <div key={r.key} className="grid break-inside-avoid grid-cols-[7.5rem_minmax(0,1fr)] gap-3 py-1">
                <dt className="text-[14px] text-mute">{t(`rows.${r.key}`)}</dt>
                <dd className="[overflow-wrap:anywhere]">{r.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
      {groups.length > 0 && (
        <div className="grid gap-1.5">
          <h3 className={HEAD}>{t("apps")}</h3>
          <div className="columns-[16rem] gap-8" data-apps>
            {groups.map((g) => (
              <div key={g.group} className="mb-3 break-inside-avoid" data-app-group={g.group}>
                <h4 className="font-extrabold">{t(`groups.${g.group}`)}</h4>
                <ul>
                  {g.apps.map((a) => (
                    <li key={a.name} className="py-1">
                      <a href={a.url} target="_blank" rel="noreferrer" className="group block min-h-11 [overflow-wrap:anywhere]">
                        <span className="font-semibold text-action group-hover:underline">{a.name}</span>
                        {a.local && a.local !== a.name && <span className="text-[14px] text-mute"> {a.local}</span>}
                        <ExternalLink aria-hidden className="ml-1.5 inline size-3.5 text-mute" />
                        <span className="block text-[14px]"> {a.does}</span>
                      </a>
                      {MARKS.some((m) => a[m] != null) && (
                        <ul className="flex flex-wrap gap-x-3 text-[12.5px] text-mute">
                          {MARKS.filter((m) => a[m] != null).map((m) => (
                            <li key={m} className="inline-flex items-center gap-0.5" data-mark={`${m}:${a[m] ? "yes" : "no"}`}>
                              {t(`marks.${m}`)}
                              {a[m] ? <Check aria-hidden className="size-3.5 text-ink" /> : <X aria-hidden className="size-3.5" />}
                              <span className="sr-only">: {t(a[m] ? "yes" : "no")}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
