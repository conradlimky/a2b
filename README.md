# A2B trip planner

Plan trips together: days in colour on a map, alternative plans per day, bookings, costs and
the conditions on the ground. Grown from the single-file prototype `../a2b trip planner.html`.

**Status:** M0 (scaffold). See `PLAN.md` for the plan and milestones, `PROGRESS.md` for where things stand.

## Run it (no accounts, no keys)

```bash
nvm use        # Node 22+
npm install
npm run dev    # http://localhost:3000
```

The app runs entirely on the built-in seed trips (Seoul winter school; 5 days in Japan) and mock
providers. Nothing needs a `.env.local`; see `.env.example` for what can be switched on later.

## Local backend (optional until M1)

Needs Docker.

```bash
npx supabase start      # Postgres, Auth, Storage, Studio on :54323, Mailpit on :54324
npx supabase db reset   # applies supabase/migrations and supabase/seed.sql
```

`supabase/seed.sql` is generated from `src/seed` by `npm run seed:sql`, so the database and the
in-browser fixtures hold the same trips. Demo accounts are listed at the top of
`scripts/gen-seed-sql.ts` (local use only).

## Checks

| | |
|---|---|
| `npm run check` | lint + typecheck + unit and provider contract tests |
| `npm run e2e` | Playwright smoke tests (starts its own server on :3100) |

CI (`.github/workflows/ci.yml`) runs the same, plus migrations, seed and an RLS check on a fresh Postgres.

## Where things live

- `src/app/`: routes only. `src/features/`: UI with its logic. `src/lib/`: pure logic + tests.
- `src/providers/`: every external service behind an interface, with a no-key mock (`registry.ts` picks).
- `src/data/`: the `TripRepository` the UI reads through. `src/seed/`: seed trips. `src/city-packs/`: city data (Seoul).
- `src/design/`: A2B's tokens, logo with the sun-slider theme, sky scene, snow caps.

Map data © OpenStreetMap contributors, tiles by OpenFreeMap.
