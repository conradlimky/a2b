"use client";
/** The Checklists tab (D65): any number of named lists; rename by editing the title; delete with Undo. */
import { Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { TextInput } from "@/components/form";
import { Button } from "@/components/ui/button";
import { useDeleteChecklist, useSaveChecklist, useSaveChecklistItem } from "@/data/checklist-hooks";
import { stillToBuy, type ChecklistHead } from "@/domain/checklist-ops";
import type { Checklist, TripBundle } from "@/domain/types";
import { SnowCap } from "@/design/SnowCap";
import { Money } from "@/features/budget/MoneyText";
import { canEdit, useRole } from "@/features/planner/role";
import { bySortKey, keyBetween } from "@/lib/order";
import { AddItem, ChecklistRow } from "./ChecklistRow";
import { PackingIdeas } from "./PackingIdeas";

export function Checklists({ bundle }: { bundle: TripBundle }) {
  const t = useTranslations("checklists");
  const editable = canEdit(useRole(bundle));
  const lists = bySortKey(bundle.checklists);
  return (
    <div className="grid gap-5 px-[max(3vw,14px)] pt-5 pb-16">
      {editable && <PackingIdeas bundle={bundle} />}
      {lists.length === 0 && <p className="text-mute">{t("none")}</p>}
      {lists.map((c) => (
        <List key={c.id} bundle={bundle} list={c} editable={editable} />
      ))}
      {editable && <NewList bundle={bundle} after={lists.at(-1)?.sortKey ?? null} />}
    </div>
  );
}

const headOf = ({ id, tripId, dayId, title, kind, sortKey }: Checklist): ChecklistHead => ({ id, tripId, dayId, title, kind, sortKey });

function Title({ bundle, list, editable }: { bundle: TripBundle; list: Checklist; editable: boolean }) {
  const t = useTranslations("checklists");
  const save = useSaveChecklist(bundle.trip.id);
  const [title, setTitle] = useState(list.title);
  if (!editable) return <h2 className="a2b-title mb-3 text-[20px]">{list.title}</h2>;
  const commit = () => {
    const next = title.trim();
    if (!next) return setTitle(list.title);
    if (next !== list.title) {
      save.mutate({ ...headOf(list), title: next }, { onError: (e) => toast.error(e.message) });
    }
  };
  return (
    <h2 className="a2b-title mb-3 text-[20px]">
      <input
        aria-label={t("rename")}
        data-list-title
        value={title}
        maxLength={120}
        onChange={(e) => setTitle(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          if (e.key === "Escape") {
            setTitle(list.title);
            requestAnimationFrame(() => (e.target as HTMLInputElement).blur());
          }
        }}
        className="w-full rounded-md border border-transparent bg-transparent px-1 -mx-1 outline-none hover:border-line focus-visible:border-action"
      />
    </h2>
  );
}

function List({ bundle, list, editable }: { bundle: TripBundle; list: Checklist; editable: boolean }) {
  const t = useTranslations("checklists");
  const del = useDeleteChecklist(bundle.trip.id);
  const saveList = useSaveChecklist(bundle.trip.id);
  const saveItem = useSaveChecklistItem(bundle.trip.id);
  const items = bySortKey(list.items);
  const done = items.filter((i) => i.done).length;
  const left = [...stillToBuy(list)];
  const remove = () => {
    const copy = list;
    del.mutate(list.id, {
      onError: (e) => toast.error(e.message),
      onSuccess: () =>
        toast(t("deleted", { name: copy.title }), {
          action: {
            label: t("undo"),
            onClick: async () => {
              try {
                await saveList.mutateAsync(headOf(copy));
                for (const item of copy.items) await saveItem.mutateAsync({ checklistId: copy.id, item });
              } catch (e) {
                toast.error((e as Error).message);
              }
            },
          },
        }),
    });
  };
  return (
    <section aria-label={list.title} data-checklist={list.id} className="relative rounded-[14px] border border-line bg-surface p-5">
      <SnowCap seed={list.id} />
      <Title key={list.title} bundle={bundle} list={list} editable={editable} />
      <div className="-mt-2 mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13.5px] text-mute">
        <span data-progress>{t("progress", { done, total: items.length })}</span>
        {left.length > 0 && (
          <span data-left>
            {t.rich("stillToBuy", {
              amount: () => left.map(([cur, n], k) => <span key={cur}>{k > 0 && " · "}<Money amount={n} currency={cur} /></span>),
            })}
          </span>
        )}
        {editable && (
          <Button variant="ghost" size="sm" className="ml-auto min-h-9" aria-label={t("deleteList", { name: list.title })} onClick={remove}>
            <Trash2 />
          </Button>
        )}
      </div>
      <ul className="grid divide-y divide-line" aria-label={list.title}>
        {items.map((i) => (
          <ChecklistRow key={i.id} bundle={bundle} listId={list.id} item={i} editable={editable} />
        ))}
      </ul>
      {editable && <AddItem bundle={bundle} list={list} />}
    </section>
  );
}

function NewList({ bundle, after }: { bundle: TripBundle; after: string | null }) {
  const t = useTranslations("checklists");
  const save = useSaveChecklist(bundle.trip.id);
  const [title, setTitle] = useState("");
  const focusNew = useRef<string | null>(null);
  useEffect(() => {
    if (!focusNew.current) return;
    document.querySelector<HTMLInputElement>(`[data-checklist="${focusNew.current}"] [data-list-title]`)?.focus();
    focusNew.current = null;
  });
  function submit(e: React.FormEvent) {
    e.preventDefault();
    const id = crypto.randomUUID();
    focusNew.current = title.trim() ? null : id;
    save.mutate(
      { id, tripId: bundle.trip.id, dayId: null, title: title.trim() || t("untitled"), kind: "todo", sortKey: keyBetween(after, null) },
      { onError: (err) => toast.error(err.message) },
    );
    setTitle("");
  }
  return (
    <form onSubmit={submit} className="flex flex-wrap items-center gap-2 rounded-[14px] border border-dashed border-line p-4">
      <TextInput aria-label={t("newName")} placeholder={t("newName")} value={title} onChange={(e) => setTitle(e.target.value)} className="min-w-48 flex-1" />
      <Button type="submit" className="h-11">
        <Plus /> {t("newList")}
      </Button>
    </form>
  );
}
