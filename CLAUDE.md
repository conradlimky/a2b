@AGENTS.md

# A2B: project conventions

Re-read this file, `PLAN.md` and `PROGRESS.md` at the start of every session. Update `PROGRESS.md` and this file at the end of every milestone.

## What this is
A collaborative trip planner (Wanderlog-class), grown from the prototype `../a2b trip planner.html`. The plan, data model, decisions (D1–D25) and milestones live in `PLAN.md`.

## Commands
| Task | Command |
|---|---|
| Dev server | `npm run dev` (http://localhost:3000) |
| Lint / typecheck / unit tests | `npm run lint` · `npm run typecheck` · `npm test` |
| All checks | `npm run check` |
| E2E (builds and serves on :3100; `E2E_BASE_URL=http://localhost:3000` reuses a running server) | `npm run e2e` |
| Local backend | `npx supabase start` · `npx supabase stop` · `npx supabase db reset` (re-applies migrations + `supabase/seed.sql`) |
| Regenerate seed SQL from the TS seeds | `npm run seed:sql` (CI fails if `supabase/seed.sql` is stale) |
| RLS smoke check | `psql postgresql://postgres:postgres@127.0.0.1:54322/postgres -f supabase/tests/rls_check.sql` |

Node 22+ (works on 26). **npm**, not pnpm (corepack isn't shipped with Node 26). npm 11 blocks install scripts; nothing here needs them.

## Conventions
- TypeScript strict. Files under ~300 lines. Colocate components with their logic in `src/features/<feature>/`.
- `src/app/` holds routes only (thin). Pure logic in `src/lib/` with unit tests next to it (`*.test.ts`).
- **Every external service goes through `src/providers/<kind>/types.ts`** with a `mock.ts` that needs no keys. Pick implementations in `src/providers/registry.ts`. Never import a provider implementation directly from UI code.
- **Data access goes through `src/data/`** (`TripRepository`). Components never call `supabase-js` directly.
- Data source: `NEXT_PUBLIC_DATA_SOURCE=fixture` (default, in-memory seed, no backend) or `supabase` (from M1).
- Secrets only in `.env.local`; document every variable in `.env.example`. Ask before adding paid services or anything that needs an account.
- All user-facing text in `messages/en.json` (next-intl). Dates, money and units via `Intl`.
- Design tokens are A2B's: CSS variables in `src/design/tokens.css`, mapped to Tailwind and shadcn in `src/app/globals.css`. Use the variables (`var(--action)`, `bg-surface`; A2B's accent is `--action` because shadcn owns `--accent`), not raw hex, except day colours and the sky ramp.
- Day colour is always `dayColour(day)` from `src/lib/colour.ts`; stop labels are `1, 2…` on Plan A and `B1, B2…` on other plans (`stopLabels`).
- Ordering uses fractional `sort_key`s (`src/lib/order.ts`), never integer positions.
- Next.js 16 with Cache Components: read `node_modules/next/dist/docs/` before using an unfamiliar API. Dynamic route params are read inside `<Suspense>` (see `src/app/trips/[tripId]/page.tsx`). Only one `next dev` can run per project folder.
- i18n: client components `useTranslations`; server code `serverT` from `src/i18n` (no next-intl plugin yet).
- Theme: the sun slider (`src/design/sun-store.ts`) is the only theme control; `data-theme` on `<html>` is `light`/`dark`.
- MapLibre: client-only (`next/dynamic`), worker served from `public/maplibre/` (copied by `predev`/`prebuild`). MapLibre's CSS sets `position: relative` on the map container, so size it with inline styles.
- Planner view-model: `deriveTrip()` in `src/features/planner/derive.ts` (pure, tested); map content: `mapContent()` in `src/features/map/features.ts`.

## Key decisions (details in PLAN.md §2)
- Name A2B. Open map stack (MapLibre + OpenFreeMap / "snowfield" fallback) by default; Google is opt-in. Directions links: Kakao in South Korea, Google elsewhere.
- Local backend: Supabase CLI on Docker. Seeds: Seoul (from the A2B prototype and the itinerary Doc; one traveller) + Japan (3 people, 3 hotels).
- Day plans (A/B) are first-class: items belong to a `day_plan`.
