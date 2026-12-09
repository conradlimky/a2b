"use client";
import { MoreHorizontal, Pencil, Trash2, HardDriveDownload } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { TextInput } from "@/components/form";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useDeleteTrip, useUpdateTrip } from "@/data/hooks";
import { SnowCap } from "@/design/SnowCap";
import type { TripSummary } from "@/domain/types";
import { fmtDateRange } from "@/lib/format";

export function TripCard({ trip, savedAt }: { trip: TripSummary; savedAt?: number }) {
  const t = useTranslations("home");
  const tc = useTranslations("common");
  const to = useTranslations("offline");
  const [dialog, setDialog] = useState<"rename" | "delete" | null>(null);
  const [title, setTitle] = useState(trip.title);
  const rename = useUpdateTrip(trip.id);
  const del = useDeleteTrip();
  const onError = (e: Error) =>
    toast.error(tc("error", { message: e.message }));

  return (
    <article className="relative rounded-[14px] border border-line bg-surface transition-shadow hover:border-action hover:shadow-[0_6px_20px_#0001]">
      <SnowCap seed={trip.id} />
      {/* the whole card opens the trip; the menu sits above the link */}
      <Link
        href={`/trips/${trip.id}`}
        className="grid gap-2.5 rounded-[14px] p-4 pr-14"
      >
        <h3 className="a2b-title text-[21px] leading-[1.15]">{trip.title}</h3>
        <p className="text-[14px] text-mute">{trip.destinationLabel}</p>
        <p className="num flex flex-wrap gap-x-3 text-[13.5px] text-mute">
          <span className="font-semibold text-ink">
            {trip.startDate
              ? fmtDateRange(trip.startDate, trip.endDate)
              : t("undated")}
          </span>
          <span>{t("days", { count: trip.numDays })}</span>
          <span>{t("stops", { count: trip.stopCount })}</span>
          <span>{t("people", { count: trip.memberCount })}</span>
        </p>
        {savedAt != null && (
          <p className="inline-flex items-center gap-1 text-[12.5px] text-mute" data-on-device>
            <HardDriveDownload aria-hidden className="size-3.5" /> {to("savedOffline")}
          </p>
        )}
      </Link>
      {trip.myRole !== "viewer" && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon-lg"
              aria-label={t("tripActions", { title: trip.title })}
              className="absolute top-3 right-3"
            >
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => setDialog("rename")}>
              <Pencil /> {t("rename")}
            </DropdownMenuItem>
            {trip.myRole === "owner" && (
              <DropdownMenuItem
                variant="destructive"
                onSelect={() => setDialog("delete")}
              >
                <Trash2 /> {t("delete")}
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      )}

      <Dialog
        open={dialog === "rename"}
        onOpenChange={(o) => !o && setDialog(null)}
      >
        <DialogContent>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              rename.mutate(
                { title: title.trim() },
                {
                  onSuccess: () => (
                    setDialog(null),
                    toast.success(t("renamed"))
                  ),
                  onError,
                },
              );
            }}
            className="grid gap-4"
          >
            <DialogHeader>
              <DialogTitle>{t("rename")}</DialogTitle>
            </DialogHeader>
            <TextInput
              aria-label={t("rename")}
              required
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              autoFocus
            />
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                className="h-11"
                onClick={() => setDialog(null)}
              >
                {tc("cancel")}
              </Button>
              <Button
                type="submit"
                className="h-11"
                disabled={rename.isPending}
              >
                {tc("save")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={dialog === "delete"}
        onOpenChange={(o) => !o && setDialog(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("deleteTitle", { title: trip.title })}
            </AlertDialogTitle>
            <AlertDialogDescription>{t("deleteBody")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{tc("cancel")}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() =>
                del.mutate(trip.id, {
                  onSuccess: () => toast.success(t("deleted")),
                  onError,
                })
              }
            >
              {t("delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </article>
  );
}
