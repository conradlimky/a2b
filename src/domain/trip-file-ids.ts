/** The same trip file with new ids throughout (people's accounts keep theirs), and its files' folders to match. */
import type { TripFile } from "./trip-file";

/** Fields that name a row of the trip. Free text that happens to look like an id is left alone. */
const ID_FIELDS = new Set(["id", "tripId", "dayId", "dayPlanId", "itemId", "reservationId", "assigneeId", "paidBy", "memberId", "fromMember", "toMember"]);

export function withNewIds(f: TripFile, newId: () => string): Pick<TripFile, "bundle" | "journal" | "files"> {
  const ids = new Map<string, string>();
  const swap = (id: string) => {
    if (!ids.has(id)) ids.set(id, newId());
    return ids.get(id)!;
  };
  const path = (p: string) => swap(f.bundle.trip.id) + p.slice(f.bundle.trip.id.length);
  const walk = (v: unknown, key = ""): unknown => {
    if (typeof v === "string") return ID_FIELDS.has(key) ? swap(v) : key === "path" ? path(v) : v;
    if (Array.isArray(v)) return v.map((x) => walk(x));
    if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x, k)]));
    return v;
  };
  return {
    bundle: walk(f.bundle) as TripFile["bundle"],
    journal: walk(f.journal) as TripFile["journal"],
    files: Object.fromEntries(Object.entries(f.files).map(([p, data]) => [path(p), data])),
  };
}
