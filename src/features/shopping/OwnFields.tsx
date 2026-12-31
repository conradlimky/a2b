"use client";
/** What one thing cost and the shop it's from, as somebody types them: on its card, and in the row once it's bought. */
import { useState } from "react";
import { TextInput } from "@/components/form";
import { parseAmount } from "@/domain/budget";
import type { ChecklistItem } from "@/domain/types";

interface Props {
  item: ChecklistItem;
  label: string;
  /** read out after the label, where several things have the same field */
  of?: string;
}
const Label = ({ label, of }: Pick<Props, "label" | "of">) => (
  <span className="shrink-0">
    {label}
    {of && <span className="sr-only">: {of}</span>}
  </span>
);
const row = "flex min-w-0 items-center gap-2 text-[14px] font-semibold";

export function OwnPrice({ item, label, of, fallback, onSave }: Props & { fallback: string; onSave: (amount: number | null, currency: string | null) => void }) {
  // only what's typed here; untouched, the field follows the saved price
  const [typed, setTyped] = useState<string | null>(null);
  const currency = item.currency ?? fallback;
  const commit = () => {
    if (typed == null) return;
    setTyped(null);
    const n = typed.trim() === "" ? null : parseAmount(typed);
    if (n != null && !(n >= 0 && Number.isFinite(n))) return;
    if (n !== item.amount) onSave(n, n == null ? null : currency);
  };
  return (
    <label className={row}>
      <Label label={label} of={of} />
      <TextInput inputMode="decimal" value={typed ?? item.amount ?? ""} onChange={(e) => setTyped(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} className="ml-auto w-28 text-right" />
      <span className="num text-mute">{currency}</span>
    </label>
  );
}

export function OwnShop({ item, label, of, onSave }: Props & { onSave: (shop: string | null) => void }) {
  const [typed, setTyped] = useState<string | null>(null);
  const commit = () => {
    if (typed == null) return;
    setTyped(null);
    const name = typed.trim() || null;
    if (name !== (item.shop ?? null)) onSave(name);
  };
  return (
    <label className={row}>
      <Label label={label} of={of} />
      <TextInput maxLength={200} value={typed ?? item.shop ?? ""} onChange={(e) => setTyped(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} className="min-w-0 flex-1" />
    </label>
  );
}
