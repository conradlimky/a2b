// The app waits for a trip's city packs before it derives anything (useTripView). Most tests derive
// straight away, so Seoul's is loaded before each file; tests about loading start from a fresh module.
import { loadCityPack } from "@/city-packs";

await loadCityPack("seoul");
