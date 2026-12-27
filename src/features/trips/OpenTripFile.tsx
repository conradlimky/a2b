"use client";
/** Home, demo only (D104): open a trip saved on another device; asks before replacing the one here. */
import { FolderOpen } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { toast } from "sonner";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { MAX_TRIP_FILE, type TripFile } from "@/domain/trip-file";
import { fmtDay } from "@/lib/format";
import { dateInTz } from "@/domain/today";

export function OpenTripFile() {
  const t = useTranslations("home.file");
  const tc = useTranslations("common");
  const input = useRef<HTMLInputElement>(null);
  const [ask, setAsk] = useState<{ file: TripFile; replaces: string } | null>(null);

  const open = async (file: TripFile) => {
    try {
      const { openTripFile } = await import("@/data/fixture/trip-file");
      openTripFile(file);
      // a fresh start: nothing kept in memory (undo, cached copies) fits the new version
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign(`/trips/${file.bundle.trip.id}`);
    } catch (e) {
      toast.error(tc("error", { message: e instanceof Error ? e.message : String(e) }));
    }
  };
  const pick = async (f: File | undefined) => {
    if (!f) return;
    if (f.size > MAX_TRIP_FILE) return toast.error(t("bad"));
    const { checkTripFile } = await import("@/data/fixture/trip-file");
    const got = checkTripFile(await f.text());
    if (!got) return toast.error(t("bad"));
    if (got.replaces != null) setAsk({ file: got.file, replaces: got.replaces });
    else await open(got.file);
  };

  return (
    <>
      <button type="button" onClick={() => input.current?.click()} className="inline-flex min-h-11 items-center gap-1.5 text-[16px] font-bold underline-offset-4 hover:underline">
        <FolderOpen aria-hidden className="size-5" /> {t("open")}
      </button>
      <input
        ref={input} type="file" accept=".json,application/json" hidden data-trip-file
        onChange={(e) => {
          void pick(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <AlertDialog open={!!ask} onOpenChange={(o) => !o && setAsk(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("replaceTitle", { title: ask?.replaces ?? "" })}</AlertDialogTitle>
            <AlertDialogDescription>
              {ask && t("replaceBody", {
                when: `${fmtDay(dateInTz(Date.parse(ask.file.savedAt), ask.file.bundle.trip.timezone))}, ${new Intl.DateTimeFormat("en-GB", { timeStyle: "short", timeZone: ask.file.bundle.trip.timezone }).format(Date.parse(ask.file.savedAt))}`,
              })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{tc("cancel")}</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => ask && void open(ask.file)}>{t("replace")}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
