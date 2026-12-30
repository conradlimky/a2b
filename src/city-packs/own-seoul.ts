/**
 * Seoul routes someone looked up for their own trip (D113): `next.config.ts` swaps this file's
 * import per build. Only ever loaded together with Seoul's pack.
 */
import own from "@/seed/data/seoul-trip.json";
import type { RawRoute } from "./types";

export const routes = own.routes as unknown as Record<string, RawRoute>;
