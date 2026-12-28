"use client";
/** Add or edit a booking: fields per type, local times with a time zone at each end. */
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Field, NativeSelect, Segmented, TextInput } from "@/components/form";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { useUpdateItem } from "@/data/hooks";
import { useSaveReservation } from "@/data/triplog-hooks";
import type { Item, Reservation, TripBundle } from "@/domain/types";
import { providers } from "@/providers/registry";
import { endWords } from "./describe";
import { fromDraft, type Draft } from "./draft";
import { RES_TYPES, TRANSPORT } from "./icons";

export interface FormState {
  /** null = new */
  reservation: Reservation | null;
  draft: Draft;
  /** the "to book" item this booking was started from */
  fromItem: Item | null;
}

const ZONES: string[] = typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : [];
const LOCATED = ["lodging", "restaurant", "activity", "car_rental", "other"];

export function BookingForm({ bundle, state, onClose }: { bundle: TripBundle; state: FormState | null; onClose: () => void }) {
  const t = useTranslations("triplog");
  return (
    <Sheet open={!!state} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>{state?.reservation ? t("form.editTitle") : t("form.newTitle")}</SheetTitle>
          <SheetDescription className="sr-only">{t("form.description")}</SheetDescription>
        </SheetHeader>
        {state && <Body key={state.reservation?.id ?? "new"} bundle={bundle} state={state} onClose={onClose} />}
      </SheetContent>
    </Sheet>
  );
}

function Body({ bundle, state, onClose }: { bundle: TripBundle; state: FormState; onClose: () => void }) {
  const t = useTranslations("triplog");
  const tripId = bundle.trip.id;
  const save = useSaveReservation(tripId);
  const updateItem = useUpdateItem(tripId);
  const [f, setF] = useState<Draft>(state.draft);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setF((x) => ({ ...x, [k]: v }));
  const [a, b] = endWords(f.type);
  const transport = TRANSPORT.includes(f.type);
  const words = { a: t(`role.${a}`), b: t(`role.${b}`) };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const r0 = state.reservation;
    const base = { id: r0?.id ?? crypto.randomUUID(), tripId, lat: r0?.lat ?? null, lng: r0?.lng ?? null };
    const out = fromDraft(f, base, bundle.trip.currency);
    if (!out.ok) return setError(t(`form.${out.error}`, { tz: out.tz ?? "" }));
    setError(null);
    let r = out.r;
    // put stays and tables on the map: look the address (or name) up when it changed
    const query = r.details.address || r.title;
    const moved = !r0 || (r0.details.address ?? "") !== (r.details.address ?? "") || r.lat == null;
    if (LOCATED.includes(r.type) && moved && query) {
      setBusy(true);
      const hit = await providers().places.resolveText(query, bundle.trip.center).catch(() => null);
      setBusy(false);
      if (hit) r = { ...r, lat: hit.location.lat, lng: hit.location.lng, details: { ...r.details, address: r.details.address || hit.address } };
    }
    save.save(r, f.onItinerary, {
      onSuccess: () => toast.success(t("saved")),
      onError: (err) => toast.error(err.message),
    });
    if (state.fromItem && state.fromItem.bookingStatus !== "booked")
      updateItem.mutate({ id: state.fromItem.id, patch: { bookingStatus: "booked" } }, { onError: (err) => toast.error(err.message) });
    onClose();
  }

  const end = (k: "start" | "end") => {
    const word = t(`noun.${k === "start" ? a : b}`);
    return (
      <fieldset className="grid grid-cols-[1fr_8.25rem] gap-2 rounded-lg border-2 border-line p-3">
        <legend className="px-1 text-[13.5px] font-semibold">{word}</legend>
        <Field label={t("form.date", { end: word })}>
          {(id) => <TextInput id={id} type="date" value={f[`${k}Date`]} onChange={(e) => set(`${k}Date`, e.target.value)} />}
        </Field>
        <Field label={t("form.time", { end: word })}>
          {(id) => <TextInput id={id} type="time" value={f[`${k}Time`]} onChange={(e) => set(`${k}Time`, e.target.value)} />}
        </Field>
        <Field label={t("form.tz", { end: word })} hint={t("form.tzHint")} className="col-span-2">
          {(id, hint) => (
            <TextInput id={id} aria-describedby={hint} list="a2b-zones" autoComplete="off" spellCheck={false}
              value={f[`${k}Tz`]} onChange={(e) => set(`${k}Tz`, e.target.value)} />
          )}
        </Field>
      </fieldset>
    );
  };

  return (
    <form onSubmit={submit} className="grid gap-3 px-4 pb-8" noValidate>
      <datalist id="a2b-zones">
        {ZONES.map((z) => (
          <option key={z} value={z} />
        ))}
      </datalist>
      <Row>
        <Field label={t("form.type")}>
          {(id) => (
            <NativeSelect id={id} value={f.type} onChange={(e) => set("type", e.target.value as Draft["type"])}>
              {RES_TYPES.map((x) => (
                <option key={x} value={x}>
                  {t(`types.${x}`)}
                </option>
              ))}
            </NativeSelect>
          )}
        </Field>
        <Field label={t("form.title")}>
          {(id) => <TextInput id={id} required maxLength={200} value={f.title} placeholder={t("form.titlePlaceholder")} onChange={(e) => set("title", e.target.value)} />}
        </Field>
      </Row>
      <Row>
        <Field label={t("form.confirmationNo")}>
          {(id) => <TextInput id={id} maxLength={60} value={f.confirmationNo} onChange={(e) => set("confirmationNo", e.target.value)} />}
        </Field>
        <Field label={t("form.provider")}>
          {(id) => <TextInput id={id} maxLength={120} value={f.providerName} onChange={(e) => set("providerName", e.target.value)} />}
        </Field>
      </Row>
      {transport && (
        <>
          {f.type === "flight" && (
            <Field label={t("form.flightNo")}>
              {(id) => <TextInput id={id} maxLength={8} value={f.flightNo} onChange={(e) => set("flightNo", e.target.value)} className="w-40" />}
            </Field>
          )}
          <Row>
            <Field label={t("form.fromCode")} hint={t("form.codeHint")}>
              {(id, h) => <TextInput id={id} aria-describedby={h} maxLength={5} value={f.fromCode} onChange={(e) => set("fromCode", e.target.value)} />}
            </Field>
            <Field label={t("form.fromName")}>
              {(id) => <TextInput id={id} maxLength={80} value={f.fromName} onChange={(e) => set("fromName", e.target.value)} />}
            </Field>
            <Field label={t("form.toCode")}>
              {(id) => <TextInput id={id} maxLength={5} value={f.toCode} onChange={(e) => set("toCode", e.target.value)} />}
            </Field>
            <Field label={t("form.toName")}>
              {(id) => <TextInput id={id} maxLength={80} value={f.toName} onChange={(e) => set("toName", e.target.value)} />}
            </Field>
          </Row>
        </>
      )}
      {!transport && (
        <Field label={t("form.address")}>
          {(id) => <TextInput id={id} maxLength={200} value={f.address} onChange={(e) => set("address", e.target.value)} />}
        </Field>
      )}
      {end("start")}
      {end("end")}
      <Row>
        <Field label={f.type === "lodging" || f.type === "restaurant" ? t("form.guests") : t("form.seats")}>
          {(id) =>
            f.type === "lodging" || f.type === "restaurant" ? (
              <TextInput id={id} type="number" min={1} max={99} value={f.guests} onChange={(e) => set("guests", e.target.value)} />
            ) : (
              <TextInput id={id} maxLength={60} value={f.seats} onChange={(e) => set("seats", e.target.value)} />
            )
          }
        </Field>
        <div className="grid content-start gap-1.5 sm:col-span-2">
          <span aria-hidden className="text-[13.5px] font-semibold">{t("form.status")}</span>
          <Segmented label={t("form.status")} value={f.status} onChange={(v) => set("status", v)}
            options={[{ value: "confirmed", label: t("form.confirmed") }, { value: "needs_review", label: t("form.needsReview") }]} />
        </div>
        <Field label={t("form.cost")}>
          {(id) => <TextInput id={id} type="number" min={0} step="any" inputMode="decimal" value={f.cost} onChange={(e) => set("cost", e.target.value)} />}
        </Field>
        <Field label={t("form.currency")}>
          {(id) => <TextInput id={id} maxLength={3} placeholder={bundle.trip.currency} value={f.currency} onChange={(e) => set("currency", e.target.value)} />}
        </Field>
      </Row>
      <Field label={t("form.notes")}>
        {(id) => <Textarea id={id} rows={3} maxLength={2000} value={f.notes} onChange={(e) => set("notes", e.target.value)} />}
      </Field>
      <label className="flex min-h-11 items-start gap-2.5 text-[14.5px]">
        <input type="checkbox" className="mt-1 size-4 accent-[var(--action)]" checked={f.onItinerary} onChange={(e) => set("onItinerary", e.target.checked)} />
        <span>
          <b className="font-semibold">{t("form.onItinerary")}</b>
          <span className="block text-[12.5px] text-mute">
            {["restaurant", "activity", "other"].includes(f.type) ? t("form.onItineraryHintOne") : t("form.onItineraryHint", words)}
          </span>
        </span>
      </label>
      {error && (
        <p role="alert" className="rounded-lg bg-warnbg px-3 py-2 text-[14px] font-semibold text-warn">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onClose}>
          {t("cancel")}
        </Button>
        <Button type="submit" disabled={busy}>
          {t("form.save")}
        </Button>
      </div>
    </form>
  );
}

const Row = ({ children }: { children: ReactNode }) => <div className="grid gap-3 sm:grid-cols-2">{children}</div>;
