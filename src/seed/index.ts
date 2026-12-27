import type { TripBundle } from "@/domain/types";
import { buildJapanSeed } from "./japan";
import { buildSeoulSeed, HAS_SEOUL } from "./seoul";
import { demoUserByName } from "./users";

export { seoulSince, SEOUL_TRIP_ID, SEOUL_VERSION } from "./seoul";
export { JAPAN_TRIP_ID } from "./japan";
export { DEMO_USERS, type DemoUser } from "./users";

/** Seed members are the demo accounts of the same name (active), so membership rules apply to seeds too. */
function linkMembers(b: TripBundle): TripBundle {
  for (const m of b.members) {
    const u = demoUserByName(m.displayName);
    if (u) Object.assign(m, { userId: u.id, status: "active" });
  }
  return b;
}

/** All seed trips, Seoul first (when this build has it). Fresh objects on every call so callers can mutate safely. */
export const buildSeeds = (): TripBundle[] => [...(HAS_SEOUL ? [buildSeoulSeed()] : []), buildJapanSeed()].map(linkMembers);
