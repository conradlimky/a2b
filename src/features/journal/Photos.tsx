"use client";
/** A day's journal photos: resized in the browser, then uploaded; editors can remove them. */
import { ImagePlus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef } from "react";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";
import { useAddPhoto, useDeletePhoto, usePhotoUrl } from "@/data/journal-hooks";
import type { JournalPhoto } from "@/domain/journal";
import { resizePhoto } from "./resize";

function Photo({ p, canEdit, alt }: { p: JournalPhoto; canEdit: boolean; alt: string }) {
  const t = useTranslations("journal.photos");
  const { data: url } = usePhotoUrl(p);
  const del = useDeletePhoto(p.tripId);
  return (
    <li className="relative overflow-hidden rounded-lg border border-line bg-sunk" style={{ aspectRatio: `${p.width} / ${p.height}` }} data-journal-photo>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element -- signed or data URLs, already resized
        <img src={url} alt={p.caption || alt} width={p.width} height={p.height} className="size-full object-cover" loading="lazy" />
      ) : (
        <Skeleton className="size-full" />
      )}
      {canEdit && (
        <button type="button" aria-label={t("remove")} onClick={() => del.mutate(p.id)}
          className="absolute top-1.5 right-1.5 grid size-9 place-items-center rounded-full bg-black/55 text-white hover:bg-black/75">
          <Trash2 aria-hidden className="size-4" />
        </button>
      )}
    </li>
  );
}

export function Photos({ tripId, dayId, photos, canEdit, dayName }: { tripId: string; dayId: string; photos: JournalPhoto[]; canEdit: boolean; dayName: string }) {
  const t = useTranslations("journal.photos");
  const input = useRef<HTMLInputElement>(null);
  const add = useAddPhoto(tripId);
  const pick = async (list: FileList | null) => {
    for (const f of Array.from(list ?? [])) {
      try {
        const { image, size } = await resizePhoto(f);
        await add.mutateAsync({ dayId, itemId: null, image, size });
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
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {photos.map((p, k) => <Photo key={p.id} p={p} canEdit={canEdit} alt={t("alt", { day: dayName, n: k + 1 })} />)}
        </ul>
      )}
      {canEdit && (
        <div>
          <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" id={`photos-${dayId}`}
            onChange={(e) => pick(e.target.files)} />
          <label htmlFor={`photos-${dayId}`}
            className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-line px-3 font-semibold text-action hover:bg-sunk focus-within:ring-2 focus-within:ring-action">
            <ImagePlus aria-hidden className="size-4" /> {add.isPending ? t("adding") : t("add")}
          </label>
          <p className="mt-1 text-[13px] text-mute">{t("hint")}</p>
        </div>
      )}
    </div>
  );
}
