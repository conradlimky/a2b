/**
 * A deliberately large trip for performance checks (M12): 14 days, 150 stops on Plan A and
 * 150 on Plan B (300 pins), spread over Seoul. Deterministic; not part of the demo data.
 */
import { buildNewTrip } from "@/domain/trip-ops";
import type { DayPlan, Item, ItemKind, TripBundle } from "@/domain/types";
import { CITIES } from "@/lib/cities";
import { keyBetween } from "@/lib/order";
import { seededRandom } from "@/design/seeded";
import { buildPlaceItem } from "@/domain/item-ops";
import { seedUuid } from "./ids";
import { DEMO_USERS } from "./users";

const KINDS: ItemKind[] = ["sight", "food", "cafe", "outdoor", "shop", "activity"];

export function largeTrip(days = 14, perPlan = 150): TripBundle {
  let n = 0;
  const id = () => seedUuid(`large:${n++}`);
  const seoul = CITIES.find((c) => c.name === "Seoul")!;
  const you = DEMO_USERS[0];
  const b = buildNewTrip(
    { title: "Large trip (performance)", destinations: [seoul], startDate: "2027-03-01", endDate: null, numDays: days, homeCurrency: "SGD", owner: { userId: you.id, displayName: you.name }, invites: [] },
    id,
  );
  const rand = seededRandom("large-trip");
  const plans: DayPlan[] = [...b.plans];
  const items: Item[] = [];
  const add = (planId: string, k: number, label: string) => {
    for (let j = 0; j < k; j++) {
      const it = buildPlaceItem({ ...b, plans, items }, { dayPlanId: planId },
        { name: `${label} stop ${j + 1}`, kind: KINDS[j % KINDS.length], address: "Seoul", lat: 37.5 + rand() * 0.12, lng: 126.92 + rand() * 0.16 }, id());
      items.push({ ...it, startTime: `${String(8 + (Math.floor(j * 1.5) % 14)).padStart(2, "0")}:${j % 2 ? "30" : "00"}`, durationMinutes: 60 });
    }
  };
  b.days.forEach((d, k) => {
    const a = plans.find((p) => p.dayId === d.id)!;
    const count = Math.floor(perPlan / days) + (k < perPlan % days ? 1 : 0);
    add(a.id, count, `Day ${k + 1} A`);
    const bp: DayPlan = { ...a, id: id(), label: "B", title: "Backup", isPrimary: false, sortKey: keyBetween(a.sortKey, null) };
    plans.push(bp);
    add(bp.id, count, `Day ${k + 1} B`);
  });
  return { ...b, plans, items };
}
