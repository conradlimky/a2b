"use client";
import { MapPin, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState, type KeyboardEvent } from "react";
import { inputClass } from "@/components/form";
import type { Destination } from "@/domain/trip-ops";
import { searchCities } from "@/lib/cities";
import { cn } from "@/lib/utils";

/** Combobox: pick known cities (with time zone and currency) or add any free-text place. */
export function DestinationPicker({
  value,
  onChange,
}: {
  value: Destination[];
  onChange: (d: Destination[]) => void;
}) {
  const t = useTranslations("newTrip");
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const listId = useId();
  const chosen = new Set(value.map((d) => d.name.toLowerCase()));
  const cities = searchCities(q).filter(
    (c) => !chosen.has(c.name.toLowerCase()),
  );
  const free =
    q.trim() &&
    !cities.some((c) => c.name.toLowerCase() === q.trim().toLowerCase())
      ? q.trim()
      : null;
  const options: Destination[] = [...cities, ...(free ? [{ name: free }] : [])];

  const add = (d: Destination) => {
    if (!chosen.has(d.name.toLowerCase())) onChange([...value, d]);
    setQ("");
    setActive(0);
  };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown")
      setActive((a) => Math.min(options.length - 1, a + 1));
    else if (e.key === "ArrowUp") setActive((a) => Math.max(0, a - 1));
    else if (e.key === "Enter" && options[active]) add(options[active]);
    else if (e.key === "Backspace" && !q && value.length)
      onChange(value.slice(0, -1));
    else return;
    e.preventDefault();
  };

  return (
    <div className="grid gap-2">
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label={t("where")}>
          {value.map((d) => (
            <li
              key={d.name}
              className="inline-flex items-center gap-1 rounded-full bg-sunk py-1 pr-1 pl-3 text-[14px] font-semibold"
            >
              {d.name}
              {d.country && (
                <span className="font-normal text-mute">, {d.country}</span>
              )}
              <button
                type="button"
                aria-label={t("removeDest", { name: d.name })}
                onClick={() => onChange(value.filter((x) => x !== d))}
                className="grid size-7 place-items-center rounded-full hover:bg-line"
              >
                <X className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="relative">
        <input
          role="combobox"
          aria-expanded={options.length > 0}
          aria-controls={listId}
          aria-activedescendant={
            options[active] ? `${listId}-${active}` : undefined
          }
          aria-label={t("where")}
          autoFocus
          placeholder={t("wherePlaceholder")}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setActive(0);
          }}
          onKeyDown={onKey}
          className={cn(inputClass, "w-full")}
        />
        {options.length > 0 && (
          <ul
            id={listId}
            role="listbox"
            className="absolute inset-x-0 top-full z-10 mt-1 overflow-hidden rounded-lg border-2 border-line bg-surface shadow-lg"
          >
            {options.map((d, k) => (
              <li
                key={d.name}
                id={`${listId}-${k}`}
                role="option"
                aria-selected={k === active}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => add(d)}
                onMouseEnter={() => setActive(k)}
                className={cn(
                  "flex cursor-pointer items-center gap-2 px-3 py-2.5 text-[14.5px]",
                  k === active && "bg-sunk",
                )}
              >
                <MapPin aria-hidden className="size-4 text-mute" />
                {d.country ? (
                  <span>
                    <b className="font-semibold">{d.name}</b>{" "}
                    <span className="text-mute">{d.country}</span>
                  </span>
                ) : (
                  <span>{t("addFree", { name: d.name })}</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
