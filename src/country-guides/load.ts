/** Country guides (D128), loaded on demand with the same rules as city packs. */
import { GUIDE_LOADERS } from "@/city-packs/generated";
import { lazyCache } from "@/city-packs/lazy";
import type { CountryGuide } from "@/city-packs/types";

export { GUIDE_LOADERS };

const guides = lazyCache<CountryGuide>(async (cc) => (Object.hasOwn(GUIDE_LOADERS, cc) ? GUIDE_LOADERS[cc]() : null));

/** The guide for an ISO country code, fetched if need be. Null: there is none, or it couldn't be fetched just now. */
export const loadCountryGuide = guides.load;
/** The guide if it has been loaded. */
export const countryGuide = guides.get;
