"use client";
/** The Checklists tab: packing and to-do lists with assignees and optional prices. */
import { Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { Segmented, TextInput } from "@/components/form";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useDeleteChecklist, useSaveChecklist } from "@/data/checklist-hooks";
import { stillToBuy } from "@/domain/checklist-ops";
import type { Checklist, TripBundle } from "@/domain/types";
import { Section } from "@/features/overview/Section";
import { canEdit, useRole } from "@/features/planner/role";
import { fmtMoney } from "@/lib/format";
import { bySortKey, keyBetween } from "@/lib/order";
import { AddItem, ChecklistRow } from "./ChecklistRow";

export function Checklists({ bundle }: { bundle: TripBundle }) {
  const t = useTranslations("checklists");
  const editable = canEdit(useRole(bundle));
  const lists = bySortKey(bundle.checklists);
  return (
    <div className="grid gap-5 px-[max(3vw,14px)] pt-5 pb-16">
      {lists.length === 0 && <p className="text-mute">{t("none")}</p>}
      {lists.map((c) => (
        <List key={c.id} bundle={bundle} list={c} editable={editable} />
      ))}
      {editable && <NewList bundle={bundle} after={lists.at(-1)?.sortKey ?? null} />}
    </div>
  );
}

function List({ bundle, list, editable }: { bundle: TripBundle; list: Checklist; editable: boolean }) {
  const t = useTranslations("checklists");
  const del = useDeleteChecklist(bundle.trip.id);
  const items = bySortKey(list.items);
  const done = items.filter((i) => i.done).length;
  const left = [...stillToBuy(list)].map(([cur, n]) => fmtMoney(n, cur)).join(" · ");
  return (
    <Section title={list.title} seed={list.id}>
      <div className="-mt-2 mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13.5px] text-mute">
        <span>{t(`kind.${list.kind}`)}</span>
        <span data-progress>{t("progress", { done, total: items.length })}</span>
        {left && <span data-left>{t("stillToBuy", { amount: left })}</span>}
        {editable && (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="ghost" size="sm" className="ml-auto min-h-9" aria-label={t("deleteList", { name: list.title })}>
                <Trash2 />
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{t("deleteTitle", { name: list.title })}</AlertDialogTitle>
                <AlertDialogDescription>{t("deleteBody", { count: items.length })}</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
                <AlertDialogAction onClick={() => del.mutate(list.id, { onError: (e) => toast.error(e.message) })}>{t("delete")}</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
      </div>
      <ul className="grid divide-y divide-line" aria-label={list.title}>
        {items.map((i) => (
          <ChecklistRow key={i.id} bundle={bundle} listId={list.id} item={i} editable={editable} />
        ))}
      </ul>
      {editable && <AddItem bundle={bundle} list={list} />}
    </Section>
  );
}

function NewList({ bundle, after }: { bundle: TripBundle; after: string | null }) {
  const t = useTranslations("checklists");
  const save = useSaveChecklist(bundle.trip.id);
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<Checklist["kind"]>("packing");
  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    save.mutate(
      { id: crypto.randomUUID(), tripId: bundle.trip.id, dayId: null, title: title.trim(), kind, sortKey: keyBetween(after, null) },
      { onError: (err) => toast.error(err.message) },
    );
    setTitle("");
  }
  return (
    <form onSubmit={submit} className="flex flex-wrap items-center gap-2 rounded-[14px] border border-dashed border-line p-4">
      <TextInput aria-label={t("newName")} placeholder={t("newName")} value={title} onChange={(e) => setTitle(e.target.value)} className="min-w-48 flex-1" />
      <Segmented label={t("newKind")} value={kind} onChange={setKind}
        options={[{ value: "packing", label: t("kind.packing") }, { value: "todo", label: t("kind.todo") }]} />
      <Button type="submit" className="h-11" disabled={!title.trim()}>
        <Plus /> {t("newList")}
      </Button>
    </form>
  );
}
