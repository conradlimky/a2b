/** Fixture checklist writes, with the database's same-trip checks. */
import { withChecklist, withChecklistItem, withoutChecklist, withoutChecklistItem } from "@/domain/checklist-ops";
import { RepoError, type TripRepository } from "../types";
import { tripFor, write } from "./access";
import { load } from "./store";

type Methods = Pick<TripRepository, "saveChecklist" | "deleteChecklist" | "saveChecklistItem" | "deleteChecklistItem">;
const CODE = /^[A-Z]{3}$/;

export const checklistMethods: Methods = {
  async saveChecklist(c) {
    const s = load();
    const { b, i } = tripFor(s, c.tripId, "editor");
    if (s.trips.some((t) => t.trip.id !== c.tripId && t.checklists.some((x) => x.id === c.id))) throw new RepoError("forbidden", "That checklist belongs to another trip.");
    if (c.dayId && !b.days.some((d) => d.id === c.dayId)) throw new RepoError("invalid", "That day is on another trip.");
    if (!c.title.trim()) throw new RepoError("invalid", "A checklist needs a name.");
    write(s, i, withChecklist(b, c));
  },
  async deleteChecklist(tripId, id) {
    const s = load();
    const { b, i } = tripFor(s, tripId, "editor");
    write(s, i, withoutChecklist(b, id));
  },
  async saveChecklistItem(tripId, checklistId, item) {
    const s = load();
    const { b, i } = tripFor(s, tripId, "editor");
    if (!b.checklists.some((c) => c.id === checklistId)) throw new RepoError("invalid", "The item and its checklist must be on the same trip.");
    if (item.assigneeId && !b.members.some((m) => m.id === item.assigneeId)) throw new RepoError("invalid", "The assignee must be on the trip.");
    if (item.amount != null && !(item.amount >= 0)) throw new RepoError("invalid", "Amounts are never negative.");
    if (item.currency != null && !CODE.test(item.currency)) throw new RepoError("invalid", "Currencies are 3-letter codes.");
    if (item.qty != null && !(Number.isInteger(item.qty) && item.qty >= 1 && item.qty <= 99)) throw new RepoError("invalid", "Quantities go from 1 to 99.");
    if (item.shop != null && !(item.shop.length >= 1 && item.shop.length <= 200)) throw new RepoError("invalid", "A shop's name has up to 200 characters.");
    write(s, i, withChecklistItem(b, { checklistId, item }));
  },
  async deleteChecklistItem(tripId, id) {
    const s = load();
    const { b, i } = tripFor(s, tripId, "editor");
    write(s, i, withoutChecklistItem(b, id));
  },
};
