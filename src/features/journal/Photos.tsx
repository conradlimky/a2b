"use client";
/**
 * A day's journal photos (M11, M16): the original's EXIF time and place pick the day and stop
 * (read here, never uploaded: the resized copy has no EXIF), then it's resized and uploaded.
 * Editors set a caption, the stop and the day; everyone sees them.
 */
import { ImagePlus, MapPin, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { NativeSelect, TextInput } from "@/components/form";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useAddPhoto, useDeletePhoto, usePhotoUrl, useUpdatePhoto } from "@/data/journal-hooks";
import { MAX_CAPTION_CHARS, type JournalPhoto } from "@/domain/journal";
import { matchPhoto, type MatchDay } from "@/domain/photo-match";
import type { Item } from "@/domain/types";
import { readExif, type PhotoMeta } from "@/lib/exif";
import { resizePhoto } from "./resize";

async function metaOf(f: File): Promise<PhotoMeta | null> {
  if (f.type !== "image/jpeg") return null;
  try {
    return readExif(await f.slice(0, 256 * 1024).arrayBuffer());
  } catch {
    return null;
  }
}

function Photo({ p, canEdit, alt, stops, days, nameOf }: { p: JournalPhoto; canEdit: boolean; alt: string } & Pick<Props, "stops" | "days" | "nameOf">) {
  const t = useTranslations("journal.photos");
  const { data: url } = usePhotoUrl(p);
  const del = useDeletePhoto(p.tripId);
  const update = useUpdatePhoto(p.tripId);
  const [caption, setCaption] = useState<string | null>(null);
  const stop = stops.find((i) => i.id === p.itemId);
  const save = (patch: Parameters<typeof update.mutate>[0]["patch"]) =>
    update.mutate({ id: p.id, patch }, { onSuccess: () => setCaption(null), onError: (e) => toast.error(e.message) });
  // the photo leaves this list at once, and mutate()'s callbacks go with it: a promise doesn't
  const remove = () => del.mutateAsync(p.id).catch((e: Error) => toast.error(e.message));
  const move = (dayId: string) =>
    update.mutateAsync({ id: p.id, patch: { dayId, itemId: null } }).then(
      () => toast(t("moved", { day: nameOf(dayId) })),
      (e: Error) => toast.error(e.message),
    );
  return (
    <li className="grid content-start gap-1.5" data-journal-photo>
      <div className="relative overflow-hidden rounded-lg border-2 border-line bg-sunk" style={{ aspectRatio: `${p.width} / ${p.height}` }}>
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element -- signed or data URLs, already resized
          <img src={url} alt={p.caption || alt} width={p.width} height={p.height} className="size-full object-cover" loading="lazy" />
        ) : (
          <Skeleton className="size-full" />
        )}
        {canEdit && (
          <AlertDialog>
            <AlertDialogTrigger aria-label={t("removeOne", { photo: alt })}
              className="absolute top-1.5 right-1.5 grid size-9 place-items-center rounded-full bg-black/55 text-white hover:bg-black/75">
              <Trash2 aria-hidden className="size-4" />
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{t("removeTitle")}</AlertDialogTitle>
                <AlertDialogDescription>{t("removeBody")}</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
                <AlertDialogAction onClick={remove}>{t("removeYes")}</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
      </div>
      {canEdit ? (
        <>
          <NativeSelect aria-label={t("stopFor", { photo: alt })} value={p.itemId ?? ""} className="h-10 text-[13.5px]" data-photo-stop
            onChange={(e) => {
              const v = e.target.value;
              if (days.some((d) => d.id === v)) move(v);
              else save({ itemId: v || null });
            }}>
            <option value="">{t("noStop")}</option>
            {stops.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
            <optgroup label={t("moveTo")}>
              {days.filter((d) => d.id !== p.dayId).map((d) => <option key={d.id} value={d.id}>{nameOf(d.id)}</option>)}
            </optgroup>
          </NativeSelect>
          <TextInput aria-label={t("captionFor", { photo: alt })} placeholder={t("caption")} maxLength={MAX_CAPTION_CHARS}
            value={caption ?? p.caption} className="h-10 text-[13.5px]"
            onChange={(e) => setCaption(e.target.value)}
            onBlur={() => (caption !== null && caption !== p.caption ? save({ caption }) : setCaption(null))} />
        </>
      ) : (
        (p.caption || stop) && (
          <p className="text-[13px]">
            {p.caption && <span className="block">{p.caption}</span>}
            {stop && <span className="inline-flex items-center gap-1 text-mute"><MapPin className="size-3" aria-hidden /> {stop.name}</span>}
          </p>
        )
      )}
    </li>
  );
}

interface Props {
  tripId: string;
  dayId: string;
  photos: JournalPhoto[];
  canEdit: boolean;
  dayName: string;
  /** every day with its stops, for matching by date, time and place */
  days: MatchDay[];
  /** this day's stops (every plan) */
  stops: Item[];
  /** "Day 4" for a day id, for the "put on another day" message */
  nameOf: (dayId: string) => string;
}

export function Photos({ tripId, dayId, photos, canEdit, dayName, days, stops, nameOf }: Props) {
  const t = useTranslations("journal.photos");
  const input = useRef<HTMLInputElement>(null);
  const add = useAddPhoto(tripId);
  const pick = async (list: FileList | null) => {
    for (const f of Array.from(list ?? [])) {
      try {
        const m = matchPhoto(await metaOf(f), dayId, days);
        const { image, size } = await resizePhoto(f);
        await add.mutateAsync({ dayId: m.dayId, itemId: m.itemId, image, size });
        if (m.dayId !== dayId) toast(t("otherDay", { name: f.name, day: nameOf(m.dayId) }));
      } catch (e) {
        const m = e instanceof Error ? e.message : "";
        toast.error(m === "not-image" ? t("notImage", { name: f.name }) : m === "too-large" ? t("tooLarge", { name: f.name }) : t("failed", { message: m }));
      }
    }
    if (input.current) input.current.value = "";
  };
  return (
    <div className="grid gap-2">
      {photos.length > 0 && (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {photos.map((p, k) => <Photo key={p.id} p={p} canEdit={canEdit} alt={t("alt", { day: dayName, n: k + 1 })} stops={stops} days={days} nameOf={nameOf} />)}
        </ul>
      )}
      {canEdit && (
        <div>
          <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" id={`photos-${dayId}`}
            onChange={(e) => pick(e.target.files)} />
          <label htmlFor={`photos-${dayId}`}
            className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border-2 border-line px-3 font-semibold text-action hover:bg-sunk focus-within:ring-2 focus-within:ring-action">
            <ImagePlus aria-hidden className="size-4" /> {add.isPending ? t("adding") : t("add")}
          </label>
          <p className="mt-1 text-[13px] text-mute">{t("hint")}</p>
        </div>
      )}
    </div>
  );
}
