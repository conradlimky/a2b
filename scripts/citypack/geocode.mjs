#!/usr/bin/env node
// Where a named place is, from Wikidata first and OpenStreetMap's Nominatim second.
//   node scripts/citypack/geocode.mjs "Senso-ji" --near 35.68,139.76 [--local 浅草寺]
// One request at a time for the whole machine, a second apart, and every answer is kept
// (tmp/citypacks/geocode.json), so asking twice costs nothing. Prints JSON: { lat, lng, from, label } or null.
import { mkdirSync, readFileSync, rmdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const DIR = join(dirname(fileURLToPath(import.meta.url)), "../../tmp/citypacks");
const KEPT = join(DIR, "geocode.json");
const LOCK = join(DIR, "geocode.lock");
const UA = "citypack-geocheck/1.0 (one request a second; cached)";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const args = process.argv.slice(2);
const flag = (n) => { const i = args.indexOf(n); return i < 0 ? null : args.splice(i, 2)[1]; };
const near = flag("--near")?.split(",").map(Number);
const local = flag("--local");
const name = args[0];
if (!name || !near || near.length !== 2 || near.some(Number.isNaN)) {
  console.error('usage: geocode.mjs "<name>" --near <lat>,<lng> [--local <name in local script>]');
  process.exit(2);
}

const km = (a, b) => {
  const r = Math.PI / 180, dLat = (b[0] - a[0]) * r, dLng = (b[1] - a[1]) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLng / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
};

mkdirSync(DIR, { recursive: true });
async function turn(work) {
  for (;;) {
    try { mkdirSync(LOCK); break; } catch {
      try { if (Date.now() - statSync(LOCK).mtimeMs > 60_000) rmdirSync(LOCK); } catch {}
      await sleep(200 + Math.random() * 300);
    }
  }
  try { return await work(); } finally { await sleep(1100); try { rmdirSync(LOCK); } catch {} }
}
const kept = () => { try { return JSON.parse(readFileSync(KEPT, "utf8")); } catch { return {}; } };
const get = async (url) => {
  const res = await fetch(url, { headers: { "User-Agent": UA, "Accept-Language": "en" }, signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`${res.status} from ${new URL(url).host}`);
  return res.json();
};

async function wikidata(q, lang) {
  const found = await get(`https://www.wikidata.org/w/api.php?action=wbsearchentities&format=json&limit=6&language=${lang}&uselang=en&search=${encodeURIComponent(q)}`);
  const ids = (found.search ?? []).map((s) => s.id);
  if (!ids.length) return null;
  const got = await get(`https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=claims|labels&languages=en&ids=${ids.join("|")}`);
  let best = null;
  for (const id of ids) {
    const e = got.entities?.[id], v = e?.claims?.P625?.[0]?.mainsnak?.datavalue?.value;
    if (!v) continue;
    const d = km(near, [v.latitude, v.longitude]);
    if (d < 150 && (!best || d < best.d)) best = { d, lat: +v.latitude.toFixed(5), lng: +v.longitude.toFixed(5), from: `wikidata:${id}`, label: e.labels?.en?.value ?? q };
  }
  return best && { lat: best.lat, lng: best.lng, from: best.from, label: best.label };
}
async function nominatim(q) {
  const box = `${near[1] - 1.5},${near[0] + 1.5},${near[1] + 1.5},${near[0] - 1.5}`;
  const rows = await get(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=3&bounded=1&viewbox=${box}&q=${encodeURIComponent(q)}`);
  const r = rows[0];
  return r ? { lat: +(+r.lat).toFixed(5), lng: +(+r.lon).toFixed(5), from: `osm:${r.osm_type}/${r.osm_id}`, label: r.display_name } : null;
}

const key = `${name}|${local ?? ""}|${near.map((n) => n.toFixed(1)).join(",")}`;
let answer = kept()[key];
if (answer === undefined) {
  answer = await turn(async () => {
    const again = kept()[key];
    if (again !== undefined) return again;
    let a = null, failed = false;
    for (const ask of [() => wikidata(name, "en"), local && (() => wikidata(local, "en")), () => nominatim(name), local && (() => nominatim(local))]) {
      if (!ask || a) continue;
      try { a = await ask(); } catch (e) { failed = true; console.error(String(e.message ?? e)); }
      await sleep(1100);
    }
    if (a || !failed) { const all = kept(); all[key] = a; writeFileSync(KEPT, JSON.stringify(all, null, 1)); }
    return a;
  });
}
console.log(JSON.stringify(answer));
