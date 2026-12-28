"use client";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { Field, Segmented, TextInput } from "@/components/form";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useChangeDates } from "@/data/hooks";
import {
  itemsOnRemovedDays,
  MAX_DAYS,
  tripLength,
  type DateChange,
  type ShrinkStrategy,
} from "@/domain/trip-ops";
import type { TripBundle } from "@/domain/types";
import { fmtDateRange } from "@/lib/format";

/** Change start/end (or the day count of an undated trip). Shortening asks what to do with planned stops. */
export function DatesEditor({
  bundle,
  canEdit,
}: {
  bundle: TripBundle;
  canEdit: boolean;
}) {
  const t = useTranslations("overview");
  const tn = useTranslations("newTrip");
  const tc = useTranslations("common");
  const { trip } = bundle;
  const [editing, setEditing] = useState(false);
  const [mode, setMode] = useState<"dates" | "days">(
    trip.startDate ? "dates" : "days",
  );
  const [start, setStart] = useState(trip.startDate ?? "");
  const [end, setEnd] = useState(trip.endDate ?? "");
  const [days, setDays] = useState(trip.numDays);
  const [pending, setPending] = useState<{
    change: DateChange;
    removedDays: number;
    items: number;
  } | null>(null);
  const mutate = useChangeDates(bundle);

  const run = (change: DateChange, strategy: ShrinkStrategy) =>
    mutate.mutate(
      { change, strategy },
      {
        onSuccess: () => {
          toast.success(t("datesChanged"));
          setEditing(false);
          setPending(null);
        },
        onError: (e) => toast.error(tc("error", { message: e.message })),
      },
    );

  const apply = () => {
    const change: DateChange =
      mode === "dates"
        ? { startDate: start, endDate: end, numDays: tripLength(start, end, 1) }
        : { startDate: null, endDate: null, numDays: days };
    const n = tripLength(change.startDate, change.endDate, change.numDays);
    const affected = itemsOnRemovedDays(bundle, n).length;
    if (affected > 0)
      setPending({
        change,
        removedDays: bundle.days.length - n,
        items: affected,
      });
    else run(change, "delete");
  };
  const bad =
    mode === "dates"
      ? !start || !end || end < start || tripLength(start, end, 1) > MAX_DAYS
      : days < 1 || days > MAX_DAYS;

  return (
    <div className="grid gap-3">
      <p className="num text-[15px]">
        {trip.startDate
          ? fmtDateRange(trip.startDate, trip.endDate)
          : t("datesUndated", { count: trip.numDays })}
      </p>
      {canEdit && !editing && (
        <Button
          variant="outline"
          className="h-11 w-fit"
          onClick={() => {
            // from the trip as it is now, not from an edit that was cancelled
            setMode(trip.startDate ? "dates" : "days");
            setStart(trip.startDate ?? "");
            setEnd(trip.endDate ?? "");
            setDays(trip.numDays);
            setEditing(true);
          }}
        >
          {trip.startDate ? t("changeDates") : t("setDates")}
        </Button>
      )}
      {editing && (
        <div className="grid gap-3 rounded-lg bg-sunk p-3">
          <Segmented
            label={t("dates")}
            value={mode}
            onChange={setMode}
            options={[
              { value: "dates", label: tn("pickDates") },
              { value: "days", label: tn("dontKnow") },
            ]}
          />
          {mode === "dates" ? (
            <div className="grid grid-cols-2 gap-3">
              <Field label={tn("start")}>
                {(id) => (
                  <TextInput
                    id={id}
                    type="date"
                    value={start}
                    onChange={(e) => setStart(e.target.value)}
                  />
                )}
              </Field>
              <Field label={tn("end")}>
                {(id) => (
                  <TextInput
                    id={id}
                    type="date"
                    min={start || undefined}
                    value={end}
                    onChange={(e) => setEnd(e.target.value)}
                  />
                )}
              </Field>
              {start && end && end < start && (
                <p className="col-span-2 text-[13px] text-warn">
                  {tn("endBeforeStart")}
                </p>
              )}
              {start && end && tripLength(start, end, 1) > MAX_DAYS && (
                <p className="col-span-2 text-[13px] text-warn">
                  {tn("tooLong", { count: MAX_DAYS })}
                </p>
              )}
            </div>
          ) : (
            <Field label={tn("howMany")}>
              {(id) => (
                <TextInput
                  id={id}
                  type="number"
                  min={1}
                  max={MAX_DAYS}
                  value={days}
                  onChange={(e) => setDays(Number(e.target.value))}
                  className="w-28"
                />
              )}
            </Field>
          )}
          <div className="flex gap-2">
            <Button
              className="h-11"
              disabled={bad || mutate.isPending}
              onClick={apply}
            >
              {t("apply")}
            </Button>
            <Button
              variant="outline"
              className="h-11"
              onClick={() => setEditing(false)}
            >
              {tc("cancel")}
            </Button>
          </div>
        </div>
      )}
      <AlertDialog
        open={!!pending}
        onOpenChange={(o) => !o && setPending(null)}
      >
        {pending && (
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {t("shrinkTitle", { count: pending.removedDays })}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {t("shrinkBody", {
                  items: pending.items,
                  count: pending.removedDays,
                })}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="gap-2">
              <AlertDialogCancel>{tc("cancel")}</AlertDialogCancel>
              <Button
                variant="destructive"
                className="h-11"
                disabled={mutate.isPending}
                onClick={() => run(pending.change, "delete")}
              >
                {t("shrinkDelete")}
              </Button>
              <Button
                className="h-11"
                disabled={mutate.isPending}
                onClick={() => run(pending.change, "move")}
              >
                {t("shrinkMove")}
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        )}
      </AlertDialog>
    </div>
  );
}
