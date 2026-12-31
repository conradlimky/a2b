# A2B: build plan

A collaborative trip planner (Wanderlog-class depth, original identity), grown out of the single-file prototype `../a2b trip planner.html` (A2B, which supersedes the earlier `../SiteC.html`). Status: **awaiting approval**. No code is written until this plan is approved.

**Aligned on 10 Dec 2026 with the prototype (7 Dec version) and the trip owner's decisions: D60–D68.** Overturned decisions are marked "(superseded by D6x)".

Sources this plan is built on:
- The build brief (in chat).
- `../a2b trip planner.html`: the current prototype, the design and feature reference.
- [Seoul Winter Trip Itinerary](https://claude.ai/artifact/TBNtZFbrD2fk2PL1wQZfUB) (Claude Doc, read 9 Dec 2026): the current itinerary and the primary seed trip. It replaces the earlier `.docx`.

---

## 1. What carries over

### 1.1 The A2B prototype (~1,900 lines, vanilla JS + Leaflet + Sortable)

| Area | What A2B does today | Plan |
|---|---|---|
| Visual identity | "Bright and wintry". **The colour of the real sky**: each day is a strip of sky coloured by the sun's actual height minute by minute (indigo night, violet blue hour, rose and orange at the ~17:20 sunset, pale blue noon). Snow settles on every top edge. Hero: a Seoul winter dusk over a snowy ridge and numbered apartment blocks. **Pretendard** throughout, heavy and tightly tracked (`800`, `-.03em`) for titles and big numbers. One accent for actions: **sunset rose** (`#d6336c` / `#ff7aa2` dark), plus violet `#5b3fc4`. Band `#2a2266`. Temperature runs ice blue → coral. Sky ramp tokens `--s1…--s6`, ridge/block tokens for the hero. | **Port as the design system.** Tokens → CSS variables in `globals.css`, mapped into Tailwind; shadcn/ui restyled to them. Components: `<SkyRibbon>`, `<SkyScene>` (hero), `<SnowCap>`, `<Thermo>`, `<Logo>`. |
| Logo + theme | A2B wordmark with a sunrise-arc mark (gradient rose → orange → gold). **The sun in the wordmark is a slider that sets the theme**: high sun = light, deep night = dark. | Keep, as the theme control (with a plain light/dark/system menu as the accessible equivalent). |
| Layout | 45% plan / sticky map, keyboard-resizable splitter, phone: full-screen plan + floating Map button. Tabs: **Itinerary, Trip Log, Budget, Checklists, Conditions**. | Keep tabs; add the brief's Overview, Attachments, Activity, Journal. Phone gets the draggable bottom sheet too. |
| Day colours | 12-colour palette: `#EE7733 #0077BB #EE3377 #009988 #AA3377 #CCBB44 #CC3311 #33BBEE #228833 #882255 #E69F00 #332288` (Paul Tol vibrant set + extras); colour popover; glyph colour by luminance. Item **kinds** (cafe, food, event, outdoor, lodging, transit…) have their own category colours. | Keep the palette exactly; add custom hex + "Reset to default" (§4.2). Re-verify contrast on both map styles; adjust only if a pair fails, and record it. |
| **Plan A / Plan B** (new) | A day can hold alternative plans: Plan A is the default, Plan B etc. are named alternatives (seed: Tue 5 Jan "Skip class: Seoraksan"). Stops number per plan ("B1, B2…"), each plan can be hidden on the map. | **New first-class concept in the data model** (`day_plans`, §4). Not in the brief; it fits real trips (weather, optional days). |
| Pins + routes | Numbered day-colour pins, ~~list places as small circles~~ (no lists: D60), reservation pins with type icons, coloured route lines with outline, hover/select linking. Cached real routes per pair (`routes[from>to]`), with a route panel per leg. | Keep; re-implement on MapLibre/Google markers. |
| **Korea-aware travel** (new) | Per-leg **Kakao Map deep links** (`map.kakao.com/link/by/<mode>/…`) alongside Google; **Seoul subway fare** (₩1,550 base to 10 km, +₩100 per 5 km to 50 km, then per 8 km) and **taxi fare** with day / night / late-night bands. | Keep: a `DirectionsLinkProvider` per region (Kakao in KR, Google elsewhere) and a `FareEstimator` in the city pack. |
| Sky ribbon + conditions | **One graph per day** with a Weather / Temperature / Traffic switch (D66; replaces the separate sky ribbon): sky ribbon with the sun's arc, golden hour, rush hours (multi-source consensus), snow chance per day from climate normals, live Open-Meteo forecast, temperature thermo, sun-time cross-check table, rush-hour source chart. | Keep as signature features (`lib/sun.ts`, `<SkyRibbon>`, Conditions tab), generalised beyond Seoul via a city pack. |
| Trip Log (new) | Flights, then lodging, then every place of interest from the itinerary (once each, grouped by category), each with days, times, cost, booking state and notes (D64). | The brief's reservations view + a booking-status field on items; no separate Reservations tab. |
| Budget | Ledger (paid / share / sent / received), custom splits, settle-up text, **home-currency display** (trip in KRW, shown in SGD at a stored rate and date). | Keep; generalise with Frankfurter rates (§8). |
| Other | Warnings (overlap, hours, closed day, after dark, rush hour, >3 h travel), calendar, undo/redo, ICS/KML/print, JSON import/export, add by map click / "lat, lng" / Google Maps link, trip countdown on the hero, tile fallback "snowfield". | All re-implemented in the new stack. The snowfield becomes the zero-key mock map style. |

What A2B lacks (the bulk of the new work): accounts, a database, collaboration/realtime, RLS, fractional ordering, real places data and photos, time-zone-aware reservations, attachments, offline sync, AI, email import, PDF, journal, guides, i18n, tests.

### 1.2 The Seoul trip *(D113)*

The owner's own itinerary is not in this repository. The tests use a made-up trip, "Winter by the Han River" (17 days, one traveller, base RIVER27), in `src/seed/data/seoul-trip.json`; public builds carry no Seoul trip at all.

---

## 2. Decisions (defaults I've picked; tell me if any is wrong)

| # | Decision | Why |
|---|---|---|
| D1 | **Name "A2B"**, project folder `projects/a2b/`. One constant + i18n key if it changes again. | Matches the current prototype and its logo. |
| D2 | **Map/places/routing default to the open provider set (MapLibre GL); Google is an opt-in set.** Mock mode uses MapLibre with keyless OpenFreeMap tiles when online, else the "snowfield" style. **Directions links are regional**: Kakao Map in South Korea (as A2B does), Google Maps elsewhere. | Google's Routes API doesn't return driving, walking or cycling routes in South Korea, and the trip is in Seoul. Places + map stay on one provider (Google ToS), so providers are chosen as a *set*: `google` or `open` (MapLibre + MapTiler/OpenFreeMap + Photon/Geoapify + OpenRouteService). A Korea router (Kakao Mobility driving, ODsay transit) can slot into `RoutingProvider` later; both need accounts, so I'll ask first. |
| D3 | **Local backend = Supabase CLI on Docker** (`npx supabase`). The local stack generates its own keys. Data access goes through typed repositories, never `supabase-js` in components. | "Runs with zero keys" while exercising real RLS and Realtime. |
| D4 | *(Side lists "Maybe" / "Other ski resorts" superseded by D60: the seed has no side lists.)* **Seed = the current itinerary Doc**, mirroring A2B's sample (`sampleVer 5`): 17 days, Plan B on 5 Jan, lists "Maybe" and "Other ski resorts", flights ZZ-8613 / ZZ-560, RIVER27, To buy/book + To-dos checklists, budget ₩1,500,000, home currency SGD at the stored rate. **The Doc has one traveller**, so a second seed (**"Japan: Tokyo → Kyoto → Osaka"**, 3 people, 3 hotels, a cross-time-zone flight) covers group splitting, collaboration tests and the brief's 3-hotel case. | The real trip is the best demo; the Japan seed covers what a solo trip can't. |
| D5 | pnpm via `corepack enable` (npm if you prefer); Node 22 LTS pinned (moved to 26 on 17 Dec 2026; `engines` still allows 22+). | Speed; Vercel/Supabase target LTS. |
| D6 | **Day plans (A/B) are in scope from M3.** Items belong to a day *plan*; every day has an implicit Plan A. Route optimisation, warnings, totals and pins work per plan. | Carries over A2B's feature; retrofitting it later would touch every query. |
| D7 | No class recurrence model; the weekday class is a `locked` item per day, plus "Duplicate to days…". | Keeps the item model simple. |
| D8 | *(Deferred by D47: plain-text Yjs notes for now.)* Rich text = Tiptap + Yjs, updates over the trip's Realtime channel, compacted into `notes_ydoc` + sanitised `notes_html`. | Brief §7; MIT, no account. |
| D9 | Fractional indexing via `fractional-indexing`; unique per container; regenerate with jitter on collision. | Brief §2. |
| D10 | Charts hand-built in SVG (as in A2B). | Visual consistency, small bundle. |
| D11 | PDF via `@react-pdf/renderer` in the browser; static day maps from the MapLibre canvas (Google Static Maps when the Google set is active). | No server rendering, no account. |
| D12 | i18n: `next-intl`, English first; Korean place names stored alongside English where the provider gives them. | Brief §11; Korean names help on Kakao/Naver. |
| D13 | Rate limiting in Postgres (token bucket + RPC). | No Redis account. |
| D14 | PWA via Serwist + Dexie. *Amended in M8:* a hand-written service worker (`public/sw.js`) instead of Serwist, whose Next plugin needs webpack (A2B builds with Turbopack). It caches the app files, each page opened and OpenFreeMap tiles; trip data lives in IndexedDB (Dexie): the latest copy of the 10 most recently opened trips and the trip list per person, an outbox of writes made offline (recorded repository calls, sent in order on reconnect; refused ones are dropped with a message), and files the person chose to keep. The demo backend behaves like a server when offline, so the same paths run in demo mode and e2e. | App Router support; no build plugin. |
| D15 | AI models via env: `AI_MODEL=claude-sonnet-5-5`, `AI_PARSE_MODEL=claude-haiku-5-5`. Mock AI returns schema-valid canned tool calls. | Brief §1, §9. |
| D16 | Auth: magic link + password locally (Inbucket catches mail); Google OAuth wired but off until keys exist. | Zero-key demo. |
| D17 | *(Crowd events and the day graph: D66, D67.)* Weather + city intel: `WeatherProvider` (Open-Meteo, keyless; mock = climate normals) and a static **city pack** (holidays, rush windows with sources, climate normals and snow days, fare tables, orientation overlay, directions-link provider). Seoul ships; other cities degrade gracefully (the sky ribbon works anywhere). *Amended in M8:* the Conditions tab places each day at its stops (else that night's lodging), asks Open-Meteo only for the next 16 days (normals for the rest, and on any failure), and shows sun times at that place, holidays and crowd events. | Keeps A2B's best features without hard-coding Seoul. |
| D18 | *(M0)* **`NEXT_PUBLIC_DATA_SOURCE=fixture` is the default**: the seed lives in memory in the browser, so the app runs with no backend. `supabase/seed.sql` is generated from the same TS seeds (`npm run seed:sql`); the Supabase repository arrives with auth in M1. | Zero-key demo; one source of truth for seed data. |
| D19 | *(M0)* A2B's `--accent` is renamed **`--action`** (`--action-ink`): shadcn uses `--accent` for hover backgrounds. | Avoids a silent clash. |
| D20 | *(M0)* next-intl **without the plugin or locale routing** for now: messages passed to the client provider, `createTranslator` on the server. Locales arrive in M12. | Works with Cache Components; no request config needed. |
| D21 | *(M0)* MapLibre 6 loads its worker relative to its own module URL, which the bundler rewrites, so the worker is copied to `public/maplibre/` (`predev`/`prebuild`) and set with `setWorkerUrl`. | Otherwise the map never renders. |
| D22 | *(M0)* Playwright runs against a **production build** on :3100 (as in CI); `E2E_BASE_URL` reuses a running server. | Next 16 allows one `next dev` per project folder. |
| D23 | *(M0)* Item-kind colours are A2B's own (`src/lib/kinds.ts`; the prototype had none) and only appear as a small chip; **pins and routes always use the day colour**. | Keeps §4 colour meaning unambiguous. |
| D24 | *(The "≈" marking is superseded by D62.)* *(M0)* Until a routing provider with geometry is on (M3), legs use stored Kakao routes (Seoul) or straight line × 1.3, and the map draws straight segments. Estimates are marked “≈”. | Honest about precision. |
| D25 | *(M0)* npm, not pnpm (D5's fallback): corepack isn't shipped with Node 26. Local Supabase mail goes to **Mailpit** (:54324), which replaced Inbucket in the CLI (D16). | Tooling as installed. |
| D26 | *(M1)* **Client-side auth only for now**: the browser Supabase client (`@supabase/ssr`) holds the session; pages are guarded by `<RequireAuth>` (redirect to `/sign-in?next=`). No `proxy.ts` session refresh or server-side data reads yet. | Every page is client-rendered data anyway; RLS is the real gate. Revisit with server rendering/sharing (M7). |
| D27 | *(M1)* **Fixture backend has auth too**: demo users (You, Maya, Ken, Priya) and local accounts in localStorage, no passwords, with membership/role checks that mirror RLS (`not_found` for non-members, `forbidden` for too-low roles). | The zero-key app behaves like the real one, including two-user isolation. |
| D28 | *(M1)* Multi-table writes go through **security-invoker RPCs** (`create_trip`, `apply_trip_changes`) so they're atomic and still subject to RLS; ids are generated client-side by the same pure functions the fixture uses (`src/domain/trip-ops.ts`). | One code path builds trips and date changes for both backends; tested once. |
| D29 | *(M1)* Home reads the `trip_summaries` view (security invoker) with stop/member counts and the caller's role (`my_role`), which decides the card's rename/delete actions. | One query for the list; actions match permissions. |
| D30 | *(M1)* New-trip destinations come from a built-in city list (`src/lib/cities.ts`: zone, currency, centre) or free text, until the places provider is wired into the wizard (M2). Invites are stored as pending members; invite emails and accept links arrive with sharing (M7). | No external calls in M1. |
| D31 | *(M2)* Items keep a provider reference (`items.place_ref`, e.g. `mock:cafe-onion-seongsu`, `google:ChIJ…`) and a snapshot (name, location, address, kind, hours text, links). The drawer refetches live details from the ref. The shared `places` cache is written only server-side (Edge Function, with the real providers), never from the browser. | No cache poisoning; provider ids may be stored indefinitely. |
| D32 | *(Superseded by D60: there are no list places.)* *(M2)* Saved (list) places on the map: fill = kind colour, ring = list colour, so "pins by type" is visible; numbered day stops keep the day colour (D23). | Types are readable without competing with day colours. |
| D33 | *(M2)* Pasted links are parsed in the browser (Google `place/…/@…!3d!4d`, `?q=`/`query=`; Kakao `link/map|to|by`, `place.map.kakao.com/<id>`). Short links (`maps.app.goo.gl`, `kko.to`) need a redirect lookup, which browsers can't do cross-origin; the box explains this until a server resolver exists. | No proxying third-party URLs from the client. |
| D34 | *(M2)* "Drop a pin" adds the place at once as "Dropped pin" and opens its drawer to rename it (no reverse geocoding in the mock set). | One click on the map, undo via the toast. |
| D35 | *(Lists superseded by D60: dnd moves between days and plans only.)* *(M3)* **Drag and drop = dnd-kit** with one `DndContext` over the itinerary. Drops compute the target and index from pure `placeItems` (`src/domain/plan-ops.ts`), which gives moved items fresh fractional keys between their new neighbours and leaves the others untouched. The row menu ("Move up/down", "Move to day ▸") is the keyboard and screen-reader alternative. | MIT, no account; one pure function for drag, menu and selection moves. |
| D36 | *(M3)* Map visibility toggles (plan eye, legend day/places/bookings) are **personal view state** in the planner store, defaulting to the stored `hidden_on_map` flags; they don't change the trip for others. | Hiding a plan to look at the map shouldn't hide it for tripmates. |
| D37 | *(M3)* Writes that touch per-container unique keys go through **security-invoker RPCs**: `move_items` (two passes via temporary keys, so swaps never collide) and `promote_plan` (parks the old Plan A on a free letter, then swaps letters, primary flag and position). | Atomic and still subject to RLS; the fixture applies the same pure functions. |
| D38 | *(Dragging from a list superseded by D60; chips stay drop targets for days.)* *(M3)* Day chips are sticky drop targets; because dnd-kit adjusts droppable rects for scrolling, the collision check tests chips against their live position first, and auto-scroll only triggers in the outer 5% of the pane. | Long trips: drag from a list at the bottom to any day without scrolling. |
| D39 | *(M3)* A stop with a start time but no length uses the kind's typical length (`DEFAULT_MINUTES`), shown as "–~end". Leg modes: transit, walk, taxi/car, bike, none. | Times read sensibly before the user fills in lengths. |
| D40 | *(M4)* Booking times are wall-clock values with an IANA zone per end (`start_tz`, `end_tz`); real instants are computed only to order bookings, measure durations and validate "ends before it starts". The "+1/−1" is the difference between the two local dates. | Matches tickets ("23:40 SIN → 07:15 NRT +1"), survives DST and the date line, and needs no server zone logic. |
| D41 | *(M4)* A booking's itinerary entries are ordinary items with `reservation_id` + `reservation_role` (`start`/`end`, one each, unique). `syncBookingItems` (pure) adds, moves or removes them whenever the booking is saved; same-day restaurants/activities get one entry with a length. Lodging nights are derived (`staysOn`), not stored as items. | Entries drag and print like any stop; a 16-night stay doesn't create 16 rows; one function keeps both backends in step. |
| D42 | *(M4)* Attachments: rows in `attachments`, files in the private `attachments` bucket at `<trip id>/<uuid>-<name>`; Storage policies take membership from that first folder (`storage_trip()`), 10 MB and a MIME allow-list on the bucket. Opened through 5-minute signed URLs. The fixture backend keeps files as data URLs under their own localStorage key (2 MB cap). | No public URLs; viewers read, editors write, outsiders get "not found"; the demo still works with zero keys. |
| D44 | *(M5)* Demo mode keeps one signed-in person **per browser tab** (sessionStorage), and tabs hear each other's saves over a BroadcastChannel. Two tabs of one browser are two people: that's how the fixture shows presence, live edits and shared notes with no accounts or server. | The collaboration features can be tried, and e2e-tested, in zero-key demo mode. |
| D45 | *(M5)* Live updates: each trip has one channel (`trip:<id>`). Row changes (Supabase postgres_changes, filtered by trip and checked against RLS per subscriber) and a "changed" broadcast that every successful write sends trigger a batched read-back of the trip (≤ 60 ms wait). Presence is keyed by user and carries the stop or day being edited. The channel joins with the user's token, never as anon. | Reading the trip back keeps one code path for every table and both backends; the broadcast ping skips the WAL → Realtime → RLS delay (~0.7 s locally) for the common case, and row changes catch everything else. |
| D46 | *(M5)* The activity feed comes from a Postgres trigger (`log_activity`) on Supabase and from a before/after diff (`diffActivity`) in the fixture; moves (only plan, list or position changed) are their own verb. Capped at 300 per trip in the demo. | One feed, written where the change happens, so no client can skip it. |
| D47 | *(Day notes superseded by D61; the plain-text Yjs model now applies to stop notes.)* *(M5)* Day notes are **plain text with Yjs** (one Y.Text per day, updates over the trip channel, state saved in `days.notes_ydoc`, text in `days.notes`). Tiptap rich text (D8) is deferred. Plain text saved before Yjs is turned into Yjs state with a fixed client id, so every client derives the same history. | Concurrent typing merges now with a small, testable surface; rich text can layer on the same Y.Doc later. Deviates from D8 for now. |
| D48 | *(M5)* Roles: owner (one, moves only through `transfer_ownership`), editor, viewer. **Viewers can comment.** Only the owner manages people, roles and the share link; `trips_guard` and `members_guard` enforce this under RLS. Invites are links (`/invite/<token>`); accepting needs the signed-in email to match the invited one. | Comments are how viewers take part; a forwarded invite link can't be used by someone else. |
| D49 | *(M5)* The share link (`/s/<token>`, 22-char random token, off by default) opens a read-only, signed-out copy through the `get_shared_trip` RPC, which leaves out emails, confirmation numbers, costs, booking notes, files and comments. Turning it off kills the token; turning it on again makes a new one. | Shareable plans without leaking bookings or contact details. |
| D50 | *(The "≈" home-currency display superseded by D63.)* *(M6)* Money is stored per expense in **its own currency with the rate to the trip currency at the time** (`fx_rate`, 1 unit in trip currency); totals are integer minor units of the trip currency (`decimals()` from Intl). Later rate changes never touch history. The home-currency view uses one stored trip rate (`home_rate`, `home_rate_date`), refreshed only when someone presses "Use today's rate", and every home amount is marked "≈". |
| D51 | *(M6)* Splits: equal (included or not), exact amounts, percent, shares. Rounding uses largest remainder with earlier people winning ties, so parts always sum to the total. Exact and percent must add up before saving (form, fixture and `save_expense` RPC). |
| D52 | *(M6)* Settle-up is greedy: the person owed most is paid by the person owing most, repeated. At most n−1 repayments; optimal for the trip sizes we have. "Mark as paid" records a settlement (from → to, amount), which counts in the balances and can be undone. |
| D53 | *(M6)* **Ranked horizontal bars instead of the donut** by category (deviates from M6's "donut"): lengths compare better than angles, each bar carries its figure, and the same spent/planned two-series encoding runs through the meter, the category bars and the day bars. Colours: spent `#257de0`/`#338ced`, planned `#f47230`/`#e76624` (light/dark, validated for colour-blind separation); light orange is below text contrast, so figures are always printed and the day bars have a table view. |
| D54 | *(M6)* "Planned" is the cost on stops and bookings that no expense points at (`plannedCosts`). An expense made from a stop or booking keeps `item_id`/`reservation_id`, so paying for something moves it from planned to spent instead of counting it twice. The Japan seed's paid bookings now point at their expenses. |
| D55 | *(M7)* **Undo/redo covers itinerary items**: every add, edit, move, delete, optimise and calendar change records the affected items before and after (`diffItems`), per trip, newest 50, in the tab's memory (gone on reload). Undo writes the "before" side back (last write wins against someone's later edit). Day, plan, booking, budget and checklist changes aren't in the history yet. Moves, deletes and optimise also offer "Undo" in a toast; ⌘/Ctrl+Z, ⇧⌘Z / Ctrl+Y. |
| D56 | *(M7)* Warnings per day plan, pure in `domain/warnings.ts`: closed that weekday, outside opening hours (a trail's cut-off is written "Entry until 12:00" and only the arrival must be inside), overlapping the previous stop, outdoors after sunset, leaving in a weekday rush hour, after the city's last trains (a rough per-city hook, Seoul ≈ 23:30), and over 3 h of travel in a day. Stops without a set time get one from the previous stop plus travel. A straight-line travel guess never makes a set time "overlap", and 15 min late on a real route is tolerated. Rush hour, after dark and long travel are notes (grey), the rest warnings (orange). |
| D57 | *(M7)* Optimise per plan: stops with a pin are reordered (nearest-neighbour + 2-opt); locked stops (the class), booking entries and lodging stay put, and by default so do stops with a set time (untick to include them). Start and end default to the lodging you wake up in and sleep in. Preview shows the new order and the time saved; applying is one undoable step. Set times don't move with the stops, so warnings may follow. |
| D58 | *(M7)* The calendar is a List / Calendar switch inside the Itinerary tab (no new tab): one column per day showing its current plan, 06:00–24:00 (widened as needed), 15-min snap. Drag to move (across days too), drag the bottom edge to resize, or ↑/↓ (Shift: length) and ←/→ on a focused block. A moved stop gets a set time and takes its place in the list by time. |
| D59 | *(Fixed packing/to-do kinds superseded by D65: any number of named lists.)* *(M7)* Checklists: packing/to-buy and to-do lists with assignees and optional prices ("Crampons, ₩20,000" in the add box keeps the price). Unticked priced items show as "still to buy" per list; they don't count in the budget, because they often repeat a stop's cost or an expense (Konjiam, the ski helmet). Seed: the Seoul lists' prices were split out of their text; Ulsanbawi's hours are "Entry until 12:00 (winter)". |
| D43 | *(M4)* Bookings placed or found from an address use the places provider's `resolveText` (mock in demo). The prototype's ZZ-8613 time is a landing time, so the seed stores it as an arrival-only flight. | Stays and tables get map pins without a separate geocoder; no invented departure time. |
| D60 | **The itinerary is the only list.** No lists ("Maybe", "Other ski resorts", "Places to visit"), no New list, no list places on the map, no drag from a list, no unscheduled clustering or list↔map linking. Every item belongs to a day plan. Migration `20261217000000_one_list.sql` moves any list items to the trip's last day (Plan A, after its stops), then drops `lists`, `items.list_id` and the XOR check. Shortening a trip offers "Delete the extra days" or "Move their stops to the new last day". | Owner's decision (prototype 7 Dec): one place to plan, nothing parked off to the side. |
| D61 | **No day notes and no trip notes.** The day-notes UI and Edit trip's notes field are gone; stop notes stay and use D47's plain-text Yjs model (`items.notes_ydoc`, text in `items.notes`). The migration exports non-empty day/trip notes to `tmp/notes-export-<date>.json`, then drops `days.notes_html`, `days.notes_ydoc` (and `days.notes`) and `trips.notes_html`. | Notes live with the stop they're about. |
| D62 | **No "≈" or "approx" in the UI.** Legs show time, distance and a cost for the chosen mode as plain figures: transit = stored route fare, else the Seoul subway table; taxi = meter fare with day / night / late-night bands; bike = Ttareungyi ₩1,000 per hour started; walk = free. Changing the mode changes the cost. Clicking a leg anywhere except its mode control expands the route panel (Enter/Space too). | The owner reads figures as plans, not promises; the route panel says where each figure comes from. |
| D63 | **Home-currency amounts without "≈"**: hovering or focusing any amount swaps that element's own text to the other currency and back on leave (no tooltip); each amount keeps an aria-label with both values. | Prototype behaviour; one number at a time. |
| D64 | **Trip Log** = Flights (all non-lodging bookings), then Lodging (each with add, edit, delete), then every place of interest from the itinerary across all plans, once each (same normalised name, or same kind within 60 m), with its days and times, cost, booking state and notes; the name jumps to the stop. Grouped by category by default (food, cafés, sights, outdoors, activities, events and markets, shopping, nightlife), or by day, or A–Z. Kinds transit, lodging and other (airports, stations, trailheads, lodging, class, "Lunch by Achasan station") go in a collapsed "Left out of the log". A per-place category menu sets the kind on every instance. No Reservations tab. | Prototype 7 Dec: the log is an index of the trip, not a second itinerary. |
| D65 | **Checklists**: any number of named lists: "New list", rename by editing the title, delete with Undo (list and items restored). Seed: "To buy/book" (the doc's list) and "To-dos". | Owner's lists aren't limited to two kinds. |
| D66 | **One graph per day, `<DayGraph>`**, small on each day card and large in Conditions, replacing the sky ribbon. A Weather · Temperature · Traffic switch (toggle buttons, `aria-pressed`): day cards share one remembered choice, Conditions keeps its own. X-axis 05:00–24:00 ticked every 3 h in the trip's zone, a stops band (day colour, `1…`/`B1…`), hover/arrow-key cursor with a readout (`aria-live`). Weather: the real sky by sun altitude, the sun's arc and disc, half-sun sunrise/sunset labels, golden light, a snowy ridge, and canvas precipitation (snow, or rain above about 1 °C) scaled by mm/h. Temperature: live hourly else a diurnal model from the normals (low just before sunrise, high mid-afternoon), ice blue → coral fill, 0° line, min/max. Traffic: a four-lane road with snowbanks, rush windows from the city pack's source consensus (rose, lighter where fewer sources agree), cars inside rush windows, tumbleweeds outside, "No commuter rush" on weekends and holidays, gold crowd-event bands with a slow jam, and triangles at each leg's departure (highlighted inside rush or an event). One canvas per graph, `requestAnimationFrame`, devicePixelRatio, animated only on screen and in a visible tab; reduced motion draws one still frame. Conditions: a large graph with a day picker, a one-line finding, the whole-trip overview, then "Sources and cross-checks". | Prototype 7 Dec: one place to read a day's light, cold and crowds. |
| D67 | **Crowd events** in the city pack (`events`: date, window, place + radius, short and long label, sources). Seoul: Bosingak bell-ringing 31 Dec 22:50–00:20 (Seoul City; Asia Economy, about 100,000 people; Korea Times, subway to 02:00) and New Year sunrise crowds 1 Jan 06:00–08:30 (Korea Tourism Organization: Achasan, 40,000+). Shown as a band on the traffic graph, in the readout, in the day header and as a flag on legs leaving inside the window. Public holidays have no commuter rush; 31 Dec is a working day. | Crowds matter as much as rush hours on those two days. |
| D68 | **Seed follows the itinerary Doc revision 538** for 1 Jan (Achasan sunrise festival first, then Baegundae from Bukhansan Ui station by 10:00, dinner near base) and 9 Jan (breakfast, Achasan ridge from Achasan station exit 2 at 09:00 to Yongmasan, lunch by Achasan station, Gyeongbokgung with last entry 16:00, Bukchon, Insadong/Ikseon-dong, Tosokchon). | The Doc is the source of truth for the seed. |
| D69 | *(M9)* **Email import never touches the itinerary on its own.** A parsed confirmation becomes a booking marked "Needs review" with no itinerary entries; "Looks right" confirms it and adds them. The trip is matched by dates (a day of slack each side) and, as a tie-break or for undated trips, the destination (airport city, address or text). A booking that looks like one already there (same flight on the same day, or same reference) is flagged, not merged. | Unreviewed email can't rearrange a plan; duplicates stay visible. |
| D70 | *(M9)* **Import addresses** are `trips+<token>@NEXT_PUBLIC_INBOUND_EMAIL_DOMAIN`, one random 12-hex token per person in `inbound_addresses` (readable only by its owner: tripmates can read each other's profiles). The webhook `/api/inbound-email` takes a provider-neutral JSON body {to, from, subject, text} with `x-inbound-secret`; with Supabase it writes with the server-only secret key (`inbound_emails`, `reservations.source_email_id`); in fixture mode it only reports what it read. No mail service is wired (Postmark/Resend/Mailgun need an account). | Works the same behind any mail service; nothing leaks between people. |
| D71 | *(M9)* **Gmail import behind `NEXT_PUBLIC_GMAIL_IMPORT=1`**, through a `MailboxSource` provider whose only implementation is a mock serving the sample confirmations. Real Gmail needs a Google Cloud OAuth client and Gmail's restricted-scope review: waits for the owner's OK. | Flag and interface ready; no account added. |
| D72 | *(M9)* **The assistant proposes, people accept.** The browser sends a compact trip context (days, plans, stops with short refs s1…) to `/api/ai`; the server adds the rules and five tools (`add_stop`, `create_plan`, `move_stop`, `remove_stop`, `set_time`) and asks the `AIProvider`. Tool calls are checked strictly, places are resolved through `PlacesProvider`, and the result is shown as a per-plan diff; Accept applies it as one undoable write, Reject changes nothing; a proposal the trip has outgrown is refused. Locked or booked stops are left alone. Only the mock provider exists: the Anthropic one (`@anthropic-ai/sdk`, `AI_MODEL`) needs an API account and waits for the owner's OK; with a paid provider the route refuses fixture mode (no sign-in = open proxy). | Model output is untrusted; nothing is written without a person. |
| D73 | *(M9)* **Rate limit**: token bucket of 10 requests, refilled one per 30 s, per person: Postgres `take_token('ai')` (security definer, sizes fixed in SQL, needs a signed-in caller) with Supabase, an in-memory bucket with the same rule (`src/domain/rate-limit.ts`) in fixture mode. **Dev token meter** under the assistant (development builds, or whenever the mock answers): calls, input/output tokens, model and an estimate in USD. | D13; cost visible while building. |
| D74 | *(M10)* **Exports are built in the browser** from `deriveTrip()`: KML (one `<Folder>` and one `<Style>` per day in `dayColour`, Plan A placemarks "1. Name" plus its route as a LineString, other plans as "Plan B…" subfolders), ICS (Plan A's timed stops and every booking, in UTC so any calendar shows local time; a booking's itinerary entries are not repeated; lines folded at 75 octets), PDF (`@react-pdf/renderer`, loaded on demand, Pretendard copied to `public/fonts/` so Korean prints; no day maps yet), and a print stylesheet (the plan pane only). | No server, no account; one source of truth for numbering and colours. |
| D75 | *(M10)* **Whole-day route links** under each day: Google split into overlapping parts of 11 points (origin, 9 waypoints, destination), Kakao into parts of 5; Kakao first where the city pack prefers it. Mixed or transit modes open without a mode (Google can't take transit waypoints). | Matches each app's limits; parts share their end stops so nothing is skipped. |
| D76 | *(M10)* **Import reuses the assistant's proposal/diff.** Names (one per line), CSV (header row; name, day, plan, time, minutes, notes, address, lat, lng in any order) and KML (Day/Plan folders as A2B writes them) become rows → `importProposal` → the same `ProposalView` and `useApplyProposal(…, "import")`. Rows without coordinates go through `PlacesProvider.resolveText`; unknown names are listed as skipped. Max 300 rows / 2 MB. | Nothing is written before Accept; one Undo takes it all back. |
| D77 | *(M10)* **Notifications are rows made where the event happens**: database triggers for comments (mention vs comment), invites accepted (to the owner) and bookings from email; `notify_trips_starting()` for "Trip starts tomorrow" (in the trip's own time zone, one per person per start date via `dedupe_key`). People can only read and mark read (column grant on `read_at`). Per-kind prefs in `profiles.notification_prefs` (in A2B / email), gaps filled by defaults kept identical in TS (`DEFAULT_PREFS`) and SQL (`notif_default`). The fixture makes the same rows in `fixture/notifications.ts`. | One source per event; the bell, the digest and email share the rows. |
| D78 | *(M10)* **Digest without a scheduler dependency**: the app calls `my_due_notifications()` whenever it lists notifications (so the reminder appears the day before even with no cron), and `POST /api/digest` (`x-digest-secret`, hourly from any cron) runs it for everyone and emails what each person chose by email through `EmailSender` (the mock until a mail service is approved), marking `emailed_at`. | Works locally and free; adding a real mail service later is a provider swap. |
| D79 | *(M11)* **Guides are a snapshot built by the database from an allow-list.** `publish_guide(trip, summary)` (owner only) stores `guide_content(trip)`: trip title, description, place, time zone, centre and per day its title, colour and plans with stops (name, kind, type, coordinates, address, start time, duration, notes, travel mode, opening hours, place ref). Booking entries (`reservation_id` set), costs, links, booking status, dates, people, files, comments and emails never leave the trip. Clients cannot write `guides`; republishing keeps the slug; anyone can read. `buildGuideContent()` mirrors it for the demo backend (the two produced identical JSON for the Seoul trip when M11 was built; there is no automated check that keeps them in step). | The acceptance rule ("no costs, reservations, attachments or emails") holds by construction rather than by a client remembering to strip fields. |
| D80 | *(M11)* **A guide renders as an undated, read-only trip** (`guideBundle()` → `PlannerBody` with a badge), so guides get the itinerary, map, day graph and Trip Log for free. "Use this guide" makes an undated trip of the same length and adds the guide's plans and stops (`copyGuideInto`). | One renderer for trips, share links and guides. |
| D81 | *(M11)* **Ideas** (Itinerary, editors): stops from published guides for the same city pack or place plus `places.nearby()` for sights, food, cafés and outdoors around the trip, minus anything already in the trip (same name key or within 60 m, the Trip Log rule), ranked by how many guides include them, then distance from the trip's centre. Fetched only when the panel is opened. | No ranking service; works offline from the mock gazetteer. |
| D82 | *(M11)* **Journal**: one entry per day (`journal_entries`, ≤20,000 characters), photos shrunk in the browser to 1600 px JPEG (≤4 MB) and kept in the private attachments bucket under `<trip>/journal/`, "where you went" is the existing `items.visited` flag across all plans, ordered by start time. The public link lives in `journal_links` (so turning it on is not a trip edit); `public_journal(token)` is callable only by the server, which signs the photo links for an hour (`/api/journal/[token]`). | Photos never become public objects; the link can be turned off and the page stops working at once. |
| D83 | *(M12)* **Accessibility is tested, not just reviewed**: `e2e/a11y.spec.ts` runs axe (WCAG 2.1 A/AA) on the sign-in, Explore, guide, trip list, settings and all seven planner tabs in light and dark, failing on serious or critical findings, plus a keyboard-only run (skip link, tab arrows, adding a stop from the keyboard, details drawer returning focus). Visible text is always part of a control's accessible name (WCAG 2.5.3): extra context goes in `sr-only` text after it, not in an `aria-label` that replaces it. | Catches regressions in CI; the label rule keeps voice control ("click Add details") working. |
| D84 | *(M12)* **Drag performance by keeping dnd-kit subscribers thin**: `useSortable`/`useDroppable` live in small shells (`SortableRow`, `DropSection`) that take the row or card content as `children`, so a pointer move re-renders only the shells. MapLibre's `will-change: transform` on each HTML marker is turned off for A2B pins (300 compositor layers cost more per frame than painting them together). No list virtualisation: a 14-day, 300-stop trip opens in about a second and virtualising would break print, find-in-page and day anchors. | Measured with `src/seed/large.ts` (`e2e/perf.spec.ts`, `perf.test.ts`): the app's script during a drag is a few ms per second. |
| D85 | *(M13)* **Today is its own tab, judged in each day's zone**: the day whose date matches now in that day's time zone; before or after the trip (or undated) it previews any day from a picker and never shows "now". During the trip a trip opens on Today the first time it's opened in a browser tab. "Leave by" = the next stop's start minus the leg into it (rounded up to the minute); "Been here" is the journal's `visited` flag. | One screen for the day you're in, without a separate mode; no new data. |
| D86 | *(M13)* **Running late pushes, it doesn't re-plan**: the anchor stop (first unvisited, timed, unfixed stop that hasn't ended) and every later timed stop move by the same minutes, up to the first fixed stop (locked, or made from a booking), which keeps its time along with everything after it. Visited and untimed stops stay put; a push past midnight is refused. The row menu's "Shift times" does the same from any stop (±15, +30, +60). One write, undoable. | Predictable: people can say what moved and why; warnings already flag any overlap a push makes. Re-planning around slack is the optimiser's job. |
| D87 | *(M14)* **Ready check is derived, never stored**: `readiness(view)` lists open ends from the trip alone (no dates; nights with nowhere to stay, or "no stays booked" once when there are none; places still to book; bookings needing a check; days with no stops; stops on a closed day or outside opening hours on each day's main plan; flight/train/bus/ferry bookings with nothing attached; pending invites; unticked checklist items), each with the tab that fixes it and the first day concerned. Shown on Overview before and during the trip, hidden after. | Nothing to keep in sync; it can't go stale. |
| D88 | *(M14)* **Packing ideas are suggestions with a reason**, from the weather the Conditions tab already has (forecast or typical), outdoor stops and bookings; an idea disappears when any checklist item covers it (whole-word keywords, so "Gloves" covers gloves and "that" doesn't cover "hat"). Added items go to the list titled "pack…", else the first packing-kind list, else a new "Packing" list. Editors only. | Cheap, explainable, and no account needed (no AI model). |
| D89 | *(M15)* **Free time is the space between timed stops** (and after the last one until 21:00), at least 60 minutes. An idea fits when travel there, its usual length by kind (`USUAL_MINUTES`) and travel on to the next stop fit the window, using straight line × 1.3 at the mode's speed (the routing mock's estimate), and when it's open: structured hours from the places provider, else the guide stop's free-text hours, else "opening hours unknown" (allowed, ranked after known ones). Ranked by minutes on the move. Adding one inserts it right after the stop before the gap, with that start and length. Editors only. | Uses the Ideas pool (guides + nearby) so there's one source of suggestions; no extra provider calls per window. |
| D90 | *(M15)* **Import skips what's already there**: a row whose place is already on that day's plan (same name key, or within 60 m), or earlier in the same import, is skipped with "already on Day n" instead of added twice. | Closes M10's duplicate gap; the preview says what was left out. |
| D91 | *(M16)* **Photos find their stop from EXIF, read on the device**: a small pure parser (`readExif`) reads the original JPEG's DateTimeOriginal and GPS in the browser; `matchPhoto` puts the photo on the trip day of that date (else the day it was added to) and on the stop running at that time (30 min grace, visited stops first, only when the dates agree), else the nearest stop within 300 m, else no stop. The upload is the canvas-resized copy, which has no EXIF: the location never leaves the device. Editors change only a photo's caption (≤ 500) and stop afterwards (column grants on `caption, item_id`; the stop must be on the trip); the public journal shows both. | Matching without uploading location data; no new dependency. |
| D92 | *(M17)* **Undo covers plans, day edits and bookings**: `useTripMutation` diffs items, plans, days (colour and title only: collapsed and hidden are how someone is looking) and bookings before and after; `restoreTrip` writes one side back with the existing repository methods, bookings and plans before their items, whole-plan and whole-booking removals last (their rows go with them). A booking that comes back brings its itinerary entries in the same save. Files attached to a deleted booking are gone for good: the delete dialog says so, and Undo brings the booking back without them. Days added or removed by changing the trip's dates are not undoable. | One history for every planner edit, no new backend calls. |
| D93 | *(M18)* **Touch drags start with a long press on the row**: dnd-kit's mouse sensor (after 6 px, from the grip) and touch sensor (hold 350 ms, 8 px tolerance, anywhere on the row) replace the pointer sensor, so a swipe over the itinerary scrolls and a press-and-hold picks the stop up (with a short vibration where the phone supports it). The row turns off text selection and the iOS callout on coarse pointers. Keyboard dragging is unchanged; "Move to" in the row menu stays the non-drag way. | A phone has no precise grip to aim for; holding is the platform's drag gesture. |
| D94 | *(M19)* **PDF day maps are vector sketches, not map images**: each day with two or more located stops on Plan A gets a 523×150 pt drawing: the route in the day's colour, numbered pins (pins closer than 15 pt share one marker, "4, 5, 6"), north up, true proportions (`fitPoints`, equirectangular with cos-latitude) and a round-number scale bar. No basemap: tiles would mean fetching (and licensing) imagery inside the export, and the itinerary below already names every stop. Other plans are listed, not mapped. The journal's route sketch uses the same projection. | Works offline, prints crisply, no new service. |
| D95 | *(M20)* **Stop pins are a MapLibre layer**: one GeoJSON source (`promoteId: "id"`) with a symbol layer whose icons are drawn on a canvas the first time MapLibre asks for them (`styleimagemissing`, keyed by colour and label), so there's no glyph server and the snowfield fallback shows them. A circle layer under it rings the hovered (feature state) and selected pin in `--action`; hovering a day dims the other days' pins through one paint expression. Keyboards and screen readers reach pins through `PinList`: one button per pin, hidden until focused, then shown over the map; focus highlights the pin and its row like hovering, Enter selects it. Booking pins (a handful) stay HTML markers. `data-rendered-pins` on the map container counts what the layer drew (for tests). | 300 DOM markers cost a compositor layer each and moved on every frame of a pan; a layer moves with the map. |
| D96 | *(M21)* **Web push with our own VAPID keys, sent from the app's server**: browsers subscribe through the service worker (`public/sw.js` shows the message and opens its trip on tap); `save_push_subscription` stores one row per browser (`push_subscriptions`, RLS: own rows; a browser that signs in as someone else moves to them). The server (`/api/push`, secret key) claims notifications not yet pushed in one `update … returning` (so two runs never send one twice, and only the last 6 hours: no backlog for a new device), sends each to its person's devices if they want that kind by push, and drops subscriptions the push service says are gone (404/410). It runs when a signed-in browser nudges it after a saved change (debounced, 'push' rate-limit bucket) and from the daily cron (`GET /api/digest` with Vercel's `Authorization: Bearer CRON_SECRET`). Push follows the in-app rows, as email does: a kind switched off in A2B isn't pushed either. The demo (fixture) has no server, so it only stores the choice. | No push vendor or account; works on Vercel's free plan (one cron a day); the private key never leaves the server. |
| D97 | **1 and 9 Jan swapped in the seed and the Doc** (replaces D68 for those days): the Achasan ridge follows the sunrise on 1 Jan and the palace afternoon moves with it; Baegundae is on 9 Jan. | The user asked for the swap. Baegundae ends about 15:00, an hour from a palace whose last entry is 16:00, so the palaces could not stay on 9 Jan. |
| D98 | *(M22)* **The app is a suitcase.** Home is a baggage belt with one case per trip; opening a case shows the trip's sections as objects (map, phone, passport, wallet, clipboard, packing cubes, shopping bag, camera, umbrella, luggage tag). The tab row stays, so every section still works by keyboard, screen reader and test, and the case can be reopened from it. A trip opened by its address goes straight to the plan (Today during the trip, D85). | The owner picked this idea from three clickable mockups (27 Dec 2026). |
| D99 | *(M22)* **3D = three.js, no React wrapper**, one small shared stage (`src/three/`). Models are made by our own Blender scripts (`art/`), merged with vertex colours and Draco-compressed (`public/models/`, under 2 MB in all). A scene draws only while something moves. Without WebGL the plain list is shown. | One new dependency; quick on phones; nothing copied from elsewhere. |
| D100 | *(M23)* **The mini city is built from the trip's own stops**: true relative positions, nudged apart where buildings would overlap, one model per type of place. It is the map pane's first view; the street map stays one tap away and takes over for dropping pins. | Works for any destination without modelling each city. |
| D101 | *(M24, M25)* **3D packing and the cart read the checklists** (new kinds and optional fields on the same items), and the plain list stays beside them. | One list, no copies to keep in step (D59, D65, D83, D88). |
| D102 | *(M25)* **Shop details come from a built-in guide** (`src/providers/shopping`), picked by the trip's time zone: South Korea and Japan, elsewhere a map search. Prices with a source carry it in `src`; the rest are our own ranges. | No scraping and no account; live prices can replace the guide behind the same interface. |
| D103 | *(M27)* **Formatted notes are plain text with light marks** (`**bold**`, `- ` lists, web links; `src/lib/rich.ts`), not Tiptap (replaces D8). Written notes open as they read, with an Edit button; exports drop the marks. | Keeps the shared plain-text model (D47) and every old note, with no new dependency. |
| D104 | **Trip file** (demo only): Overview → Export → "Trip file" saves the whole trip (bookings, costs, lists, journal, attachments) as one JSON file; "Open a trip file" on the home page brings it to another browser and asks before replacing the trip there. Share and invite links stay out of the file; everything read back is checked with zod. | The demo keeps trips in one browser; this moves or backs one up without an account. |
| D105 | **Typical weather anywhere**: dates without a forecast use the city pack's climate normals, else the average of the last five years' records within 3 days of the date (Open-Meteo archive: free, no key; five small requests per place). Shown as "typical", with "rain" or "rain or snow" by temperature. | Trips outside Seoul said "No weather data for this place yet" until 16 days before. |
| D106 | **Calendar**: each day's plan is chosen in its column header, four zoom steps in the corner (the time in the middle stays put), timed notes show as outlined blocks, and overlapping times sit side by side. **Running late moves timed notes too**, as "Shift times" already did; a note that would leave the day keeps its time. | Plan B could only be seen on the calendar by switching it in the list first; "Buy crampons, 12:00" was missing from the calendar and stayed behind when the day ran late. |
| D107 | **Any city for a new trip**: the 39 built-in cities show at once, then Open-Meteo's geocoder (free, no key) adds towns, cities and islands worldwide with their centre and time zone; the currency comes from the country (`src/lib/currency-of.ts`). Without a connection only the built-in ones are offered, and any text can still be added. | "Lisbon" was just a word: no map centre, weather, time zone or currency. |
| D108 | **Place search worldwide** in the open set: Photon (komoot's free, keyless search over OpenStreetMap), with built-in places within 100 km of the trip first and streets last. Names looked up by an import or the assistant go one at a time and must be within 500 km of the trip. It has no opening hours, ratings or photos. Without a connection the built-in places remain. | The live site only knew about 250 places, nearly all in Seoul and Japan. |
| D109 | **Backgrounds**: every place has its own print over its ground colour (15 tiles drawn by `scripts/gen-patterns.mjs`, used as CSS masks), its own night colour, and a faint tint on its pages; the home page's suitcases stand in an airport hall whose window follows the sun slider. | Flat colour behind every screen looked unfinished. By day a print only ever moves away from the text colour, so it can't cost legibility; `--action` by day is a shade darker (#c62a60) to stay readable on the tints |
| D110 | **Street routes** in the open set: walking, cycling and driving legs come from OpenStreetMap's public OSRM server (FOSSGIS: free, keyless, worldwide), one request at a time with a second between, and each answer is kept on the device (Cache storage `a2b-routes`) so a leg is asked for once. The street map draws those legs along the streets. Estimates show until an answer arrives and whenever there is none. It credits OpenStreetMap in the route panel, as its rules ask. | Straight line × 1.3 was up to a third out on short walks. Public transport isn't covered, and driving has no traffic: those would need an account (Kakao, ODsay, Google). Supersedes D24 for these modes |
| D111 | **Ideas from what is nearby**: for each free window the open set asks Photon what lies within a short walk of the stop before it (museums, sights, parks; restaurants, cafés, bakeries), and shows the best of each kind first. Without a mode of its own, a hop under 1.2 km is a walk and anything longer is public transport, in every city. Free servers are asked one thing at a time through `gentleSource`. | The built-in places cover Seoul and little else, so gaps elsewhere stayed empty. Photon blocks bursts of requests (seen in testing) |
| D112 | **Public transport without a stored route** takes 15 minutes plus 3.5 a km (straight line) up to 14 km and 0.9 a km beyond, and never longer than walking. | A flat 20 km/h was 15 minutes short on hops of 1 to 5 km, so "Leave by" came too late, and hours too long between cities. Fitted to the 64 real journeys in the Seoul pack; other cities are assumed to be alike |
| D113 | **The owner's trip stays on their computer.** `next.config.ts` picks the Seoul trip per build: `private/seoul-trip.json` (git-ignored) when it exists and the build isn't on Vercel, the made-up test trip with `A2B_SAMPLE_TRIP=1` (e2e), otherwise none. `version` in the file goes up when its lists gain things, and `seedUpdate()` adds them to browsers that saved the trip earlier; product links reach things that never had one. |
| D114 | **No Checklists section** *(owner's request; supersedes D59 and D65's screen)*. The tables stay as the storage behind Packing and Shopping; the ready check says what's still to pack and to buy. To-do lists, assignees, and renaming or deleting a whole list have no screen. What someone deletes stays deleted when the owner's file gains things (`since`). |
| D115 | **What a thing to buy is for** *(owner's request)*: built-in rules match its words to stops on the plan and say which day it's needed, whether it can be hired there, and which known shop is near a stop made before that day. No AI, no cost. | "I need a ski helmet" should lead to the ski day and a shop on the way, not to any mall. Shop places in Seoul come from OpenStreetMap once, so the card never claims a branch is the nearest. |
| D117 | **The same basics everywhere** *(owner's request)*: anything a person typed in can be renamed and deleted where it's shown, and dragged when its order is theirs. Lists ordered by date, place or size keep that order; whole lists stay fixed (D114). | One pencil and one field (`src/components/Rename.tsx`), so it works the same in every section. |
| D118 | **For the days on the road**: the budget says what's left for each day still to come, Conditions starts at today (earlier days folded), Undo and Redo show up with the first change so every section fits the bar, and the interface explains itself without helper text. |
| D119 | **Find** (the magnifier in the section bar, ⌘/Ctrl+K): days, stops, bookings, packing with its compartment, shopping and expenses; choosing one opens its section at it. |
| D120 | **Repack**: takes everything out in one step to undo. A thing that's out remembers its compartment (`slot` stays, `done` is false), so a tick puts it back. Undoing an edit to things on a list puts back only what that edit changed. |
| D121 | **Finished days fold away** in the Itinerary during the trip ("3 earlier days"); a day chip, a map pin, Find and printing open them. The Journal starts with writing and photos; sharing comes last. |
| D122 | **Today names the shops on the way**: as few as cover the shopping list, within 1.5 km of a stop still to come, at most three, what is needed soonest first; ticking there marks it bought. |
| D123 | **Fifty city packs** (Seoul + 49, Asia first, for a Singapore-based student; list and order in §9). A pack is data, not code: `src/city-packs/data/<city>/{pack,places,itineraries,check}.json`, shaped by `docs/city-packs/SPEC.md` and checked by `node scripts/citypack/check.mjs <city>`. Every fact carries its source link and the day it was checked; **what can't be confirmed is `null`, never guessed**. |
| D124 | **Packs load only when needed.** A small index of every city is always there; a pack is fetched the first time a trip, a stop or a search is in that city (`loadCityPack`, answers kept, a failed load is "no pack"). The planner waits for its trip's packs before it derives the view. No static import of a city's data outside its own file. |
| D125 | **Fares are tables, not functions**: transit (flat, bands or steps), taxi (meter per time band), public bike, each with operator, a one-line note, source and date; one calculator for every city. A mode with no confirmed table shows no fare. |
| D126 | **Places and itineraries come from the pack**: 60+ places per city reach search, Ideas and free-time through the places provider (`pack:<city>/<slug>`); the 1, 3 and 5-day plans are built-in guides made in the browser (no database rows, no migration). An itinerary must pass the checker for opening hours and travel time on every weekday it allows. |
| D127 | **The city is the day's, not the trip's**: holidays, rush, events, last trains and the map app follow where that day is; the nearest pack wins where two overlap. A trip made before its city had a pack gets it from its centre. |
| D128 | **A travel guide per country** (`src/country-guides/data/<CC>.json`, loaded on demand): national holidays, the apps and sites people there use (what each is for, English, foreign card, foreign number), emergency numbers, plugs, entry for a Singapore passport, paying, SIM, tipping, water. Shown in Overview. It also names the map app directions open in. |
| D129 | **Landmarks per city**: 5–8 original models in `public/models/cities/<city>.glb` from `art/cities/<city>.py`, at most 200 KB and 20,000 triangles a file, fetched only when a stop in that city is one of them. Replaces D99's "under 2 MB in all" with "a trip downloads the shared set plus its own cities". Seoul's stay in `city.glb`. One Blender job at a time (`sh art/build-city.sh <city>`). |
| D130 | **Research rules**: built-in web search and fetch only (no pay-per-call search tools), official sites first, one page at a time, coordinates through `scripts/citypack/geocode.mjs` (Wikidata, then OpenStreetMap, a second apart, answers kept). A second agent re-checks every fare, holiday, opening time and coordinate and that each itinerary is possible; what it changed is in `check.json`. Nothing is read from `private/`. |
| D131 | **Public holidays belong to the country**, listed once in its guide for 30 Dec 2026 – 31 Dec 2027; a pack adds only its own (state or city). |
| D132 | **Demo accounts only in tests.** `next.config.ts` picks the accounts like the trip (D113): the four demo users with `A2B_SAMPLE_TRIP=1`, the owner's own from git-ignored `private/account.json` on their computer, none on Vercel. `realAccounts()` also cleans browsers that saved the demo: Maya, Ken, Priya and the Japan trip go, "You" becomes the owner with the same id, and an account that has a trip of its own stays. |
| D133 | **One card per guide on Explore**: length on a slider, season on a toggle, both limited to plans that exist (Tokyo 1, 3, 5 days, all year; Seoul 2 days, winter). Later: other lengths and season versions per city. A plan's season is "any" until it's written for one. |
| D134 | **A stop can be just a name**: the "+" beside the Add box saves what was typed with no coordinates, so it has no pin, travel times or weather until it gets a location. It is there because place search (Photon) can refuse a whole site, as it does `vercel.app`. |
| D135 | **The live site keeps trips online** (hosted Supabase, project ref `ntigyvljugqnnxvpiegm`, free plan): `NEXT_PUBLIC_DATA_SOURCE=supabase` and the public URL and key are set on Vercel for production only; previews and `npm run dev` stay in the browser. A trip kept in a browser moves in with "Open a trip file", which online always adds a new trip with new ids (`src/data/supabase/trip-file.ts`, `src/domain/trip-file-ids.ts`), removes it again if any part fails, turns other people into pending members and brings only your own comments. The sample guide comes with the app, not the database. Live sign-in settings are `remotes.production` in `supabase/config.jsonc`. GitHub (`main`, migrations applied on push) and Vercel (production variables, secret key included) are connected to the project since 31 Dec 2026, which turns the public journal page on; push, digests and email import stay off until their own secrets are set; Supabase's built-in email reaches only members of the Supabase team, so friends need an SMTP service first. |
| D116 | **Product links** *(owner's request)*: a pasted link is read once by our own server for the title and picture the page publishes for link previews, nothing else. Shops that refuse keep a plain link with your own photo. | Not scraping: one page, asked for by a person, only its preview tags. The server opens public https pages only, checked at the connection and at every redirect. |

---

## 3. Architecture

```
Browser (Next.js App Router, React, TS strict)
 ├─ UI: Tailwind + shadcn/ui (restyled to A2B tokens), lucide-react + A2B custom glyphs
 ├─ Server state: TanStack Query  ─┐   optimistic mutations, rollback on error
 ├─ UI state: Zustand              │   (selected day/plan, hovered/selected item, map viewport, filters, undo stack)
 ├─ Realtime: Supabase channel per trip (postgres_changes + broadcast + presence) → patches Query cache
 ├─ Offline: Dexie (trip snapshot + outbox) ← Serwist service worker (app shell, thumbnails, tiles where allowed)
 └─ Providers (client side): MapRenderer, PlacesAutocomplete (session tokens), DirectionsLink
                     │
Next.js route handlers (server, keys stay here) ── Providers (server side): Places details, Routing, FX, Weather, FlightStatus
                     │
Supabase: Postgres + RLS │ Auth │ Realtime │ Storage (signed URLs) │ Edge Functions (inbound-email, ai-assistant, notify)
```

- **Provider pattern.** `src/providers/<kind>/types.ts` is the contract; `mock.ts`, `open.ts`, `google.ts`, `kakao.ts` implement it; `registry.ts` picks by env (`NEXT_PUBLIC_PROVIDER_SET=mock|open|google`, per-kind `NEXT_PUBLIC_WEATHER_PROVIDER` / `NEXT_PUBLIC_FX_PROVIDER`; `vercel.json` builds with `open`) and by region where relevant. Contract tests run against every mock, and against real providers when keys exist.
- **Mutations** go through one `mutate(op)` layer: optimistic patch, inverse pushed to the undo stack, Dexie outbox, Supabase write, activity log (DB trigger), rollback on rejection.
- **Conflicts**: last-write-wins per field; ordering via fractional keys; notes via Yjs.
- **Route cache**: `route_cache` keyed by `(provider, mode, from_key, to_key)` with TTL (A2B already keys routes `from>to`); only changed adjacent pairs are recomputed.

### Provider interfaces

| Kind | Contract (abridged) | Mock | Real |
|---|---|---|---|
| `MapRenderer` | mount, setMarkers(diff), setRoutes, fitBounds, on(click/hover/poiClick), snapshot() | MapLibre + OpenFreeMap / snowfield | MapLibre + MapTiler; Google Maps JS + Advanced Markers |
| `PlacesProvider` | autocomplete(q, bias, sessionToken), details(id), photoUrl(ref, w), nearby(cat, bbox), resolveText(name, near) | Bundled gazetteer (~250 POIs from both seeds) with fuzzy search | Google Places (New); Photon/Geoapify |
| `RoutingProvider` | matrix(points, mode), route(a, b, mode) → {seconds, meters, polyline} | Usual times for the distance (D112) + seeded real routes | Google Routes; OpenRouteService; (later) Kakao / ODsay |
| `DirectionsLinkProvider` | url(a, b, mode) | Kakao in KR, Google elsewhere (both are plain URLs, no key) | same |
| `FareEstimator` (city pack) | subway(km), taxi(km, departMinutes) | Seoul tables from A2B | per city |
| `RouteOptimiser` | optimise(stops, fixedStart, fixedEnd, locked, mode) | Nearest-neighbour + 2-opt | Google Routes waypoint optimisation |
| `FxProvider` | rate(from, to, date) | Fixed table | Frankfurter (keyless) |
| `WeatherProvider` | daily(lat, lng, dates) | Climate normals + snow days from the city pack | Open-Meteo (keyless) |
| `FlightStatusProvider` | status(flightNo, date) | Scripted delay/gate change | AeroDataBox / FlightAware (off by default) |
| `AIProvider` | chat(messages, tools, schema) | Canned tool calls | Anthropic Claude |
| `EmailParser` | parse(text, attachments) → Reservation[] | Heuristic parser | Claude structured output |
| `EmailSender` | send(template, to, data) | Inbucket / console | Resend or Postmark (ask first) |

---

## 4. Data model (Postgres, `supabase/migrations`)

All tables: `id uuid pk`, `created_at`, `updated_at` (trigger), `updated_by` (trigger from `auth.uid()`). Trip-scoped tables carry `trip_id` for RLS and realtime filtering.

| Table | Key columns |
|---|---|
| `profiles` | user_id, name, avatar_path, home_currency, units, time_format, date_format, default_travel_mode, theme, inbound_token, notification_prefs, settings |
| `trips` | title, cover_path, start_date, end_date (null = TBD), num_days, timezone, description, visibility (`private`/`link`/`public_guide`), share_token, currency, home_currency, budget_amount, owner_id, ~~notes_html~~ (D61) |
| `trip_destinations` | trip_id, place_id, label, bbox, sort_key |
| `trip_members` | trip_id, user_id null, invite_email null, role (`owner`/`editor`/`viewer`), status, invite_token |
| `places` (cache) | provider, provider_place_id (unique together), name, name_local, lat, lng, address, types[], opening_hours jsonb (per weekday + tz), rating, rating_count, price_level, phone, website, photo_refs, maps_url, fetched_at, stale_after |
| ~~`lists`~~ | *(dropped by D60)* |
| `days` | trip_id, date null, day_index, title, colour null (null = palette by index), ~~notes_html, notes_ydoc~~ (D61), timezone null, collapsed, hidden_on_map, sort_key |
| `day_plans` | trip_id, day_id, label (`A`, `B`…), title (e.g. "Skip class: Seoraksan"), is_primary, hidden_on_map, sort_key. Every day gets a primary Plan A on creation. |
| `items` | trip_id, day_plan_id (not null; lists dropped by D60), type (`place`/`note`/`checklist`/`reservation_ref`), kind (`cafe`/`food`/`event`/`outdoor`/`lodging`/`transit`/`other`…), place_id, custom_name, custom_lat/lng, approx, sort_key, start_time, end_time, duration_minutes, notes_html, notes_ydoc, cost, cost_currency, urls[], **booking_status** (`none`/`todo`/`booked`), travel_mode_to_next, label, locked, visited, reservation_id |
| `reservations` | trip_id, type (brief's enum), title, confirmation_no, provider_name, start_at + start_tz, end_at + end_tz, origin_place_id, dest_place_id, flight_no, seat, guests, cost, currency, status (`confirmed`/`needs_review`), source_email_id, details jsonb |
| `expenses` / `expense_shares` | trip_id, description, amount, currency, fx_rate, fx_date, amount_trip_ccy, category, date, paid_by, split_type (`equal`/`exact`/`percent`/`shares`), item_id, reservation_id / expense_id, member_id, value, amount_trip_ccy |
| `settlements` | trip_id, from_member, to_member, amount, currency, settled_at |
| `checklists` / `checklist_items` | trip_id, day_id null, title (e.g. "To buy/book"), kind / text, amount + currency (optional, e.g. "₩20,000"), assignee, done, sort_key |
| `attachments` | trip_id, item_id / reservation_id null, storage_path, mime, size, uploaded_by, offline |
| `comments` | trip_id, item_id / day_id, body, author_id |
| `activity_log` | trip_id, actor_id, verb, entity, entity_id, before, after (triggers) |
| `guides` / `guide_sections` / `guide_places` | published copy, author_id, destination, cover, slug, is_published |
| `journal_entries` / `journal_photos` | trip_id, day_id / item_id, body_html, happened_at, visited / storage_path, w, h |
| `inbound_emails` | user_id, received_at, from, subject, raw_text, raw_storage_path, parse_status, parsed, trip_id |
| `notifications` | user_id, type, payload, read_at, emailed_at |
| `route_cache` | provider, mode, from_key, to_key, seconds, meters, polyline, fare_estimate, expires_at |
| `rate_limits` | user_id, bucket, tokens, refilled_at |

**RLS**: helper `is_member(trip_id, min_role)` (security definer, stable) on every trip-scoped policy; viewers select, editors write, owners manage members and settings. `places` and `route_cache` readable by authenticated users, writable by the service role. Public share pages read through `get_shared_trip(share_token)`, which returns a redacted view. Storage policies mirror `is_member`; downloads use 60-minute signed URLs.

**Colour and numbering** (one function each, used by list, pins, routes, legend, calendar, PDF, KML, share): `dayColour(day) = day.colour ?? PALETTE[day.day_index % 12]`; stop labels are `1, 2, 3` on Plan A and `B1, B2…` on other plans.

---

## 5. Folder structure

```
a2b/
  PLAN.md  CLAUDE.md  PROGRESS.md  README.md  .env.example  .nvmrc
  src/
    app/                       routes only: (app)/trips, trips/[tripId]/(plan|log|budget|…), share/[token],
                               guides/[slug], explore, settings, api/* (provider proxies)
    features/                  components + hooks + logic per feature
      trip-shell/              layout, resizer, tabs, hero sky scene, mobile sheet
      itinerary/               DayCard, DayPlans (A/B), ItemRow, TravelConnector, SkyRibbon, AddPlaceBox, dnd
      map/  places/  trip-log/  budget/  collaboration/  calendar/  optimiser/  checklists/
      attachments/  journal/  guides/  ai/  import-export/  conditions/  notifications/
    providers/<kind>/          types.ts, mock.ts, open.ts, google.ts, kakao.ts + registry.ts
    lib/                       pure, unit-tested: fractional, tz, sun (incl. altitude → sky colour), hours,
                               warnings, settle, fx, split, optimise, colour, kml, ics, geo
    data/                      repositories, query keys, mutation layer, realtime
    offline/                   dexie schema, outbox, sync
    design/                    tokens.css, SkyScene, SnowCap, Thermo, Logo (sun slider), glyphs
    city-packs/seoul.ts        holidays, rush windows + sources, climate normals, snow days, fares, overlay
    i18n/  messages/en.json
  supabase/
    migrations/  seed/ (seoul.sql, japan.sql, gazetteer.json)  functions/  tests/ (pgTAP)
  e2e/
```

---

## 6. Milestones and acceptance checks

Every milestone ends with: lint, typecheck, Vitest, the relevant Playwright specs, the app started and clicked through, `PROGRESS.md` + `CLAUDE.md` updated, and a report of what works and what's stubbed.

**M0 Scaffold.** Next.js + TS strict + Tailwind + shadcn restyled to A2B tokens (light/dark, Pretendard, sky ramp), layout shell (resizable split, phone sheet), logo with sun-slider theme, all provider interfaces + mocks, local Supabase, both seeds loaded, GitHub Actions CI, git initialised.
- `pnpm dev` with an empty `.env.local` shows the shell with the Seoul seed on a snowfield/OpenFreeMap map.
- Contract tests pass for every mock provider.
- Visual check against the prototype in both themes: hero sky scene, snow caps, Pretendard titles, rose accent.

**M1 Auth + trips.** Auth, profile settings (incl. home currency), trip CRUD, new-trip flow (multi-destination → dates or "I don't know yet" + N days → invite), days generated with auto colours and a Plan A each, Overview, trip countdown in the hero.
- "4 days in Busan" generates 4 days coloured palette[0..3]; undated trips show "Day 1…N".
- Shortening dates prompts "delete extra days" vs "move their stops to the new last day" (D60).
- A second user can't see the first user's trip.

**M2 Places + map.** Autocomplete (250 ms debounce, session tokens, destination bias), paste a Google or Kakao Maps link, drop a pin / "lat, lng", details drawer, add to a day, pins by type (lists removed by D60).
- Searching "Cafe Onion" in mock mode finds the Seongsu café; adding it to a day shows a numbered pin in that day's colour.
- Typing fast fires ≤1 request per 250 ms pause (fake-timer test).

**M3 Itinerary core (incl. §4 exactly).** dnd-kit reorder/move between days and plans (D60), multi-select, keyboard alternative + "Move to day ▸", optimistic updates; times + default durations by kind; notes; travel connectors (mode, time, distance, fare estimate, Kakao/Google directions link), day totals; **Plan A/B** (add, rename, hide, promote B to A); day colour popover (12 swatches + hex + reset); numbered coloured pins, coloured routes, legend with toggles, hover/selected/dimmed, **DayGraph** per day (Weather / Temperature / Traffic, D66).
- Drag Tosokchon from Fri 1 Jan onto Sat 2 Jan → it gets a number, a pin and a connector there (D60).
- Switching a day card's graph to Traffic switches every card; Thu 31 Dec shows both rush windows and the bell-ringing band; Fri 1 Jan shows "No commuter rush" and the sunrise-crowd band (D66, D67).
- The rendered app contains no "≈" or "approx" (D62, D63).
- §4.9 (single-browser part): set Day 2 to `#E11D48` → within 1 s pins, route, header dot, legend, calendar block update; glyph colour flips by luminance (unit test).
- Tue 5 Jan shows Plan A (class + Seongsu) and Plan B (Seoraksan) with pins `1…` and `B1…`; hiding Plan B removes its pins and route.
- A Seoul leg shows a Kakao Map link; a subway fare for 12 km is ₩1,650 (unit test of the fare table).

**M4 Trip Log, reservations, attachments.** Forms per type with per-endpoint time zones, auto-inserted items, lodging across nights with Check-in/Check-out, cross-zone display ("Departs 23:40 SIN → arrives 07:15 NRT +1"), booking status on items (Trip Log lists every `todo`), attachments with signed URLs.
- RIVER27 shows on every night 26 Dec – 10 Jan, check-out on 11 Jan.
- Trip Log lists Konjiam once (Day 8 and Day 9) and Everland, each "Not booked yet"; RIVER27, stations and class are under "Left out of the log" (D64).
- tz unit tests across DST and the date line (Japan seed flight).

**M5 Collaboration.** Invites, roles, ownership transfer, pgTAP RLS suite, Realtime, presence + editing ring, activity feed, comments with @mentions, Yjs notes, public share link.
- RLS: non-member gets 0 rows on every table; viewer can't write; editor can't change roles.
- Two browsers (Japan seed): edit in A appears in B < 1 s; §4.9 collaborator half passes; two people typing in one note both survive.

**M6 Budget.** Budget bar, bars by category (D53, was a donut), by-day bars, expenses from anywhere, multi-currency with stored rate + home-currency view (KRW trip shown in SGD), equal/exact/percent/shares, balances, minimum-transfer settle-up, mark settled, CSV.
- Split rounding sums exactly; Japan seed settle-up matches a hand-checked result; stored rate doesn't change history.
- Seoul seed: ski costs total ₩190,000.

**M7 Optimise + warnings + calendar + undo + checklists.** Checklists tab (packing / to buy, assignees, optional amounts); Optimise per plan (fixed start/end default = that night's lodging, respect locked, preview with time saved, undoable); warnings (closed, outside hours, overlap, travel threshold, after dark, rush hour, trail-entry cut-off via opening hours, after-last-transit hook); calendar with drag-move and edge-resize; undo/redo (50 ops) + Undo toast.
- 2-opt never worse than nearest-neighbour; locked items keep their index; class never moves.
- Ulsanbawi scheduled after 12:00 shows an "outside hours" warning.

**M8 Offline PWA + conditions.** Conditions tab (a large DayGraph with a day picker and a one-line finding, whole-trip overview, sources and cross-checks; weather, daylight, sunrise/sunset per day via the weather provider; crowd events, D66, D67); Installable, recent trips in Dexie, offline attachments, outbox replay, offline banner, list-with-addresses fallback.
- Offline reorder syncs to a second browser after reconnect.
- Hovering 13:00 in Temperature mode reads a temperature; with reduced motion the graph canvas doesn't change between frames.

**M9 Email import + AI.** Inbound address, webhook → parser → "Needs review" reservation matched by dates/destination; paste-email mock path; Gmail behind a flag. AI panel with tool use, diff-and-approve, places resolved via `PlacesProvider`, dev token meter, rate limit.
- Pasting a sample ZZ-560 confirmation creates a needs-review flight on 11 Jan.
- "Fill Sat 9 Jan around existing stops" (mock AI) produces a diff; rejecting leaves the trip unchanged; AI can propose a Plan B for a day.

**M10 Export/import/notifications.** KML (folder per day, plan B as subfolder), per-day Google/Kakao route links (Google split at 9 waypoints), PDF, ICS, print stylesheet; import from names, CSV, KML; notifications with per-type prefs and a "Trip starts tomorrow" digest.
- KML opens in Google My Maps with 17 coloured folders; ICS imports with correct KST times.

**M11 Explore, guides, journal, recommendations.** Publish as guide (private data stripped), guide pages, recommendations hiding places already in the trip, journal (visited, client-resized photos, entries, actual-route map, public link).
- A published guide contains no costs, reservations, attachments or emails.

**M12 Polish.** Accessibility audit (axe, keyboard-only, screen-reader labels incl. the sun-slider theme control), performance (14 days / 150 items / 300 pins at 60 fps drag; virtualised lists; lazy photos), empty states, skeletons, README deploy guide.

### After M12: ideas workshop (10 Dec 2026)

The plan's 13 milestones are done. Ideas were weighed on three questions: does it help before or *during* the trip, does it build on data A2B already has, and can it run with no new account (security rules: no paid services without asking).

Picked, in order:

**M13 Today.** A trip-day companion tab: the day that matches today's date in the trip's zone (a day picker previews any day before the trip), what's on now and next, a "Leave by" time from the next leg, tonight's stay, "Been here" (feeds the journal) and "Running late" that pushes the rest of the day back. Pushing later stops also comes to the itinerary's row menu, closing M3's "times don't cascade" gap.
- On 28 Dec 2026 at 10:00 KST the Seoul trip's Today tab shows Day 3; "Running late +30 min" moves every later unvisited, unlocked, non-booking stop by 30 minutes, and Undo puts them back.

**M14 Ready check.** An Overview card listing what is still open before you leave, each with a link to fix it: nights with no stay, bookings still to do or needing review, days with no stops, closed or outside-hours warnings, flights with no attachment, unticked checklists. Plus packing suggestions from the forecast or normals and the bookings ("nights down to −9 °C: thermal layers"), added to a checklist in one go.

**M15 Fill the gap.** Free windows in a day (between timed stops, or until sunset), with ideas that fit the window: the stop's usual length by kind, opening hours on that weekday, and distance from the stops either side. One click puts it in the gap with its time. Import stops adding places already on that day.

**M16 Photos on stops.** Read photo time and GPS from EXIF in the browser (a small pure parser, no dependency), match photos to visited stops by time and place, captions, and per-stop photos in the journal and the public journal.

Parked: the real AI model, a mail service, Gmail and a scheduler (accounts: waiting for your OK); web push (free VAPID keys, but a new server dependency: ask first); a WebGL symbol layer for pins; long-press drag on touch; PDF day maps; rich-text notes; undo for days, plans and bookings.

### After M16: the parked ideas that need no account (11 Dec 2026)

Approved to carry on with the parked items that need neither an account nor a new dependency, in this order:

**M17 Undo for plans, days and bookings.** The undo history records plans (add, delete with its stops, make main, rename), a day's colour and title, and bookings (add, edit, delete with its itinerary entries), next to the stop edits it already had. Deletes and "make main" offer Undo in a toast.
- Delete Day 11's Plan B (six stops); "Undo" in the toast brings the plan and its stops back; Redo removes them again.

**M18 Long-press drag on touch.** On a phone a stop is dragged by pressing and holding it (no handle to aim for); a short swipe still scrolls.

**M19 Day maps in the PDF.** Each day page of the PDF export draws its stops and route as a vector sketch (no map tiles, so nothing to fetch or license), numbered like the itinerary.

**M21 Web push, ready for Vercel** *(asked for on 11 Dec: "web push to vercel"; `web-push` is the one new dependency, free VAPID keys, no account)*. A third notification channel next to "In A2B" and "Email": people turn push on per browser in Settings, choose kinds under Push, and get them on the lock screen even with A2B closed. The server sends right after a change that notifies someone, and the daily Vercel Cron run (`vercel.json`) sends the "Trip starts tomorrow" reminders and anything left over.
- Ken mentions Maya on the Japan trip; Maya's phone shows "Ken mentioned you on Japan" within seconds; tapping it opens the trip.

**M20 WebGL map pins.** Stop pins become a MapLibre layer instead of one DOM element each, so the 300-stop trip pans and zooms smoothly; pins keep their numbers, day colours, focus and screen-reader names.

### The suitcase redesign and the 3D plans (asked for 26 Dec 2026, started 27 Dec)

The owner chose, from three clickable mockups: the suitcase for the whole app, with mini cities inside the Itinerary. Nothing from before may be lost (D98-D101).

**M22 The suitcase.** Baggage-belt home (one case per trip, a new trip is a new case), the open case as the trip's menu, and the new look: flat bold colours, chunky ink outlines, Gabarito, toy-like 3D objects.
- Open Seoul from the belt: the case opens; the map leads to the Itinerary, the phone to Today, and so on for all ten sections; the tab row does the same from the keyboard.

**M23 The mini city.** The map pane opens on a 3D toy city made from the trip's stops, with routes and numbered pins in the day colours; the street map is one tap away.
- Pick Day 3 in the city: only that day's route and pins stay lit, and tapping a pin scrolls the plan to the stop.

**M24 3D packing.** The packing list becomes a 3D suitcase that opens into its compartments. You enter what you packed and where, the way you actually packed it, and the suitcase shows each item in its place.
- Add "3 T-shirts", put them in the yellow cube: three folded T-shirts show there; reload and they're still there.

**M25 3D shopping cart.** A shopping list shown as a 3D shopping cart, for things to buy at the destination. Tapping an item shows where to buy it, the price to expect, deals and similar details.
- Add "Sheet masks" to Seoul's cart: tapping it names shops that sell them, a price to expect, and the tax refund rule.
- Shop details come from a built-in guide behind `src/providers/shopping`; live prices would need an account, so ask first. No scraping.

**M26 The other screens** (sign-in, settings, Explore, guides, journal page, invites) in the same look.

**M27 Formatted notes.** Bold, lists and clickable links in stop notes, still typed together live (D103).
- Select a word in a stop's notes, press Bold, then Done: it reads bold in the drawer, the day card and the Trip Log, and still does after a reload.

---

## 7. Risks and open questions

**MAJOR, open: place search does not work on the live site.** Photon refuses requests from `vercel.app` addresses, so on Vercel only our own cities' places, pasted map links, dropped pins and typed names (D134) can be added. Ways out, all the owner's call: a domain of their own, asking Photon through our server, or another provider (Kakao, Google; needs an account).

1. **Korea routing** (D2, D110): walking, cycling and driving follow OpenStreetMap; transit uses the seeded routes, else estimates. Kakao/ODsay need accounts.
2. **Google ToS caching**: with the Google set, only `place_id` is stored permanently; other fields refresh after 30 days; Google tiles are never cached offline.
3. **Paid/account services** I won't add without asking: Google Maps Platform, MapTiler, Geoapify, OpenRouteService key, Kakao, ODsay, Anthropic API, Postmark/Resend, AeroDataBox/FlightAware, Vercel/Supabase cloud.
4. **Scope**: 13 milestones; I'll stop after each for your review.

---

## 8. On approval

1. Create `CLAUDE.md` (conventions, commands, decisions) and `PROGRESS.md`.
2. Start **M0** and stop at its acceptance checks with a report.

---

## 9. City packs (D123–D131): where it stands

Branch `city-packs` (never pushed or deployed by the agent). To resume: read `docs/city-packs/SPEC.md`, run `node scripts/citypack/check.mjs --table`, and carry on from the first city below without a tick. A city is finished when its three data files and `check.json` exist, `check.mjs <city>` prints OK, its landmarks file is built, `npm run check` and `e2e/citypack*.spec.ts` pass, and it has its own commit.

Order (batches of five after Tokyo):
0. Seoul ✔ (moved to the new shape) · Tokyo (template)
1. Osaka, Kyoto, Bangkok, Hong Kong, Taipei
2. Kuala Lumpur, Bali, Ho Chi Minh City, Busan, Sapporo
3. Fukuoka, Okinawa (Naha), Jeju, Chiang Mai, Phuket
4. Hanoi, Da Nang, Penang, Johor Bahru, Malacca
5. Macau, Shanghai, Beijing, Shenzhen, Guangzhou
6. Kaohsiung, Chengdu, Chongqing, Hangzhou, Kota Kinabalu
7. Jakarta, Yogyakarta, Manila, Cebu, Siem Reap
8. Sydney, Melbourne, Perth, Gold Coast, London
9. Paris, Rome, Barcelona, Amsterdam, Dubai
10. New York, Los Angeles, San Francisco

Country guides, same order: JP, HK, TH, KR, TW, MY, ID, VN, CN, PH, MO, KH, AU, GB, FR, IT, ES, NL, AE, US.

Finished cities and guides are listed in `PROGRESS.md` under "City packs".
