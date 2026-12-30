"use client";
/** Add or edit an expense: amount in any currency (rate stored with it), who paid, how it's split. */
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Field, NativeSelect, Segmented, TextInput } from "@/components/form";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useDeleteExpense, useSaveExpense } from "@/data/budget-hooks";
import { useSession } from "@/data/hooks";
import { CATEGORIES, fromMinor, isCurrency } from "@/domain/budget";
import type { SplitType, TripBundle } from "@/domain/types";
import { CURRENCIES } from "@/lib/cities";
import { fmtShortDate } from "@/lib/format";
import { providers } from "@/providers/registry";
import { checkDraft, draftToExpense, expenseToDraft, newExpenseDraft, resetValues, type ExpenseDraft } from "./expense-draft";
import { useExpenseSheet } from "./expense-sheet";
import { fmt } from "./money";

const SPLITS: SplitType[] = ["equal", "exact", "percent", "shares"];

export function ExpenseSheet({ bundle }: { bundle: TripBundle }) {
  const t = useTranslations("budget");
  const open = useExpenseSheet((s) => s.open);
  const close = useExpenseSheet((s) => s.close);
  const s = useSession();
  const me = s.status === "ready" ? (s.user?.id ?? null) : null;
  const editing = open && "expense" in open;
  const draft = !open ? null : "expense" in open ? expenseToDraft(open.expense, bundle) : newExpenseDraft(bundle, me, open.prefill);
  return (
    <Sheet open={!!open} onOpenChange={(o) => !o && close()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>{editing ? t("form.editTitle") : t("form.newTitle")}</SheetTitle>
          <SheetDescription className="sr-only">{t("form.description", { currency: bundle.trip.currency })}</SheetDescription>
        </SheetHeader>
        {draft && <Body key={draft.id ?? JSON.stringify(draft)} bundle={bundle} initial={draft} onClose={close} />}
      </SheetContent>
    </Sheet>
  );
}

function Body({ bundle, initial, onClose }: { bundle: TripBundle; initial: ExpenseDraft; onClose: () => void }) {
  const t = useTranslations("budget");
  const tc = useTranslations("common");
  const trip = bundle.trip;
  const save = useSaveExpense(trip.id);
  const del = useDeleteExpense(trip.id);
  const [d, setD] = useState(initial);
  const set = <K extends keyof ExpenseDraft>(k: K, v: ExpenseDraft[K]) => setD((x) => ({ ...x, [k]: v }));
  // the old currency's rate must not stay behind: Save waits for the new one
  const setCurrency = (currency: string) =>
    setD((x) => ({ ...x, currency, rate: currency === trip.currency ? "1" : currency === initial.currency ? initial.rate : "", rateNote: "" }));
  const people = bundle.members.filter((m) => m.status === "active");
  const check = checkDraft(d, trip.currency);
  // nobody to split with, unless an older expense says otherwise
  const solo = people.length === 1 && initial.splitType === "equal" && initial.paidBy === people[0].id && initial.values[people[0].id] === "1";
  const foreign = d.currency !== trip.currency;
  const linked = d.itemId ? bundle.items.find((i) => i.id === d.itemId)?.name : d.reservationId ? bundle.reservations.find((r) => r.id === d.reservationId)?.title : null;

  // a new foreign amount gets today's rate for its date; the rate is then stored with the expense
  const needRate = foreign && isCurrency(d.currency) && (initial.currency !== d.currency || initial.id === null);
  const typedRate = useRef(false); // a rate typed while the lookup is out stays
  useEffect(() => {
    if (!needRate) return;
    let live = true;
    typedRate.current = false;
    providers().fx.rate(d.currency, trip.currency, d.date).then(
      (r) => live && !typedRate.current && setD((x) => ({ ...x, rate: String(Number(r.rate.toPrecision(6))), rateNote: t("form.rateFrom", { source: r.source, date: fmtShortDate(r.date) }) })),
      () => live && !typedRate.current && setD((x) => ({ ...x, rateNote: t("form.rateUnknown") })),
    );
    return () => {
      live = false;
    };
  }, [needRate, d.currency, d.date, trip.currency, t]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!check.ok) return;
    save.mutate(draftToExpense(d, trip.id, trip.currency), {
      onSuccess: () => toast.success(t("form.saved")),
      onError: (err) => toast.error(tc("error", { message: err.message })),
    });
    onClose();
  }

  const status = check.ok
    ? t("form.addsUp")
    : check.reason === "exact"
      ? t("form.leftAmount", { amount: fmt(check.diff ?? 0, d.currency) })
      : check.reason === "percent"
        ? t("form.leftPercent", { n: check.diff ?? 0 })
        : t(`form.need.${check.reason}`);

  return (
    <form onSubmit={submit} className="grid gap-4 px-4 pb-8">
      <Field label={t("form.what")}>
        {(id) => <TextInput id={id} value={d.description} onChange={(e) => set("description", e.target.value)} required />}
      </Field>
      <div className="grid grid-cols-[1fr_7rem] gap-2">
        <Field label={t("form.amount")}>
          {(id) => <TextInput id={id} inputMode="decimal" value={d.amount} onChange={(e) => set("amount", e.target.value)} required />}
        </Field>
        <Field label={t("form.currency")}>
          {(id) => (
            <TextInput id={id} list="a2b-currencies" value={d.currency} maxLength={3}
              onChange={(e) => setCurrency(e.target.value.toUpperCase())} />
          )}
        </Field>
        <datalist id="a2b-currencies">{[...new Set([trip.currency, trip.homeCurrency ?? "", ...CURRENCIES])].filter(Boolean).map((c) => <option key={c} value={c} />)}</datalist>
      </div>
      {foreign && (
        <Field label={t("form.rate", { from: d.currency, to: trip.currency })} hint={d.rateNote || undefined}>
          {(id, hint) => <TextInput id={id} aria-describedby={hint} inputMode="decimal" value={d.rate}
            onChange={(e) => {
              typedRate.current = true;
              set("rate", e.target.value);
            }} />}
        </Field>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Field label={t("form.date")}>
          {(id) => <TextInput id={id} type="date" value={d.date} onChange={(e) => set("date", e.target.value)} required />}
        </Field>
        <Field label={t("form.category")}>
          {(id) => (
            <NativeSelect id={id} value={d.category} onChange={(e) => set("category", e.target.value as ExpenseDraft["category"])}>
              {CATEGORIES.map((c) => <option key={c} value={c}>{t(`cat.${c}`)}</option>)}
            </NativeSelect>
          )}
        </Field>
      </div>
      {!solo && (
        <>
          <Field label={t("form.paidBy")}>
            {(id) => (
              <NativeSelect id={id} value={d.paidBy} onChange={(e) => set("paidBy", e.target.value)}>
                {people.map((m) => <option key={m.id} value={m.id}>{m.displayName}</option>)}
              </NativeSelect>
            )}
          </Field>
          <fieldset className="grid gap-2">
            <legend className="mb-1.5 text-[13.5px] font-semibold">{t("form.split")}</legend>
            <Segmented label={t("form.split")} value={d.splitType}
              options={SPLITS.map((s) => ({ value: s, label: t(`split.${s}`) }))}
              onChange={(s) => setD((x) => ({ ...x, splitType: s, values: resetValues(x, bundle, s) }))} />
            <ul className="grid gap-1.5" aria-label={t("form.people")}>
              {people.map((m) => {
                const part = check.ok ? check.each.get(m.id) ?? 0 : null;
                return (
                  <li key={m.id} className="grid min-h-11 grid-cols-[1fr_7.5rem_6.5rem] items-center gap-2">
                    <span className="truncate font-semibold">{m.displayName}</span>
                    {d.splitType === "equal" ? (
                      <input type="checkbox" className="size-5 justify-self-start accent-[var(--action)]" aria-label={t("form.includes", { name: m.displayName })}
                        checked={d.values[m.id] === "1"} onChange={(e) => set("values", { ...d.values, [m.id]: e.target.checked ? "1" : "0" })} />
                    ) : (
                      <TextInput inputMode="decimal" aria-label={t(`form.valueFor.${d.splitType}`, { name: m.displayName })}
                        value={d.values[m.id] ?? ""} onChange={(e) => set("values", { ...d.values, [m.id]: e.target.value })} />
                    )}
                    <span className="text-right text-[13.5px] text-mute tabular-nums">{part != null ? fmt(fromMinor(part, trip.currency), trip.currency) : ""}</span>
                  </li>
                );
              })}
            </ul>
          </fieldset>
        </>
      )}
      {!(solo && check.ok) && d.amount.trim() && <p role="status" className={check.ok ? "text-[13.5px] text-mute" : "text-[13.5px] font-semibold text-warn"}>{status}</p>}
      {linked && (
        <p className="flex items-center justify-between gap-2 rounded-lg bg-sunk px-3 py-2 text-[13.5px]">
          <span>{t("form.for", { name: linked })}</span>
          <Button type="button" variant="ghost" size="sm" onClick={() => setD((x) => ({ ...x, itemId: null, reservationId: null }))}>{t("form.unlink")}</Button>
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" className="h-11" disabled={!check.ok}>{tc("save")}</Button>
        <Button type="button" variant="outline" className="h-11" onClick={onClose}>{tc("cancel")}</Button>
        {d.id && (
          <Button type="button" variant="ghost" className="ml-auto h-11 text-warn" onClick={() => {
            del.mutate(d.id!, { onError: (err) => toast.error(tc("error", { message: err.message })) });
            onClose();
          }}>{t("form.delete")}</Button>
        )}
      </div>
    </form>
  );
}
