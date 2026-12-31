#!/usr/bin/env node
// Writes src/city-packs/generated.ts: the little the app knows about every pack without loading
// it, and one dynamic import per data file (D124).
//   node scripts/citypack/index.mjs           → rewrites the file when it changed
//   node scripts/citypack/index.mjs --check   → fails when the file is out of date
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const CITY = join(ROOT, "src/city-packs/data");
const COUNTRY = join(ROOT, "src/country-guides/data");
const OUT = join(ROOT, "src/city-packs/generated.ts");

const list = (dir) => (existsSync(dir) ? readdirSync(dir).sort() : []);
function read(path) {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch (e) {
    throw new Error(`${path}: ${e.message}`);
  }
}
const key = (id) => (/^[a-z_$][\w$]*$/i.test(id) ? id : JSON.stringify(id));

// A city reaches the app only once the checker has been through it (check.json); Seoul predates that.
const cities = list(CITY).filter((id) => existsSync(join(CITY, id, "pack.json")) && (id === "seoul" || existsSync(join(CITY, id, "check.json"))));
const has = (file) => cities.filter((id) => existsSync(join(CITY, id, file)));
const guides = list(COUNTRY).filter((f) => /^[A-Z]{2}\.json$/.test(f)).map((f) => f.slice(0, 2));

const meta = cities.map((id) => {
  const p = read(join(CITY, id, "pack.json"));
  const plans = existsSync(join(CITY, id, "itineraries.json")) ? read(join(CITY, id, "itineraries.json")) : [];
  return {
    id,
    name: p.name,
    countryCode: p.countryCode,
    center: p.center,
    radiusKm: p.radiusKm,
    timezone: p.timezone,
    currency: p.currency,
    areas: p.areas ?? [],
    itineraries: plans.map((i) => ({
      days: i.days,
      title: i.title,
      summary: i.summary,
      checked: i.checked,
      avoidStart: i.avoidStart ?? [],
      stops: (i.plan ?? []).reduce((n, d) => n + (d.stops?.length ?? 0), 0),
    })),
    landmarks: (p.landmarks ?? []).length > 0,
  };
});

const loaders = (name, type, ids, path) =>
  `export const ${name}: Record<string, () => Promise<${type}>> = {\n${ids.map((id) => `  ${key(id)}: () => import("${path(id)}").then((m) => m.default as unknown as ${type}),\n`).join("")}};\n`;

const text = `// Written by scripts/citypack/index.mjs (npm run citypacks:index): don't edit by hand.
// Nothing here but PACK_META is loaded until someone asks for it.
import type { CountryGuide, PackData, PackItinerary, PackMeta, PackPlace, PackShops } from "./types";

export const PACK_META: PackMeta[] = [
${meta.map((m) => `  ${JSON.stringify(m)},\n`).join("")}];

${loaders("PACK_LOADERS", "PackData", cities, (id) => `./data/${id}/pack.json`)}
${loaders("PLACES_LOADERS", "PackPlace[]", has("places.json"), (id) => `./data/${id}/places.json`)}
${loaders("ITINERARY_LOADERS", "PackItinerary[]", has("itineraries.json"), (id) => `./data/${id}/itineraries.json`)}
${loaders("SHOPS_LOADERS", "PackShops", has("shops.json"), (id) => `./data/${id}/shops.json`)}
${loaders("GUIDE_LOADERS", "CountryGuide", guides, (cc) => `../country-guides/data/${cc}.json`)}`;

const now = existsSync(OUT) ? readFileSync(OUT, "utf8") : "";
if (process.argv.includes("--check")) {
  if (now !== text) {
    console.error("src/city-packs/generated.ts is out of date: run `npm run citypacks:index`");
    process.exit(1);
  }
} else if (now !== text) {
  writeFileSync(OUT, text);
  console.log(`generated.ts: ${cities.length} packs, ${guides.length} country guides`);
}
