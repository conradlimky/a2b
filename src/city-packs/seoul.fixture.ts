/** Tests only: Seoul's pack without waiting for it, and its three fares by their old names. */
import { buildCityPack } from "./build";
import data from "./data/seoul/pack.json";
import type { PackData } from "./types";

export const seoulData = data as unknown as PackData;
export const seoul = buildCityPack(seoulData, null);
export const seoulTransitFare = seoul.fares.transit!;
export const seoulTaxiFare = seoul.fares.taxi!;
export const seoulBikeFare = seoul.fares.cycle!;
