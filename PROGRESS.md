# Progress

## Status
- **M0 Scaffold**: done 9 Dec 2026, awaiting review. Not committed yet.
- **M1 Auth + trips**: not started (waits for approval of M0).

## M0: what works
- **Runs with zero keys and no backend.** `npm run dev` → home with both seed trips → planner for each.
- **A2B design ported**: tokens (light/dark via `light-dark()`), Pretendard, sun slider in the wordmark that repaints every surface from high sun to night (drag, click, arrow keys; remembered; painted before first load, so no flash), hero sky scene with ridge and numbered apartment blocks (Seoul only), snow caps, drifts, rose action colour.
- **Planner shell**: hero (title, dates, people, days to go, days, stops, average daylight, coldest typical night), tabs, day chips, bookings, 17 day cards with Plan A/B tabs, per-day sky ribbon (sun curve, sunrise/sunset, stop bars, weekday rush-hour hatching), typical weather (KMA normals, snow chance), holidays, items with numbered badges, times, kind chip, cost, booking status, closed-that-weekday warning; travel legs between stops with time, distance, fare and a Kakao Map directions link (62 stored Kakao routes in Seoul, else an "≈" estimate); lists ("Maybe", "Other ski resorts", "Restaurants").
- **Map** (MapLibre + OpenFreeMap; Positron/Dark follow the sun theme): numbered pins in day colours (`1…`, `B1…`), outlined routes per plan (Plan B dashed), list places as dots, booking pins with icons, day legend that zooms to a day, hover/select linked with the plan pane. **Snowfield fallback** when tiles can't load (tested by blocking the tile host).
- **Layout**: resizable split (pointer + arrow keys, width remembered); phone shows one pane with a Plan/Map toggle.
- **Providers**: interfaces + no-key mocks for places (offline gazetteer), routing (stored routes / estimates + Seoul fares), route optimiser (nearest-neighbour + 2-opt, locked stops), directions links (Kakao/Google), FX, weather (normals; Open-Meteo wired for the "open" set), flight status, AI (tool calls, never writes), email parse/send. `registry.ts` picks by env.
- **Database**: Supabase migrations (schema incl. `day_plans`, RLS with `is_member`, triggers for owner membership, Plan A per day, profiles), seed SQL generated from the TS seeds with 4 demo users. `db reset` applies cleanly; RLS check passes (Ken sees only Japan, You only Seoul, anon nothing).
- **Checks**: ESLint, `tsc` strict, 47 Vitest tests (time/sun/colour/sky/order, fares, seed integrity, provider contracts, stop labels, map content, formatting), 5 Playwright tests on a production build. GitHub Actions CI for all of it plus a fresh-Postgres migration/seed/RLS job.

## M0: stubbed or not yet built
- Read-only: no editing, drag and drop or adding places yet (M2–M3).
- `NEXT_PUBLIC_DATA_SOURCE=supabase` only logs a warning and still uses the in-memory seed (real repository in M1).
- Tabs Trip Log, Budget, Checklists, Conditions show "arrives in Mx".
- New trip button disabled (M1). Map routes are straight segments (D24).
- Google provider set, real flight status, Claude AI, email parsing via AI: interfaces only.
- CI workflow written but not yet run on GitHub (no remote configured).

## Known issues
- The itinerary Doc lists the Ttukseom market under 26 Dec in "Planned visits" but 27 Dec in the day plan; the seed follows the day plan (27 Dec).
- npm 11 blocks install scripts; @parcel/watcher, @swc/core and esbuild are left blocked and nothing needs them so far.
- The Supabase CLI suggests opting into an experimental stack; `supabase/config.jsonc` is left as generated.
