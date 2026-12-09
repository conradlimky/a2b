/**
 * One-off before D61 drops day and trip notes: writes every non-empty day note and trip note to
 * tmp/notes-export-<date>.json, from the built-in seeds and from the local Supabase database
 * (if it's running). Run: `npx tsx scripts/export-notes.ts`.
 */
import { execSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { buildSeoulSeed } from "../src/seed/seoul";
import { buildJapanSeed } from "../src/seed/japan";

type Row = { source: string; trip: string; tripId: string; kind: "trip" | "day"; day?: number; date?: string | null; text: string };
const rows: Row[] = [];

for (const b of [buildSeoulSeed(), buildJapanSeed()]) {
  const t = b.trip as unknown as { id: string; title: string; notes?: string };
  if (t.notes?.trim()) rows.push({ source: "seed", trip: t.title, tripId: t.id, kind: "trip", text: t.notes });
  for (const d of b.days as unknown as { dayIndex: number; date: string | null; notes?: string }[]) {
    if (d.notes?.trim()) rows.push({ source: "seed", trip: t.title, tripId: t.id, kind: "day", day: d.dayIndex + 1, date: d.date, text: d.notes });
  }
}

const sql = `select coalesce(json_agg(x), '[]') from (
  select 'trip' as kind, t.id as "tripId", t.title as trip, null::int as day, null::date as date, t.notes as text from public.trips t where btrim(t.notes) <> ''
  union all
  select 'day', t.id, t.title, d.day_index + 1, d.date, d.notes from public.days d join public.trips t on t.id = d.trip_id where btrim(d.notes) <> ''
  order by 2, 4 nulls first) x;`;
try {
  const id = execSync("docker ps --filter name=supabase_db_a2b -q").toString().trim();
  if (id) {
    const out = execSync(`docker exec -i ${id} psql -U postgres -d postgres -At`, { input: sql }).toString().trim();
    for (const r of JSON.parse(out) as Omit<Row, "source">[]) rows.push({ source: "local supabase", ...r });
  }
} catch (e) {
  console.warn("local database not read:", (e as Error).message.split("\n")[0]);
}

const date = new Date().toLocaleDateString("sv"); // local YYYY-MM-DD
mkdirSync("tmp", { recursive: true });
const file = `tmp/notes-export-${date}.json`;
writeFileSync(file, JSON.stringify(rows, null, 2));
const by = (s: string, k: string) => rows.filter((r) => r.source === s && r.kind === k).length;
console.log(`${file}: ${rows.length} notes (seed: ${by("seed", "trip")} trip, ${by("seed", "day")} day; local database: ${by("local supabase", "trip")} trip, ${by("local supabase", "day")} day)`);
