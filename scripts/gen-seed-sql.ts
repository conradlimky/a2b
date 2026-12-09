/**
 * Writes supabase/seed.sql from the TypeScript seeds (src/seed), so the database and the
 * in-memory fixtures hold identical rows. Run: npm run seed:sql
 *
 * Demo accounts (local development only; password in DEMO_PASSWORD below):
 *   you@a2b.test (Seoul owner) · maya@a2b.test, ken@a2b.test, priya@a2b.test (Japan)
 */
import { DEMO_GUIDES } from "../src/seed/guides";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildSeeds } from "../src/seed";
import { DEMO_USERS } from "../src/seed/users";
import type { TripBundle } from "../src/domain/types";

export const DEMO_PASSWORD = "a2b-demo-pass";

type V = string | number | boolean | null | undefined | string[] | number[];
const q = (v: V): string => {
  if (v === null || v === undefined) return "null";
  if (typeof v === "number") return Number.isFinite(v) ? String(v) : "null";
  if (typeof v === "boolean") return v ? "true" : "false";
  if (Array.isArray(v)) return `array[${v.map((x) => q(x)).join(",")}]::${typeof v[0] === "number" ? "int" : "text"}[]`;
  return `'${v.replace(/'/g, "''")}'`;
};
const arr = (v: string[] | number[], type: "text" | "int") => (v.length ? q(v) : `'{}'::${type}[]`);
const row = (table: string, cols: Record<string, string>, conflict = "") =>
  `insert into public.${table} (${Object.keys(cols).join(", ")}) values (${Object.values(cols).join(", ")})${conflict};`;

const USERS = DEMO_USERS;

function users(): string[] {
  return USERS.flatMap((u) => [
    `insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change)
values ('00000000-0000-0000-0000-000000000000', ${q(u.id)}, 'authenticated', 'authenticated', ${q(u.email)}, extensions.crypt(${q(DEMO_PASSWORD)}, extensions.gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', ${q(JSON.stringify({ name: u.name, home_currency: u.homeCurrency }))}, now(), now(), '', '', '', '');`,
    `insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
values (${q(u.id)}, ${q(u.id)}, ${q(u.id)}, 'email', ${q(JSON.stringify({ sub: u.id, email: u.email, email_verified: true }))}, now(), now(), now());`,
  ]);
}

function trip(b: TripBundle): string[] {
  const t = b.trip;
  const owner = b.members.find((m) => m.role === "owner")!.userId!;
  const out: string[] = [`-- ${t.title}`];
  out.push(row("trips", {
    id: q(t.id), owner_id: q(owner), title: q(t.title), description: q(t.description), destination_label: q(t.destinationLabel),
    center_lat: q(t.center?.lat), center_lng: q(t.center?.lng), start_date: q(t.startDate), end_date: q(t.endDate),
    num_days: q(t.numDays), timezone: q(t.timezone), visibility: q(t.visibility), currency: q(t.currency),
    home_currency: q(t.homeCurrency), home_rate: q(t.homeRate), home_rate_date: q(t.homeRateDate),
    budget_amount: q(t.budgetAmount), city_pack: q(t.cityPack),
  }));
  // the trips trigger already added the owner; give that row the seed id and name
  for (const m of b.members)
    out.push(row("trip_members", {
      id: q(m.id), trip_id: q(t.id), user_id: q(m.userId), display_name: q(m.displayName),
      invite_email: q(m.inviteEmail), role: q(m.role), status: q(m.status),
    }, " on conflict (trip_id, user_id) do update set id = excluded.id, display_name = excluded.display_name, role = excluded.role"));
  for (const d of b.days)
    out.push(row("days", {
      id: q(d.id), trip_id: q(t.id), day_index: q(d.dayIndex), date: q(d.date), title: q(d.title), colour: q(d.colour),
      timezone: q(d.timezone), collapsed: q(d.collapsed), hidden_on_map: q(d.hiddenOnMap), sort_key: q(d.sortKey),
    }));
  // the days trigger already added Plan A; replace it with the seed row
  for (const p of b.plans)
    out.push(row("day_plans", {
      id: q(p.id), trip_id: q(t.id), day_id: q(p.dayId), label: q(p.label), title: q(p.title), is_primary: q(p.isPrimary),
      hidden_on_map: q(p.hiddenOnMap), sort_key: q(p.sortKey),
    }, " on conflict (day_id, label) do update set id = excluded.id, title = excluded.title, sort_key = excluded.sort_key"));
  for (const r of b.reservations)
    out.push(row("reservations", {
      id: q(r.id), trip_id: q(t.id), type: q(r.type), title: q(r.title), confirmation_no: q(r.confirmationNo),
      provider_name: q(r.providerName), start_at: q(r.startAt), start_tz: q(r.startTz), end_at: q(r.endAt), end_tz: q(r.endTz),
      lat: q(r.lat), lng: q(r.lng), flight_no: q(r.flightNo), cost: q(r.cost), currency: q(r.currency), status: q(r.status), notes: q(r.notes),
      details: `${q(JSON.stringify(r.details))}::jsonb`,
    }));
  for (const i of b.items)
    out.push(row("items", {
      id: q(i.id), trip_id: q(t.id), day_plan_id: q(i.dayPlanId), type: q(i.type), kind: q(i.kind),
      name: q(i.name), lat: q(i.lat), lng: q(i.lng), address: q(i.address), approx: q(i.approx), sort_key: q(i.sortKey),
      start_time: q(i.startTime), duration_minutes: q(i.durationMinutes), notes: q(i.notes), cost: q(i.cost),
      cost_currency: q(i.costCurrency), urls: arr(i.urls, "text"), booking_status: q(i.bookingStatus),
      travel_mode_to_next: q(i.travelModeToNext), opening_hours_text: q(i.openingHoursText),
      closed_weekdays: arr(i.closedWeekdays, "int"), locked: q(i.locked), visited: q(i.visited),
      reservation_id: q(i.reservationId), reservation_role: q(i.reservationRole),
    }));
  for (const e of b.expenses) {
    out.push(row("expenses", {
      id: q(e.id), trip_id: q(t.id), description: q(e.description), amount: q(e.amount), currency: q(e.currency),
      fx_rate: q(e.fxRate), category: q(e.category), date: q(e.date), paid_by: q(e.paidBy), split_type: q(e.splitType),
      item_id: q(e.itemId), reservation_id: q(e.reservationId),
    }));
    for (const s of e.shares)
      out.push(row("expense_shares", { expense_id: q(e.id), trip_id: q(t.id), member_id: q(s.memberId), value: q(s.value) }));
  }
  for (const c of b.checklists) {
    out.push(row("checklists", { id: q(c.id), trip_id: q(t.id), day_id: q(c.dayId), title: q(c.title), kind: q(c.kind), sort_key: q(c.sortKey) }));
    for (const i of c.items)
      out.push(row("checklist_items", {
        id: q(i.id), trip_id: q(t.id), checklist_id: q(c.id), text: q(i.text), done: q(i.done), assignee_id: q(i.assigneeId), sort_key: q(i.sortKey), amount: q(i.amount), currency: q(i.currency),
      }));
  }
  return out;
}

const sql = [
  "-- GENERATED by scripts/gen-seed-sql.ts from src/seed. Do not edit by hand; run `npm run seed:sql`.",
  "-- Local development only: demo users share one password (see scripts/gen-seed-sql.ts).",
  "",
  ...users(),
  "",
  ...buildSeeds().flatMap(trip),
  "",
  ...DEMO_GUIDES.map((g) =>
    row("guides", {
      id: q(g.id), trip_id: q(g.tripId), author_id: q(g.authorId), author_name: q(g.authorName), slug: q(g.slug), title: q(g.title),
      destination_label: q(g.destinationLabel), city_pack: q(g.cityPack), summary: q(g.summary), day_count: q(g.dayCount),
      stop_count: q(g.stopCount), content: `${q(JSON.stringify(g.content))}::jsonb`, published_at: q(g.publishedAt),
    }),
  ),
  "",
].join("\n");

writeFileSync(join(__dirname, "..", "supabase", "seed.sql"), sql);
console.log(`wrote supabase/seed.sql (${sql.length.toLocaleString()} bytes)`);
