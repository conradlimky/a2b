import { buildSeeds } from "@/seed";
import type { TripBundle } from "@/domain/types";
import type { TripRepository } from "./types";

/** In-memory seed data: the app runs with no backend and no keys. Each call returns a copy. */
let seeds: TripBundle[] | null = null;
const all = () => (seeds ??= buildSeeds());

export const fixtureRepository: TripRepository = {
  source: "fixture",
  async listTrips() {
    return all().map((b) => ({
      id: b.trip.id,
      title: b.trip.title,
      destinationLabel: b.trip.destinationLabel,
      startDate: b.trip.startDate,
      endDate: b.trip.endDate,
      numDays: b.trip.numDays,
      // stops on each day's primary plan, as the trip hero counts them
      stopCount: b.items.filter((i) => i.type === "place" && b.plans.some((p) => p.isPrimary && p.id === i.dayPlanId)).length,
      memberCount: b.members.length,
    }));
  },
  async getTrip(id) {
    const b = all().find((x) => x.trip.id === id);
    return b ? structuredClone(b) : null;
  },
};
