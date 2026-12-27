"use client";
/** One checklist item (tick, edit text / price / who, delete) and the "add an item" box. */
import { Money } from "@/features/budget/MoneyText";
import { Pencil, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { NativeSelect, TextInput } from "@/components/form";
import { Button } from "@/components/ui/button";
import { useDeleteChecklistItem, useSaveChecklistItem } from "@/data/checklist-hooks";
import { parseAmount } from "@/domain/budget";
import { parsePriced } from "@/domain/checklist-ops";
import type { Checklist, ChecklistItem, TripBundle } from "@/domain/types";
import { keyBetween } from "@/lib/order";
import { cn } from "@/lib/utils";


export function ChecklistRow({ bundle, listId, item, editable }: { bundle: TripBundle; listId: string; item: ChecklistItem; editable: boolean }) {
  const t = useTranslations("checklists");
  const tripId = bundle.trip.id;
  const save = useSaveChecklistItem(tripId);
  const del = useDeleteChecklistItem(tripId);
  const [editing, setEditing] = useState(false);
  const who = bundle.members.find((m) => m.id === item.assigneeId);
  const onError = (e: Error) => toast.error(e.message);
  const put = (next: ChecklistItem) => save.mutate({ checklistId: listId, item: next }, { onError });

  if (editing) return <EditRow bundle={bundle} item={item} onDone={(next) => { if (next) put(next); setEditing(false); }} />;
  return (
    <li className="flex min-h-12 items-center gap-3 py-1.5" data-check={item.text}>
      {/* uncontrolled: a controlled box would snap back for a frame before the optimistic update lands */}
      <input key={String(item.done)} type="checkbox" className="size-5 shrink-0 accent-[var(--action)]" defaultChecked={item.done} disabled={!editable}
        aria-label={item.text} onChange={(e) => put({ ...item, done: e.target.checked })} />
      <span className={cn("min-w-0 flex-1", item.done && "text-mute line-through")}>
        {(item.qty ?? 1) > 1 && <span className="num font-semibold">{item.qty} × </span>}
        {item.text}
      </span>
      {item.amount != null && item.currency && <Money amount={item.amount * (item.qty ?? 1)} currency={item.currency} className="text-[13.5px] text-mute" />}
      {who && <span className="rounded-full bg-sunk px-2 text-[12.5px] font-semibold" data-assignee>{who.displayName}</span>}
      {editable && (
        <span className="flex">
          <Button variant="ghost" size="icon" className="size-9" aria-label={t("edit", { name: item.text })} onClick={() => setEditing(true)}>
            <Pencil />
          </Button>
          <Button variant="ghost" size="icon" className="size-9" aria-label={t("remove", { name: item.text })} onClick={() => del.mutate(item.id, { onError })}>
            <Trash2 />
          </Button>
        </span>
      )}
    </li>
  );
}

function EditRow({ bundle, item, onDone }: { bundle: TripBundle; item: ChecklistItem; onDone: (next: ChecklistItem | null) => void }) {
  const t = useTranslations("checklists");
  const [text, setText] = useState(item.text);
  const [amount, setAmount] = useState(item.amount != null ? String(item.amount) : "");
  const [currency, setCurrency] = useState(item.currency ?? bundle.trip.currency);
  const [assignee, setAssignee] = useState(item.assigneeId ?? "");
  const people = bundle.members.filter((m) => m.status === "active");
  function submit(e: React.FormEvent) {
    e.preventDefault();
    const n = amount.trim() ? parseAmount(amount) : null;
    if (!text.trim() || (n != null && !(n >= 0))) return;
    onDone({ ...item, text: text.trim(), amount: n, currency: n != null ? currency : null, assigneeId: assignee || null });
  }
  return (
    <li className="py-2">
      <form onSubmit={submit} className="grid gap-2 sm:grid-cols-[1fr_6rem_5rem_9rem]">
        <TextInput aria-label={t("text")} value={text} onChange={(e) => setText(e.target.value)} autoFocus />
        <TextInput aria-label={t("price")} placeholder={t("price")} inputMode="decimal" pattern="[\d, ]*\.?\d*" value={amount} onChange={(e) => setAmount(e.target.value)} />
        <TextInput aria-label={t("currency")} value={currency} maxLength={3} onChange={(e) => setCurrency(e.target.value.toUpperCase())} />
        <NativeSelect aria-label={t("who")} value={assignee} onChange={(e) => setAssignee(e.target.value)}>
          <option value="">{t("nobody")}</option>
          {people.map((m) => <option key={m.id} value={m.id}>{m.displayName}</option>)}
        </NativeSelect>
        <div className="flex gap-2 sm:col-span-4">
          <Button type="submit" className="h-11">{t("save")}</Button>
          <Button type="button" variant="outline" className="h-11" onClick={() => onDone(null)}>{t("cancel")}</Button>
        </div>
      </form>
    </li>
  );
}

export function AddItem({ bundle, list }: { bundle: TripBundle; list: Checklist }) {
  const t = useTranslations("checklists");
  const save = useSaveChecklistItem(bundle.trip.id);
  const [text, setText] = useState("");
  const last = list.items.reduce<string | null>((m, i) => (m == null || i.sortKey > m ? i.sortKey : m), null);
  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    const p = parsePriced(text, bundle.trip.currency);
    save.mutate(
      { checklistId: list.id, item: { id: crypto.randomUUID(), ...p, done: false, assigneeId: null, sortKey: keyBetween(last, null) } },
      { onError: (err) => toast.error(err.message) },
    );
    setText("");
  }
  return (
    <form onSubmit={submit} className="mt-2">
      <TextInput aria-label={t("addTo", { name: list.title })} placeholder={t("addHint")} value={text} onChange={(e) => setText(e.target.value)} />
    </form>
  );
}
