# A2B trip planner

Plan trips together: days in colour on a map, alternative plans per day, bookings, costs, packing and shopping lists,
the conditions on the ground, and a journal of how it went. Grown from the single-file prototype
`../a2b trip planner.html`.

**Status:** M0–M12 done. `PLAN.md` has the plan, data model and decisions (D1–D82); `PROGRESS.md`
says what works, what is stubbed and what is still to do, milestone by milestone.

## What's in it

- **Trips and days**: dated or undated trips, days in colour, Plan A / Plan B per day, drag and drop
  (every drag also exists in the row menu), opening hours, warnings, route optimisation, a calendar
  view, undo.
- **Map**: MapLibre with OpenFreeMap tiles (or an offline "snowfield" fallback), numbered pins in
  day colours, routes, an address list.
- **Trip Log**: flights, stays and every place, with bookings, attachments and import from email.
- **Budget**: expenses in any currency, splits, settle up, a budget line, CSV export.
- **Together**: invites and roles, comments with mentions, live presence, shared notes, an activity
  feed, a read-only share link, notifications and a "Trip starts tomorrow" digest.
- **Conditions**: weather (forecast or normals), sunrise/sunset, rush hours, holidays and crowds,
  the day graph.
- **Assistant**: proposes changes you accept or reject (mock model until a key is approved).
- **Export and import**: KML, ICS, PDF, print, per-day Google/Kakao route links; import names, CSV, KML.
- **Guides, ideas, journal**: publish a plan as a public guide (never costs, bookings or people),
  `/explore`, "Use this guide", ideas that skip places already in the trip, a per-day journal with
  photos and a public journal link.
- **Offline**: an installable PWA; trips you open are kept on the device, edits queue and sync.

## Run it (no accounts, no keys)

```bash
nvm use        # Node 26 (.nvmrc); 22 or newer works
npm install
npm run dev    # http://localhost:3000
```

The app runs on the built-in seed trips (5 days in Japan; a demo guide; the tests add a made-up Seoul trip) and
mock providers, with demo accounts on the sign-in page. Nothing needs a `.env.local`; see
`.env.example` for what can be switched on.

## Local backend (optional)

Needs Docker.

```bash
npx supabase start      # Postgres, Auth, Storage, Studio on :54323, Mailpit on :54324
npx supabase db reset   # applies supabase/migrations and supabase/seed.sql
```

Then in `.env.local`: `NEXT_PUBLIC_DATA_SOURCE=supabase` and the URL and keys that
`npx supabase status` prints. `supabase/seed.sql` is generated from `src/seed` by
`npm run seed:sql`, so the database and the in-browser demo hold the same trips. Demo accounts and
their local password are at the top of `scripts/gen-seed-sql.ts` (local use only).

## Checks

| | |
|---|---|
| `npm run check` | lint, typecheck, unit tests (Vitest) |
| `npm run e2e` | Playwright: features, accessibility (axe, light and dark, keyboard-only) and a 300-stop performance run; builds and serves on :3100 |
| `npx supabase test db` | pgTAP: row-level security and every RPC's guards |
| `npm run e2e:supabase` | collaboration end to end against the local Supabase stack |

CI (`.github/workflows/ci.yml`) runs the same, plus migrations, a stale-seed check and the SQL checks
on a fresh database.

## Deploy

A2B is a Next.js app plus a Supabase project. Any host that runs Node 22 or newer works (Vercel, Netlify,
Fly, a container). Both Supabase and most hosts have free tiers, but each needs an account.

### 1. Supabase

1. Create a project. Note its URL, the **publishable** key and the **secret** key
   (Project settings → API keys).
2. Apply the schema from this repo:
   ```bash
   npx supabase login
   npx supabase link --project-ref <your-project-ref>
   npx supabase db push        # runs supabase/migrations, including the private "attachments" bucket
   ```
   Don't load `supabase/seed.sql` into production: it creates demo users with a shared password.
3. **Auth → URL configuration**: set the Site URL to your app's address and add
   `https://<your-domain>/auth/callback` to the redirect URLs (magic links and sign-up confirmation
   come back there).
4. **Auth → Email**: the built-in sender is rate-limited and meant for testing; add your own SMTP
   for real use.

### 2. The app

Set these environment variables on the host (all documented in `.env.example`):

| Variable | Value |
|---|---|
| `NEXT_PUBLIC_DATA_SOURCE` | `supabase` |
| `NEXT_PUBLIC_SUPABASE_URL` | the project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | the publishable key (safe in the browser; RLS protects data) |
| `SUPABASE_SECRET_KEY` | the secret key: **server only**, never `NEXT_PUBLIC_` |
| `NEXT_PUBLIC_PROVIDER_SET` | `open` for real tiles, weather and exchange rates with no keys (`mock` keeps everything offline) |
| `NEXT_PUBLIC_APP_URL` | the public address, for links in emails |

Build with `npm run build` and serve with `npm start` (the `prebuild` step copies the MapLibre worker
and PDF fonts into `public/`).

**On Vercel**: import the repository (Vercel detects Next.js and runs the build), add the variables
above plus the push and cron ones from step 3 under Project → Settings → Environment Variables, and
deploy. From a terminal instead: `npx vercel link`, `npx vercel env add <NAME>` for each, then
`npx vercel --prod`. `vercel.json` adds the daily cron and turns on the keyless live services
(`NEXT_PUBLIC_PROVIDER_SET=open`) unless you set that variable yourself. With no variables at all you
get the demo version: sample trips kept in each browser, with live weather and exchange rates.

### 3. Optional pieces

- **Digest and "Trip starts tomorrow"**: on Vercel, set `CRON_SECRET` and `vercel.json`'s cron calls
  `GET /api/digest` once a day (21:00 UTC; the free plan allows one run a day, Pro can make it hourly
  with `"0 * * * *"`). Elsewhere, set `DIGEST_SECRET` and `POST /api/digest` hourly with the header
  `x-digest-secret: <value>` from any scheduler (GitHub Actions, Supabase `pg_cron` + `pg_net`).
  Without either, reminders still appear when people open the app. Emails go through the mock sender
  until a mail service is chosen.
- **Web push**: make a key pair
  (`node --input-type=module -e 'import {generateVAPIDKeys} from "web-push"; console.log(generateVAPIDKeys())'`)
  and set `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` (server only) and `VAPID_SUBJECT`
  (`mailto:` you, or the app's address). People then turn push on in Settings → Notifications. On
  iPhone and iPad it works once A2B is added to the Home Screen. Push needs `SUPABASE_SECRET_KEY`.
- **Import bookings by email**: set `INBOUND_EMAIL_SECRET` and `NEXT_PUBLIC_INBOUND_EMAIL_DOMAIN`,
  then point a mail service's inbound webhook at `POST /api/inbound-email` with
  `x-inbound-secret`.
- **Public journals** need `SUPABASE_SECRET_KEY` on the server (it signs the photo links).
- **Assistant**: the mock answers with no key. A real model needs `ANTHROPIC_API_KEY` and its
  provider, which isn't added yet.
- **Google Maps** is opt-in and billed; the open stack is the default.

### 4. Check it

Sign up, create a trip, add a few places, invite a second account, comment with a mention, publish a
guide and open it signed out. `PROGRESS.md` lists what is still stubbed.

## Where things live

- `src/app/`: routes only. `src/features/`: UI with its logic. `src/domain/` and `src/lib/`: pure
  logic with tests next to it. `src/server/`: server-only code (the secret key is read only there).
- `src/providers/`: every external service behind an interface, with a no-key mock (`registry.ts` picks).
- `src/data/`: the `TripRepository` the UI reads through, with two backends: `fixture/` (in the
  browser) and `supabase/`. `src/seed/`: seed trips and the demo guide. `src/city-packs/`: city data (Seoul).
- `src/design/`: A2B's tokens, the logo with the sun-slider theme, page headers. `src/three/`: the shared 3D stage.
- `art/`: Blender scripts that make the 3D models in `public/models/` (`sh art/run.sh`).
- `supabase/`: migrations, generated seed, pgTAP tests, SQL checks.

Map data © OpenStreetMap contributors, tiles by OpenFreeMap. Weather by Open-Meteo, exchange rates by
Frankfurter (when `NEXT_PUBLIC_PROVIDER_SET=open`). The Gabarito typeface is under the SIL Open Font
License 1.1; three.js is MIT and its Draco decoder Apache 2.0.

## Licence

Copyright © 2026 Conrad Lim. A2B is licensed under the [GNU Affero General Public License v3.0](LICENSE)
(AGPL-3.0-only). If you run a changed version as a website or service, you must offer its users your source code.
