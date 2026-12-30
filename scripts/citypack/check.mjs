#!/usr/bin/env node
// Checks a city's files, or a country guide, against docs/city-packs/SPEC.md.
//   node scripts/citypack/check.mjs tokyo            → problems, then OK or FAILED
//   node scripts/citypack/check.mjs --country JP
//   node scripts/citypack/check.mjs --table          → the summary table for every city
// "draft" problems (fewer than 60 places, no itineraries yet) are allowed with --draft.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const CITY = join(ROOT, "src/city-packs/data");
const COUNTRY = join(ROOT, "src/country-guides/data");
const args = process.argv.slice(2);
const draft = args.includes("--draft");
const read = (p) => JSON.parse(readFileSync(p, "utf8"));

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const KINDS = ["sight", "food", "cafe", "shop", "outdoor", "activity", "night", "event"];
const MODES = ["walk", "transit", "drive", "cycle"];
const APP_FOR = ["maps", "transit", "taxi", "food", "pay", "chat", "translate", "stay", "tickets", "shop", "weather", "safety", "sim", "other"];
const km = (a, b) => {
  const r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
};
// the app's usualMinutes (src/providers/routing/usual.ts)
const usual = (mode, d) => mode !== "transit" ? ((d * 1.3) / { walk: 4.5, cycle: 14, drive: 35 }[mode]) * 60
  : Math.min(usual("walk", d), 15 + 3.5 * Math.min(d, 14) + 0.9 * Math.max(0, d - 14));
const hm = (s) => { const m = /^(\d{2}):(\d{2})$/.exec(s ?? ""); return m ? +m[1] * 60 + +m[2] : null; };
const clock = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(Math.round(m) % 60).padStart(2, "0")}`;
const nameKey = (s) => s.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();

function checker() {
  const errs = [], blanks = [];
  const bad = (m) => errs.push(m);
  const src = (s, at) => {
    if (!s || typeof s.url !== "string" || !/^https:\/\/|^http:\/\//.test(s.url)) return bad(`${at}: source needs a url`);
    if (!DATE.test(s.checked ?? "")) bad(`${at}: source needs checked YYYY-MM-DD`);
  };
  /** A fact that may be null: counts as a blank when it is. */
  const fact = (v, at, test) => { if (v == null) blanks.push(at); else test(v); };
  return { errs, blanks, bad, src, fact };
}

function city(id) {
  const c = checker(), { bad, src, fact } = c;
  const dir = join(CITY, id);
  let pack, places = [], plans = [];
  try { pack = read(join(dir, "pack.json")); } catch (e) { bad(`pack.json: ${e.message}`); return { ...c, places, id }; }
  try { places = read(join(dir, "places.json")); } catch (e) { if (!draft) bad(`places.json: ${e.message}`); }
  try { plans = read(join(dir, "itineraries.json")); } catch (e) { if (!draft) bad(`itineraries.json: ${e.message}`); }

  // ---- pack
  if (pack.id !== id) bad(`pack.id is ${pack.id}, folder is ${id}`);
  for (const k of ["name", "countryCode", "timezone", "currency"]) if (typeof pack[k] !== "string" || !pack[k]) bad(`pack.${k} missing`);
  if (typeof pack.center?.lat !== "number" || typeof pack.center?.lng !== "number") bad("pack.center missing");
  if (!(pack.radiusKm > 5 && pack.radiusKm <= 80)) bad("pack.radiusKm should be 5–80");
  if (!Array.isArray(pack.areas)) bad("pack.areas missing");
  if (!DATE.test(pack.checked ?? "")) bad("pack.checked missing");
  const hol = pack.holidays ?? {};
  if (Object.keys(hol.dates ?? {}).length) { src(hol.source, "holidays"); for (const d of Object.keys(hol.dates)) if (!DATE.test(d)) bad(`holidays: bad date ${d}`); }
  if (!Array.isArray(pack.rush)) bad("pack.rush must be a list"); else {
    if (!pack.rush.length) c.blanks.push("rush");
    for (const r of pack.rush) {
      const at = `rush ${r.key}`;
      for (const k of ["am", "pm"]) if (r[k] != null && !(Array.isArray(r[k]) && r[k].length === 2 && r[k][0] < r[k][1] && r[k][1] <= 1440)) bad(`${at}.${k} should be [from, to] minutes`);
      if (r.am == null && r.pm == null) bad(`${at}: needs am or pm`);
      if (!r.short || !r.name) bad(`${at}: needs short and name`);
      src(r.source, at);
    }
  }
  if (!Array.isArray(pack.normals) || !pack.normals.length) c.blanks.push("normals"); else for (const n of pack.normals) {
    const at = `normals ${n.key}`;
    src(n.source, at);
    if (!n.short || !n.name) bad(`${at}: needs short and name`);
    for (let m = 1; m <= 12; m++) {
      const v = n.months?.[m];
      if (!v) { bad(`${at}: month ${m} missing`); continue; }
      if (typeof v.hi !== "number" || typeof v.lo !== "number" || v.hi < v.lo || v.hi > 50 || v.lo < -40) bad(`${at}: month ${m} hi/lo wrong`);
      if (v.wetDays != null && !(v.wetDays >= 0 && v.wetDays <= 31)) bad(`${at}: month ${m} wetDays wrong`);
      if (v.snowDays != null && !(v.snowDays >= 0 && v.snowDays <= 31)) bad(`${at}: month ${m} snowDays wrong`);
    }
    if (n === pack.normals[0] && Object.values(n.months ?? {}).every((v) => v.wetDays == null)) c.blanks.push("normals.wetDays");
  }
  if (!pack.blossomMonths || !Array.isArray(pack.blossomMonths.months)) bad("pack.blossomMonths missing"); else if (pack.blossomMonths.months.length) src(pack.blossomMonths.source, "blossomMonths");
  if (!Array.isArray(pack.events)) bad("pack.events must be a list"); else {
    if (!pack.events.length) c.blanks.push("events");
    for (const e of pack.events) {
      const at = `event ${e.date} ${e.short}`;
      if (!DATE.test(e.date ?? "") || e.date < "2026-12-30" || e.date > "2027-12-31") bad(`${at}: date outside 2026-12-30…2027-12-31`);
      if (!(e.from >= 0 && e.to > e.from)) bad(`${at}: from/to wrong`);
      if (typeof e.lat !== "number" || typeof e.lng !== "number" || !(e.radiusKm > 0)) bad(`${at}: needs lat, lng, radiusKm`);
      else if (km(pack.center, e) > pack.radiusKm) bad(`${at}: outside the city`);
      if (!e.title || !e.short || !e.detail) bad(`${at}: needs title, short, detail`);
      if (!Array.isArray(e.sources) || !e.sources.length) bad(`${at}: needs sources`); else e.sources.forEach((s) => src(s, at));
    }
  }
  const f = pack.fares ?? {};
  fact(f.transit, "fares.transit", (t) => {
    src(t.source, "fares.transit");
    if (!t.operator || !t.note) bad("fares.transit: needs operator and note");
    const k = t.table?.kind;
    if (k === "flat") { if (!(t.table.fare >= 0)) bad("fares.transit: flat fare wrong"); }
    else if (k === "bands") { const b = t.table.bands; if (!Array.isArray(b) || !b.length || b.some((x, i) => !(x[0] > 0 && x[1] > 0) || (i && (x[0] <= b[i - 1][0] || x[1] < b[i - 1][1])))) bad("fares.transit: bands must rise"); }
    else if (k === "steps") { if (!(t.table.base > 0 && t.table.baseKm > 0) || !Array.isArray(t.table.steps) || t.table.steps.some((s) => !(s.everyKm > 0 && s.add > 0))) bad("fares.transit: steps wrong"); }
    else bad("fares.transit: table.kind must be flat, bands or steps");
  });
  fact(f.taxi, "fares.taxi", (t) => {
    src(t.source, "fares.taxi");
    if (!t.operator || !t.note || !(t.round > 0)) bad("fares.taxi: needs operator, note, round");
    const b = t.bands ?? [];
    if (!b.length || !(b[0].flag > 0 && b[0].flagM > 0 && b[0].stepM > 0 && b[0].step > 0)) bad("fares.taxi: first band needs flag, flagM, stepM, step");
    let covered = 0;
    for (const x of b) {
      if (!(x.from >= 0 && x.from < 1440 && x.to >= 0 && x.to <= 1440) || !x.label) bad(`fares.taxi band ${x.label}: from/to/label wrong`);
      if (!(x.pct > 0) && !(x.flag > 0 && x.flagM > 0 && x.stepM > 0 && x.step > 0)) bad(`fares.taxi band ${x.label}: needs a meter or pct`);
      covered += x.to > x.from ? x.to - x.from : 1440 - x.from + x.to;
    }
    if (covered !== 1440) bad(`fares.taxi: bands cover ${covered} minutes, not 1440`);
  });
  fact(f.cycle, "fares.cycle", (t) => {
    src(t.source, "fares.cycle");
    if (!t.name || !(t.firstMinutes > 0) || !(t.firstFee >= 0) || !(t.everyMinutes > 0) || !(t.fee >= 0)) bad("fares.cycle: needs name, firstMinutes, firstFee, everyMinutes, fee");
  });
  fact(pack.lastTransit, "lastTransit", (t) => { src(t.source, "lastTransit"); if (!(t.minutes > 1200 && t.minutes < 1680)) bad("lastTransit.minutes should be 20:00–04:00"); });
  for (const [code, l] of Object.entries(pack.lines ?? {})) if (!l.name || !/^#[0-9a-fA-F]{6}$/.test(l.colour ?? "")) bad(`lines.${code}: needs name and #rrggbb colour`);
  for (const l of pack.landmarks ?? []) {
    try { new RegExp(l.match, "iu"); } catch { bad(`landmark ${l.part}: bad regex`); }
    if (!/^[a-zA-Z][a-zA-Z0-9]*$/.test(l.part ?? "") || !(l.room >= 1.15 && l.room <= 2.6) || !l.name) bad(`landmark ${l.part}: needs camelCase part, room 1.15–2.6, name`);
    else if (places.length && !places.some((p) => new RegExp(l.match, "iu").test(p.name))) bad(`landmark ${l.part}: matches no place`);
  }

  // ---- places
  const byId = new Map(), keys = new Map(), count = {};
  for (const p of places) {
    const at = `place ${p.id}`;
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(p.id ?? "")) bad(`${at}: id must be a slug`);
    if (byId.has(p.id)) bad(`${at}: id used twice`);
    byId.set(p.id, p);
    const k = nameKey(p.name ?? "");
    if (!k || !/[a-z]/.test(k)) bad(`${at}: name must be in Latin letters`);
    if (keys.has(k)) bad(`${at}: same name as ${keys.get(k)}`);
    keys.set(k, p.id);
    if (!KINDS.includes(p.kind)) bad(`${at}: kind ${p.kind}`);
    count[p.kind] = (count[p.kind] ?? 0) + 1;
    if (typeof p.lat !== "number" || typeof p.lng !== "number") { bad(`${at}: lat/lng missing`); continue; }
    if (String(p.lat).split(".")[1]?.length < 4 || String(p.lng).split(".")[1]?.length < 4) bad(`${at}: coordinates need 4+ decimals`);
    if (pack.center && km(pack.center, p) > pack.radiusKm) bad(`${at}: ${km(pack.center, p).toFixed(0)} km from the centre, outside radiusKm`);
    if (!p.address || !p.area) bad(`${at}: needs area and address`);
    if (!(p.minutes >= 10 && p.minutes <= 600)) bad(`${at}: minutes should be 10–600`);
    if (typeof p.indoor !== "boolean") bad(`${at}: indoor must be true or false`);
    if ((p.hoursNote ?? "").length > 60) bad(`${at}: hoursNote over 60 characters`);
    if (p.website != null && !/^https?:\/\//.test(p.website)) bad(`${at}: website must be a link`);
    const sources = Array.isArray(p.sources) ? p.sources : [];
    if (!sources.length) bad(`${at}: needs a source`);
    sources.forEach((s) => { src(s, at); if (!Array.isArray(s.for) || s.for.some((x) => !["place", "hours", "cost"].includes(x))) bad(`${at}: source.for must list place, hours or cost`); });
    fact(p.hours, `${p.id}.hours`, (h) => {
      if (!Array.isArray(h) || !h.length) return bad(`${at}: hours must be a list or null`);
      for (const [days, open, close] of h) if (!Array.isArray(days) || days.some((d) => !(d >= 0 && d <= 6)) || !(open >= 0 && open < 1440) || !(close > open && close <= 2880)) bad(`${at}: hours entry wrong`);
      if (!sources.some((s) => s.for?.includes("hours"))) bad(`${at}: hours need a source marked "hours"`);
    });
    fact(p.cost, `${p.id}.cost`, (v) => {
      if (!(v.amount >= 0)) bad(`${at}: cost.amount wrong`);
      if (!sources.some((s) => s.for?.includes("cost"))) bad(`${at}: cost needs a source marked "cost"`);
    });
  }
  for (let i = 0; i < places.length; i++) for (let j = i + 1; j < places.length; j++) {
    const a = places[i], b = places[j];
    if (typeof a.lat === "number" && typeof b.lat === "number" && km(a, b) < 0.06) bad(`places ${a.id} and ${b.id} are within 60 m`);
  }
  if (!draft && places.length < 60) bad(`${places.length} places, need 60`);

  // ---- itineraries
  if (!draft && plans.map((p) => p.days).sort().join() !== "1,3,5") bad("itineraries must be exactly 1, 3 and 5 days");
  const open = (p, wd, from, to) => {
    if (!p.hours) return null;
    const yesterday = (wd + 6) % 7;
    return p.hours.some(([days, o, cl]) => (days.includes(wd) && from >= o && to <= cl) || (days.includes(yesterday) && from + 1440 >= o && to + 1440 <= cl));
  };
  for (const it of plans) {
    const at = `${it.days}-day plan`;
    if (!it.title || !it.summary || it.summary.length > 300 || !DATE.test(it.checked ?? "")) bad(`${at}: needs title, summary ≤ 300, checked`);
    if (!Array.isArray(it.plan) || it.plan.length !== it.days) { bad(`${at}: plan must have ${it.days} days`); continue; }
    const avoid = new Set(it.avoidStart ?? []), fails = new Set();
    it.plan.forEach((day, d) => {
      if (!day.title) bad(`${at} day ${d + 1}: needs a title`);
      const stops = day.stops ?? [];
      if (stops.length < 4 || stops.length > 7) bad(`${at} day ${d + 1}: ${stops.length} stops, want 4–7`);
      stops.forEach((s, i) => {
        const p = byId.get(s.place), start = hm(s.start), here = `${at} day ${d + 1} ${s.place}`;
        if (!p) return bad(`${here}: no such place`);
        if (start == null || !(s.minutes >= 10)) return bad(`${here}: needs start HH:MM and minutes`);
        if (!MODES.includes(s.mode)) bad(`${here}: mode ${s.mode}`);
        for (let wd = 0; wd < 7; wd++) if (open(p, (wd + d) % 7, start, start + s.minutes) === false) fails.add(wd), avoid.has(wd) || bad(`${here}: closed ${clock(start)}–${clock(start + s.minutes)} when the plan starts on weekday ${wd}`);
        const next = stops[i + 1], q = next && byId.get(next.place);
        if (q && hm(next.start) != null) {
          const need = Math.ceil(usual(s.mode, km(p, q))), have = hm(next.start) - (start + s.minutes);
          if (have < need) bad(`${here} → ${next.place}: ${have} min allowed, ${s.mode} needs ${need} (${km(p, q).toFixed(1)} km)`);
        }
      });
    });
    for (const wd of avoid) if (!fails.has(wd)) bad(`${at}: avoidStart lists weekday ${wd}, but nothing is closed then`);
    if (avoid.size > 3) bad(`${at}: can't start on ${avoid.size} weekdays; rework it`);
  }
  return { ...c, id, pack, places, count };
}

function country(code) {
  const c = checker(), { bad, src, fact } = c;
  let g;
  try { g = read(join(COUNTRY, `${code}.json`)); } catch (e) { bad(`${code}.json: ${e.message}`); return c; }
  if (g.code !== code || !g.name || !DATE.test(g.checked ?? "")) bad("needs code, name, checked");
  if (!["google", "kakao", "naver", "amap"].includes(g.mapApp)) bad("mapApp must be google, kakao, naver or amap");
  const dates = Object.keys(g.holidays?.dates ?? {});
  if (!dates.length) c.blanks.push("holidays"); else { src(g.holidays.source, "holidays"); for (const d of dates) if (!DATE.test(d) || d < "2026-12-30" || d > "2027-12-31") bad(`holidays: ${d} outside 2026-12-30…2027-12-31`); }
  const apps = g.apps ?? [];
  if (apps.length < 12 || apps.length > 25) bad(`${apps.length} apps, want 12–25`);
  const seen = new Set();
  for (const a of apps) {
    const at = `app ${a.name}`;
    if (!a.name || seen.has(a.name)) bad(`${at}: name missing or twice`);
    seen.add(a.name);
    if (!APP_FOR.includes(a.for)) bad(`${at}: for ${a.for}`);
    if (!a.does || a.does.split(/\s+/).length > 6) bad(`${at}: "does" must be 1–6 words`);
    if (!/^https:\/\//.test(a.url ?? "")) bad(`${at}: url must be https`);
    for (const k of ["english", "foreignCard", "foreignNumber"]) if (![true, false, null].includes(a[k])) bad(`${at}: ${k} must be true, false or null`); else if (a[k] === null) c.blanks.push(`${a.name}.${k}`);
    src(a.source, at);
  }
  const e = g.essentials ?? {};
  if (!Array.isArray(e.emergency) || !e.emergency.length) c.blanks.push("emergency"); else for (const n of e.emergency) { if (!n.label || !/^[\d ]+$/.test(n.number ?? "")) bad(`emergency ${n.label}: needs label and number`); src(n.source, `emergency ${n.label}`); }
  fact(e.plugs, "plugs", (p) => { src(p.source, "plugs"); if (!Array.isArray(p.types) || !p.types.length || !(p.volts > 90)) bad("plugs: needs types and volts"); });
  for (const k of ["entry", "payment", "tipping", "water", "sim", "driving", "transitCard", "taxFree"]) fact(e[k], k, (v) => { src(v.source, k); if (!v.value || v.value.length > 60) bad(`${k}: value must be 1–60 characters`); });
  return c;
}

const report = (name, r) => {
  for (const e of r.errs) console.log(`  ✗ ${e}`);
  console.log(`${name}: ${r.errs.length ? `FAILED (${r.errs.length})` : "OK"}${r.places ? ` · ${r.places.length} places` : ""} · ${r.blanks.length} blank${r.blanks.length === 1 ? "" : "s"}`);
  if (args.includes("--blanks")) console.log(`  blanks: ${r.blanks.join(", ")}`);
  return r.errs.length ? 1 : 0;
};

if (args.includes("--table")) {
  const ids = existsSync(CITY) ? readdirSync(CITY).filter((d) => existsSync(join(CITY, d, "pack.json"))).sort() : [];
  console.log("| City | Places | Facts corrected by the checker | Blanks | Model size |\n|---|---|---|---|---|");
  for (const id of ids) {
    const r = city(id);
    let fixed = "not checked";
    try { const k = read(join(CITY, id, "check.json")); fixed = String((k.corrected ?? []).length + (k.blanked ?? []).length); } catch {}
    const glb = join(ROOT, "public/models/cities", `${id}.glb`);
    console.log(`| ${r.pack?.name ?? id} | ${r.places.length} | ${fixed} | ${r.blanks.length} | ${existsSync(glb) ? `${Math.round(statSync(glb).size / 1024)} KB` : "none"}${r.errs.length ? " ⚠" : ""} |`);
  }
} else if (args.includes("--country")) {
  const code = args[args.indexOf("--country") + 1];
  process.exit(report(code, country(code)));
} else {
  const id = args.find((a) => !a.startsWith("--"));
  if (!id) { console.error("usage: check.mjs <city> [--draft] [--blanks] | --country <CC> | --table"); process.exit(2); }
  process.exit(report(id, city(id)));
}
