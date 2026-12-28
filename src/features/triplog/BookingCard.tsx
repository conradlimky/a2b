"use client";
import type { ReactNode } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useDeleteReservation, useSaveReservation } from "@/data/triplog-hooks";
import type { Attachment, Reservation } from "@/domain/types";
import { Money } from "@/features/budget/MoneyText";
import { Attachments } from "./Attachments";
import { describeBooking } from "./describe";
import { RES_ICON } from "./icons";

export function BookingCard({ r, tripTz, currency, files, editable, onEdit, extra }: {
  r: Reservation; tripTz: string; currency: string; files: Attachment[]; editable: boolean; onEdit: () => void;
  /** e.g. the expense button */
  extra?: ReactNode;
}) {
  const t = useTranslations("triplog");
  const del = useDeleteReservation(r.tripId);
  const save = useSaveReservation(r.tripId);
  const Icon = RES_ICON[r.type];
  const lines = describeBooking(r, (k, v) => t(k, v), tripTz);
  return (
    <li data-booking={r.id} className="flex gap-3 panel-flat p-3.5">
      <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-sunk text-violet">
        <Icon className="size-[18px]" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-start gap-2">
          <h3 className="min-w-0 flex-1 leading-snug font-semibold">
            {r.title}
            <span className="ml-2 text-[12.5px] font-medium text-mute">{t(`types.${r.type}`)}</span>
          </h3>
          {editable && (
            <div className="-mt-1.5 -mr-1.5 flex">
              <Button variant="ghost" size="icon" className="size-9" aria-label={t("editFor", { title: r.title })} onClick={onEdit}>
                <Pencil aria-hidden />
              </Button>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="ghost" size="icon" className="size-9" aria-label={t("deleteFor", { title: r.title })}>
                    <Trash2 aria-hidden />
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>{t("deleteTitle")}</AlertDialogTitle>
                    <AlertDialogDescription>{files.length ? t("deleteBodyFiles", { title: r.title, count: files.length }) : t("deleteBodyUndo", { title: r.title })}</AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={() => del.mutate(r.id, { onError: (e) => toast.error(e.message) })}
                    >
                      {t("delete")}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          )}
        </div>
        {lines && (
          <p className="num mt-0.5 text-[14.5px] !whitespace-normal" data-span>
            {lines.main}
          </p>
        )}
        <p className="mt-0.5 flex flex-wrap gap-x-2.5 text-[13px] text-mute">
          {lines?.detail && <span className="num">{lines.detail}</span>}
          {lines?.zones && <span>{lines.zones}</span>}
          {r.confirmationNo && <span className="num">{t("confirmation", { code: r.confirmationNo })}</span>}
          {r.cost != null && <Money amount={r.cost} currency={r.currency ?? currency} />}
          {r.status === "needs_review" && <span className="rounded bg-warnbg px-1.5 font-semibold text-warn">{t("needsReview")}</span>}
        </p>
        {r.notes && <p className="mt-1 line-clamp-3 text-[13px] text-mute">{r.notes}</p>}
        {editable && r.status === "needs_review" && (
          <Button variant="outline" className="mt-2" aria-label={t("confirmReviewFor", { title: r.title })}
            onClick={() => save.save({ ...r, status: "confirmed" }, true, { onSuccess: () => toast.success(t("reviewed", { title: r.title })), onError: (e) => toast.error(e.message) })}>
            {t("confirmReview")}
          </Button>
        )}
        <div className={files.length ? undefined : "flex flex-wrap items-center gap-x-3"}>
          <Attachments tripId={r.tripId} reservationId={r.id} title={r.title} files={files} editable={editable} />
          {extra && <div className="mt-2">{extra}</div>}
        </div>
      </div>
    </li>
  );
}
