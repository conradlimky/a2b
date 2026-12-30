// Written by scripts/citypack/index.mjs (npm run citypacks:index): don't edit by hand.
// Nothing here but PACK_META is loaded until someone asks for it.
import type { CountryGuide, PackData, PackItinerary, PackMeta, PackPlace, PackShops } from "./types";

export const PACK_META: PackMeta[] = [
  {"id":"seoul","name":"Seoul","countryCode":"KR","center":{"lat":37.5665,"lng":126.978},"radiusKm":60,"timezone":"Asia/Seoul","currency":"KRW","areas":["Seoul"],"itineraries":[],"landmarks":false},
  {"id":"tokyo","name":"Tokyo","countryCode":"JP","center":{"lat":35.6818,"lng":139.76498},"radiusKm":25,"timezone":"Asia/Tokyo","currency":"JPY","areas":["Tokyo"],"itineraries":[{"days":1,"title":"1 day in Tokyo","summary":"The headline sights in one loop: Senso-ji in the morning, the brick front of Tokyo Station and sushi for lunch, Meiji Jingu's forest, then Shibuya's crossing and the view from Shibuya Sky before dinner.","checked":"2026-12-30","avoidStart":[],"stops":7},{"days":3,"title":"3 days in Tokyo","summary":"Day one covers the headline sights from Asakusa to Shibuya. Day two is Ueno's museum and park, Skytree and Akihabara. Day three runs from Tsukiji and Ginza to Tokyo Tower and ends in Shinjuku's alleys.","checked":"2026-12-30","avoidStart":[0,2],"stops":21},{"days":5,"title":"5 days in Tokyo","summary":"The three-day plan, then two easier days: Shinjuku's free view, a cat temple and the shops and cafes of Shimokitazawa, Nakameguro and Daikanyama; and a bay day of gardens, teamLab Planets, Toyosu and Odaiba.","checked":"2026-12-30","avoidStart":[0,2],"stops":33}],"landmarks":true},
];

export const PACK_LOADERS: Record<string, () => Promise<PackData>> = {
  seoul: () => import("./data/seoul/pack.json").then((m) => m.default as unknown as PackData),
  tokyo: () => import("./data/tokyo/pack.json").then((m) => m.default as unknown as PackData),
};

export const PLACES_LOADERS: Record<string, () => Promise<PackPlace[]>> = {
  tokyo: () => import("./data/tokyo/places.json").then((m) => m.default as unknown as PackPlace[]),
};

export const ITINERARY_LOADERS: Record<string, () => Promise<PackItinerary[]>> = {
  tokyo: () => import("./data/tokyo/itineraries.json").then((m) => m.default as unknown as PackItinerary[]),
};

export const SHOPS_LOADERS: Record<string, () => Promise<PackShops>> = {
  seoul: () => import("./data/seoul/shops.json").then((m) => m.default as unknown as PackShops),
};

export const GUIDE_LOADERS: Record<string, () => Promise<CountryGuide>> = {
  AE: () => import("../country-guides/data/AE.json").then((m) => m.default as unknown as CountryGuide),
  AU: () => import("../country-guides/data/AU.json").then((m) => m.default as unknown as CountryGuide),
  CN: () => import("../country-guides/data/CN.json").then((m) => m.default as unknown as CountryGuide),
  ES: () => import("../country-guides/data/ES.json").then((m) => m.default as unknown as CountryGuide),
  FR: () => import("../country-guides/data/FR.json").then((m) => m.default as unknown as CountryGuide),
  GB: () => import("../country-guides/data/GB.json").then((m) => m.default as unknown as CountryGuide),
  HK: () => import("../country-guides/data/HK.json").then((m) => m.default as unknown as CountryGuide),
  ID: () => import("../country-guides/data/ID.json").then((m) => m.default as unknown as CountryGuide),
  IT: () => import("../country-guides/data/IT.json").then((m) => m.default as unknown as CountryGuide),
  JP: () => import("../country-guides/data/JP.json").then((m) => m.default as unknown as CountryGuide),
  KH: () => import("../country-guides/data/KH.json").then((m) => m.default as unknown as CountryGuide),
  KR: () => import("../country-guides/data/KR.json").then((m) => m.default as unknown as CountryGuide),
  MO: () => import("../country-guides/data/MO.json").then((m) => m.default as unknown as CountryGuide),
  MY: () => import("../country-guides/data/MY.json").then((m) => m.default as unknown as CountryGuide),
  NL: () => import("../country-guides/data/NL.json").then((m) => m.default as unknown as CountryGuide),
  PH: () => import("../country-guides/data/PH.json").then((m) => m.default as unknown as CountryGuide),
  TH: () => import("../country-guides/data/TH.json").then((m) => m.default as unknown as CountryGuide),
  TW: () => import("../country-guides/data/TW.json").then((m) => m.default as unknown as CountryGuide),
  US: () => import("../country-guides/data/US.json").then((m) => m.default as unknown as CountryGuide),
  VN: () => import("../country-guides/data/VN.json").then((m) => m.default as unknown as CountryGuide),
};
