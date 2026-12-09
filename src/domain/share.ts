/**
 * What a read-only share link shows: the plan and the map, without emails, money, confirmation
 * numbers, files, comments or private notes. Mirrors `get_shared_trip()` in the database.
 */
import type { TripBundle } from "./types";

export function redactForShare(b: TripBundle): TripBundle {
  return {
    trip: { ...b.trip, shareToken: null, budgetAmount: null, notes: "" },
    members: b.members
      .filter((m) => m.status === "active")
      .map((m) => ({ ...m, userId: null, inviteEmail: null, inviteToken: null })),
    days: b.days.map((d) => ({ ...d, notesYdoc: null })),
    plans: b.plans,
    lists: b.lists,
    items: b.items.map((i) => ({ ...i, cost: null, costCurrency: null })),
    reservations: b.reservations.map((r) => ({ ...r, confirmationNo: "", cost: null, currency: null, notes: "" })),
    attachments: [],
    comments: [],
    expenses: [],
    settlements: [],
    checklists: [],
  };
}

/** A link-safe random token (128 bits, base64url). */
export function newShareToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
