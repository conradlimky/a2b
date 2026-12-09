@AGENTS.md

# A2B: project conventions

Re-read this file, `PLAN.md` and `PROGRESS.md` at the start of every session. Update `PROGRESS.md` and this file at the end of every milestone.

## What this is
A collaborative trip planner (Wanderlog-class), grown from the prototype `../a2b trip planner.html`. The plan, data model, decisions (D1–D59) and milestones live in `PLAN.md`.

## Commands
| Task | Command |
|---|---|
| Dev server | `npm run dev` (http://localhost:3000) |
| Lint / typecheck / unit tests | `npm run lint` · `npm run typecheck` · `npm test` |
| All checks | `npm run check` |
| E2E (builds and serves on :3100 in fixture mode; `E2E_BASE_URL=http://localhost:3000` reuses a running server) | `npm run e2e` |
| Local backend | `npx supabase start` · `npx supabase stop` · `npx supabase db reset` (re-applies migrations + `supabase/seed.sql`) |
| Regenerate seed SQL from the TS seeds | `npm run seed:sql` (CI fails if `supabase/seed.sql` is stale) |
| Regenerate DB types after a migration | `npm run db:types` |
| RLS, collaboration, budget, checklist, email-import and rate-limit guards (pgTAP, 85 tests) | `npx supabase test db` (`supabase/tests/database/*.test.sql`) |
| Collaboration e2e on the local Supabase stack (opt-in, builds on :3200) | `npm run e2e:supabase` |
| RLS / planner RPC / Trip Log checks | `docker exec -i $(docker ps --filter name=supabase_db_a2b -q) psql -U postgres -d postgres -v ON_ERROR_STOP=1 < supabase/checks/rls_check.sql` (also `planner_check.sql`, `triplog_check.sql`) |

Node 22+ (works on 26). **npm**, not pnpm (corepack isn't shipped with Node 26). npm 11 blocks install scripts; nothing here needs them.

## Conventions
- TypeScript strict. Files under ~300 lines. Colocate components with their logic in `src/features/<feature>/`.
- `src/app/` holds routes only (thin). Pure logic in `src/lib/` with unit tests next to it (`*.test.ts`).
- **Every external service goes through `src/providers/<kind>/types.ts`** with a `mock.ts` that needs no keys. Pick implementations in `src/providers/registry.ts`. Never import a provider implementation directly from UI code.
- **Data access goes through `src/data/`**: `backend()` returns `{ auth, repo, realtime }` (`src/data/types.ts`); components use the TanStack Query hooks in `src/data/hooks.ts`, never `supabase-js`. Two backends implement the same interface: `src/data/fixture/` (localStorage, demo users, emulates RLS) and `src/data/supabase/` (browser client, RPCs, `trip_summaries` view). A new repository method needs both, plus a fixture test in `src/data/fixture/fixture.test.ts`.
- Data source: `NEXT_PUBLIC_DATA_SOURCE=fixture` (default, demo backend in the browser, no keys) or `supabase` (local stack via `.env.local`). Demo users: you/maya/ken/priya `@a2b.test`; the Supabase seed password is in `scripts/gen-seed-sql.ts`.
- Item logic (new place item, move, hours text) is pure in `src/domain/item-ops.ts`; item writes are optimistic via `useAddPlace` / `useUpdateItem` / `useMoveItem` / `useDeleteItem` (cache first, rollback on error). Places UI lives in `src/features/places/` (search hook with 250 ms debounce + session tokens, link/coords parser, Add box, details drawer).
- Trip-shaping logic (new trip, date changes) is pure in `src/domain/trip-ops.ts` and shared by both backends; Supabase applies it through the `create_trip` / `apply_trip_changes` RPCs. After changing the schema: new migration → `npx supabase db reset` → `npm run db:types`.
- Pages that need a user wrap their content in `<RequireAuth>` (`src/features/account/`); inside, `useUser()` gives the signed-in user. Render props can't cross from server pages into client components.
- Forms: `Field`, `TextInput`, `NativeSelect`, `Segmented` from `src/components/form.tsx` (44 px targets). Decorative initials/avatars inside buttons get `aria-hidden` so accessible names start with the person's name.
- Secrets only in `.env.local`; document every variable in `.env.example`. Ask before adding paid services or anything that needs an account.
- All user-facing text in `messages/en.json` (next-intl). Dates, money and units via `Intl`.
- Design tokens are A2B's: CSS variables in `src/design/tokens.css`, mapped to Tailwind and shadcn in `src/app/globals.css`. Use the variables (`var(--action)`, `bg-surface`; A2B's accent is `--action` because shadcn owns `--accent`), not raw hex, except day colours and the sky ramp.
- Day colour is always `dayColour(day)` from `src/lib/colour.ts`; stop labels are `1, 2…` on Plan A and `B1, B2…` on other plans (`stopLabels`).
- Ordering uses fractional `sort_key`s (`src/lib/order.ts`), never integer positions.
- Next.js 16 with Cache Components: read `node_modules/next/dist/docs/` before using an unfamiliar API. Dynamic route params are read inside `<Suspense>` (see `src/app/trips/[tripId]/page.tsx`). Only one `next dev` can run per project folder.
- i18n: client components `useTranslations`; server code `serverT` from `src/i18n` (no next-intl plugin yet).
- Theme: the sun slider (`src/design/sun-store.ts`) is the only theme control; `data-theme` on `<html>` is `light`/`dark`.
- MapLibre: client-only (`next/dynamic`), worker served from `public/maplibre/` (copied by `predev`/`prebuild`). MapLibre's CSS sets `position: relative` on the map container, so size it with inline styles.
- Planner moves and plans are pure in `src/domain/plan-ops.ts` (`placeItems`, `promotePlan`, `buildPlan`, `visitSpan`); hooks in `src/data/planner-hooks.ts` (`usePlaceItems`, `useUpdateDay`, `useAddPlan`, `usePromotePlan`…). Drag and drop lives in `src/features/planner/dnd.tsx` (`PlannerDnd` provides the trip view and "Move to" targets via `usePlannerView()`); every drag action also exists in the row menu (`RowMenu.tsx`).
- Fixture backend: access rules in `src/data/fixture/access.ts`, planner writes in `planner.ts`; Supabase: client helpers in `src/data/supabase/client.ts`, planner writes in `planner.ts` (RPCs `move_items`, `promote_plan`). Check them with `supabase/checks/planner_check.sql`.
- E2E: buttons inside item rows include the place name ("Drag X", "More for X"), so match place names with `exact: true`.
- Edit rights in the planner: `useRole(bundle)` / `canEdit()` from `src/features/planner/role.ts`; hide controls for viewers (the backend refuses anyway).
- Bookings: pure logic in `src/domain/reservations.ts` (`zoneSpan`, `nights`/`staysOn`, `syncBookingItems` keeps a booking's itinerary items in step); times are wall clock + IANA zone per end (D40). Hooks in `src/data/triplog-hooks.ts`; UI in `src/features/triplog/` (form state in `draft.ts`, wording in `describe.ts`). Saving a booking always goes through `useSaveReservation().save(r, onItinerary)`, never a raw item write.
- Attachments: rules in `src/domain/attachments.ts`; Supabase files live in the private `attachments` bucket under `<trip id>/` and open via signed URLs (`openAttachment`). The fixture keeps files under `a2b.fixture.files.v2`. Bump `STORE_KEY` in `src/data/fixture/store.ts` when the bundle shape changes (now `a2b.fixture.v6`).
- Collaboration: hooks in `src/data/collab-hooks.ts`; domain helpers `src/domain/{activity,share,mentions}.ts`; UI in `src/features/collab/` (comments, invite page, shared trip, Yjs stop notes in `ynote.ts`/`StopNotes.tsx`, stored in `items.notes_ydoc`; there are no day or trip notes (D61)) and `src/features/overview/{People,Sharing,Activity}.tsx`. Live layer in `src/features/live/`: `TripLive` joins the trip channel (`realtime().join`), reads the trip back on row changes or a peer's "changed" ping (every successful mutation sends one via the `MutationCache` in `src/app/providers.tsx`), and tracks presence (`detailsId`/`focusDayId`). Zustand selectors that build arrays need `useShallow`.
- Demo mode: each tab is its own signed-in person (sessionStorage `a2b.fixture.tab-user`); tabs hear each other's saves (`onFixtureChange`). E2E for two people: two pages of one context; bring the watching page to front before timing (Chromium slows timers in hidden tabs). Two-person specs go in `e2e/collab.spec.ts` (own Playwright project, runs last, one at a time).
- Read-only mode: `ReadOnly` context in `src/features/planner/role.ts` (share view); `useRole` returns "viewer" inside it.
- Budget: pure money logic in `src/domain/budget.ts` (minor units, `splitMinor`, `balances`, `settleUp`, `plannedCosts`, `summarise`), `budget-ops.ts`, `budget-csv.ts`; hooks in `src/data/budget-hooks.ts`; UI in `src/features/budget/` (form state in `expense-draft.ts`, display money in `money.ts`). Open the expense sheet from anywhere with `useExpenseSheet().show({ prefill })` or `({ expense })`; `ExpenseLink` is the stop/booking button. Expenses are saved through the `save_expense` RPC (expense + shares together). Chart colours: `--chart-spent` / `--chart-planned`.
- Warnings, optimise, calendar, undo: pure rules in `src/domain/{warnings,optimise,calendar,undo}.ts`. UI: `Warnings.tsx` (`useWarnings` per day card), `Optimise.tsx`, `Calendar.tsx`/`CalendarBlock.tsx` in `src/features/planner/`, `src/features/undo/Undo.tsx`. An item hook becomes undoable by passing an undo label as the 4th argument of `useTripMutation`; the history is `src/data/undo-store.ts`.
- Checklists (D65: any number of named lists; rename by editing the title, delete with an Undo toast): `src/domain/checklist-ops.ts` (`parsePriced`, `stillToBuy`), hooks `src/data/checklist-hooks.ts`, UI `src/features/checklists/`. Checkboxes that save optimistically are uncontrolled with `key={value}` (a controlled one snaps back for a frame and Playwright's `check()` fails).
- E2E: Tab inside `<input type="time">` moves between its parts; use `locator.blur()` to commit.
- Offline (D14): `src/data/offline/` (Dexie db, `offlineRead` device copies, `persistTrips`, outbox `enqueue`/`replay`, kept files) and `src/features/offline/` (`OfflineSync` in providers, `OfflineBanner`, `/offline` page). Trip writes in `useTripMutation` go to the outbox when offline: **a write must call `repository()` before its first `await`** (calls are recorded synchronously). Queries and mutations use `networkMode: "always"`. The service worker is `public/sw.js` (production builds only). Playwright blocks service workers except in `offline*.spec.ts` (`test.use({ serviceWorkers: "allow" })`); per-page offline: `setPageOffline` in `e2e/offline-helpers.ts`.
- Conditions: pure helpers in `src/domain/conditions.ts`, UI `src/features/conditions/`. Weather goes through `providers().weather` (`daily` and `hourly`; Open-Meteo in range, normals otherwise), fetched once per place by `<TripWeather>` (`trip-weather.tsx`, wraps the planner); read it with `useDayWeather(dayId)` / `useTripWeather()`. Sources are cited only in Conditions → "Sources and cross-checks" (`Sources.tsx`) and in route panels: no footers or footnotes elsewhere.
- Day graph (D66): pure model and readout/finding parts in `src/domain/day-graph.ts` (tested); rush consensus, holidays and crowd events in `src/domain/traffic.ts` (`rushWindows`, `commuterDay`, `rushOn`, `eventsOn`, `legTraffic`). UI in `src/features/graph/`: `DayGraph` (mode switch, hover/keyboard readout in an aria-live region), `GraphSvg` (still layers, theme tokens), `anim.ts` (one canvas per graph, one shared rAF loop, on-screen only, still frame under reduced motion; randomness is seeded so redraws match), `graph-store.ts` (day cards share one remembered mode; Conditions keeps its own). Readout parts are message keys under `graph.read`, worded by `useGraphText()`.
- Trip Log (D64): pure index in `src/domain/trip-log.ts` (`logEntries` dedupes by name key or same kind within 60 m; `groupLog`); UI `src/features/triplog/TripLog.tsx` (Flights → Lodging → Places) and `PlaceRow.tsx`. The category menu sets the kind on every instance via `useUpdateItems`.
- Money on screen is `<Money>` from `src/features/budget/MoneyText.tsx` (inside `<MoneyRates>`): hover/focus swaps its own text to the other currency, `aria-label` holds both. Never write "≈" or "approx" in the UI (`e2e/align.spec.ts` checks every tab).
- Legs (D62): `Leg.tsx` shows time, distance and the mode's cost as plain figures (fares in `src/city-packs/seoul.ts`: transit table, taxi bands, Ttareungyi bike; walking is free); clicking the row (not the mode control) or Enter/Space opens `RoutePanel.tsx`.
- There are no lists (D60): every item has a `day_plan_id`. Shortening a trip deletes the extra days or moves their stops to the new last day.
- Email import (D69–D71): parser in `src/providers/email/parser.ts` (mock heuristics; samples in `samples.ts`), matching and the needs-review booking in `src/domain/email-import.ts`, airports in `src/lib/airports.ts`, addresses in `src/lib/inbound.ts`. UI: `EmailImport.tsx` (Trip Log → "Import from email"); "Looks right" on a needs-review `BookingCard` confirms it and adds its itinerary entries. Webhook: `src/app/api/inbound-email/route.ts` → `src/server/inbound-email.ts` (`receiveEmail`, storage injected) → `inbound-supabase.ts` (secret key, server only). `Profile.inboundToken` comes from the `my_inbound_token()` RPC.
- Assistant (D72, D73): domain in `src/domain/ai/` (`context.ts` trip JSON with stop refs and the system prompt, `tools.ts` schemas + strict `checkCall`, `proposal.ts` calls → changes → `ProposalOps` → `applyOps`, `diff.ts` per-plan rows). Route `src/app/api/ai/route.ts` + `src/server/ai.ts` (request checks, limiter). UI `src/features/assistant/` (`Assistant.tsx` panel, `ProposalView.tsx`, `api.ts` with the dev meter). Accepting goes through `useApplyProposal` (`src/data/ai-hooks.ts`, undo label "ai"). The mock AI (`src/providers/ai/mock.ts`) reads the trip JSON back out of the system prompt and suggests places from `SUGGESTIONS` in the places mock. Model output is untrusted: never write without a person accepting.
- Server-only code lives in `src/server/` (route handlers in `src/app/api/` stay thin). The Supabase secret key is read only there.
- Planner view-model: `deriveTrip()` in `src/features/planner/derive.ts` (pure, tested); map content: `mapContent()` in `src/features/map/features.ts`.

## Key decisions (details in PLAN.md §2)
- Name A2B. Open map stack (MapLibre + OpenFreeMap / "snowfield" fallback) by default; Google is opt-in. Directions links: Kakao in South Korea, Google elsewhere.
- Local backend: Supabase CLI on Docker. Seeds: Seoul (from the A2B prototype and the itinerary Doc; one traveller) + Japan (3 people, 3 hotels).
- Day plans (A/B) are first-class: items belong to a `day_plan`.
