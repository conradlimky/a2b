"use client";
/** Shared by the suitcase and the cart: the list on show and its writes; the first thing added starts a list if there is none. */
import { useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { toast } from "sonner";
import { useDeleteChecklistItem, useSaveChecklist, useSaveChecklistItem } from "@/data/checklist-hooks";
import { keys } from "@/data/hooks";
import { headOf, type ChecklistHead } from "@/domain/checklist-ops";
import { qtyOf } from "@/domain/packing";
import type { Checklist, ChecklistItem, TripBundle } from "@/domain/types";
import { canEdit, useRole } from "@/features/planner/role";
import { bySortKey, keyBetween, keyForIndex } from "@/lib/order";

/** lists being made, by trip and kind, so a second quick thing joins the first one's list */
const starting = new Map<string, Promise<string>>();
/** the last sort key given out on each list: a save reaches the cache a moment later */
const given = new Map<string, string>();

export function useGoodsList(bundle: TripBundle, pick: (b: TripBundle) => Checklist[], listId: string | null, fresh: { title: string; kind: Checklist["kind"] }) {
  const editable = canEdit(useRole(bundle));
  const tripId = bundle.trip.id;
  const qc = useQueryClient();
  const saveList = useSaveChecklist(tripId);
  const saveItem = useSaveChecklistItem(tripId);
  const del = useDeleteChecklistItem(tripId);
  const lists = useMemo(() => pick(bundle), [pick, bundle]);
  const shown = (from: Checklist[]) => from.find((l) => l.id === listId) ?? from[0] ?? null;
  const list = shown(lists);
  const items = useMemo(() => bySortKey(list?.items ?? []), [list]);
  const onError = (e: Error) => toast.error(e.message);
  // the newest copy, not the one on screen: two quick edits can both come before the page redraws
  const now = () => qc.getQueryData<TripBundle>(keys.trip(tripId)) ?? bundle;
  const latest = (item: ChecklistItem) => now().checklists.flatMap((l) => l.items).find((i) => i.id === item.id) ?? item;
  const save = (item: ChecklistItem, change: Partial<ChecklistItem>) =>
    list && saveItem.mutate({ checklistId: list.id, item: { ...latest(item), ...change } }, { onError });
  return {
    editable,
    lists,
    list,
    items,
    save,
    count(item: ChecklistItem, by: number) {
      const had = qtyOf(latest(item));
      const qty = Math.min(99, Math.max(1, had + by));
      if (qty !== had) save(item, { qty });
    },
    /** between its new neighbours on screen, which may have hidden ones (bought, packed elsewhere) between them */
    move(id: string, before: string | null, after: string | null) {
      const all = bySortKey(shown(pick(now()))?.items ?? []);
      const item = all.find((i) => i.id === id);
      const rest = all.filter((i) => i.id !== id);
      const at = (x: string | null) => rest.findIndex((i) => i.id === x);
      const to = at(before) >= 0 ? at(before) + 1 : at(after);
      if (item && to >= 0) save(item, { sortKey: keyForIndex(rest, to) });
    },
    remove: (item: ChecklistItem) => del.mutate(item.id, { onError }),
    /** the new thing's id */
    async addItem(fields: Partial<ChecklistItem> & { text: string }): Promise<string | undefined> {
      if (!fields.text.trim()) return;
      try {
        const key = `${tripId} ${fresh.kind}`;
        let made = starting.get(key);
        let id = shown(pick(now()))?.id;
        if (!made && !id) {
          const fresher = crypto.randomUUID();
          const after = bySortKey(now().checklists).at(-1)?.sortKey ?? null;
          made = saveList.mutateAsync({ id: fresher, tripId, dayId: null, ...fresh, sortKey: keyBetween(after, null) }).then(() => fresher).finally(() => starting.delete(key));
          starting.set(key, made);
        }
        if (made) id = await made;
        if (!id) return;
        const last = bySortKey(now().checklists.find((l) => l.id === id)?.items ?? []).at(-1)?.sortKey ?? null;
        const before = given.get(id);
        const sortKey = keyBetween(before && (!last || before > last) ? before : last, null);
        given.set(id, sortKey);
        const item: ChecklistItem = { id: crypto.randomUUID(), done: false, assigneeId: null, amount: null, currency: null, sortKey, ...fields };
        saveItem.mutate({ checklistId: id, item }, { onError });
        return item.id;
      } catch (e) {
        onError(e as Error);
      }
    },
    /** `change` gets the newest copy of the list; null = nothing to save */
    saveHead(change: (l: Checklist) => Partial<ChecklistHead> | null) {
      const l = shown(pick(now()));
      const to = l && change(l);
      if (to) saveList.mutate({ ...headOf(l), ...to }, { onError });
    },
  };
}
