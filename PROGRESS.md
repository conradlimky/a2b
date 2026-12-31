# Progress

## City packs (D123–D131): status, 31 Dec 2026 — PAUSED, waiting for the owner

On `main` and live since 31 Dec 2026. **On hold until the owner says "resume ultracode"** (weekly usage hit 99% on 30 Dec during batch 1; one city costs roughly 2 million agent tokens). Before any batch: `claude -p "/usage" --strict-mcp-config --no-session-persistence | grep '^Current'`, and nothing new at 95% or more.

- **Finished and committed**: the app works for any city (lazy packs, fares as tables, pack places and built-in 1/3/5-day plans, per-day city, per-city landmarks, travel-guide card; `npm run check` green, 622 tests); **Tokyo** complete (76 places, plans, 8 landmarks, checked); **all 20 country guides** (CN HK ID JP KR MY TH TW VN PH MO KH AU GB FR IT ES NL AE US), each re-checked.
- **Half-done, committed as work in progress** (batch 1 was stopped at about 40 minutes):
  - Landmark models built and inside budget for Osaka, Kyoto, Bangkok, Hong Kong, Taipei (`art/cities/*.py`, `public/models/cities/*.glb`, each city's `landmarks.json`). Nobody has looked at their previews yet (`sh art/build-city.sh <city> --preview`).
  - `pack.json` (facts, **not yet checked by the second agent**) for Osaka, Kyoto, Hong Kong, Taipei. Bangkok has none. No city in the batch has places or itineraries.
  - Seoul: re-researched facts with sources in `src/city-packs/data/seoul/pack.researched.json`, unchecked; it changes numbers that ten unit tests pin (fares, rush, events), so the live `pack.json` is still the old one. Merging it means checking each difference and updating those tests on purpose.
  - A city reaches the app only when it has `check.json` (`scripts/citypack/index.mjs`), so none of the above shows up yet.
- **How to resume**: the research pipeline is the workflow script kept at `docs/city-packs/research-workflow.js` (args: `{ cities: [{ id, name, country, cc, lat, lng, km, note, art }], countries: [] }`; per city: facts + places a/b + landmarks → merge and itineraries → three checkers → apply corrections and write `check.json`). For the six batch-1 cities, skip what exists: pass `art: false` where the `.glb` is there, and have the facts agent start from the existing `pack.json`. Then per city: `npm run citypacks:index`, `node scripts/citypack/check.mjs <city>`, build and run `e2e/citypack.spec.ts`, `node scripts/citypack/shots.mjs <city>`, look at the screenshots at 1440 and 390 px, commit that city.
- **Added to the plan (D136)**: shopping guides for every country and shop branches for every city. Do the preparation in `PLAN.md` §9 ("Shopping") before resuming batch 1. It adds about two agents a country and one a city.
- **Then** batches 2–10 in the order of `PLAN.md` §9 (43 cities), and the closing table: `node scripts/citypack/check.mjs --table`.
- **Future work (D133)**: guide plans of other lengths and for each season; the slider and toggle on Explore open up as plans land (`season` on a plan, `src/features/guides/groups.ts`).
- **Open**: Tokyo Metro's fare table is blank (its site refuses automated requests): confirm the five IC fare bands on tokyometro.jp/ticket/types/regular in a browser. E2e was run by the integration agent on 30 Dec (all green), not re-run since.

## Status
- **City packs (D123–D131)**: code and Tokyo done, other cities paused, 31 Dec 2026. See "City packs" below; order and what's left in `PLAN.md` §9.
- **31 Dec 2026**: demo accounts only in tests (D132); one guide card with a day slider and season toggle (D133); "+" adds a place by name alone (D134); price and shop fields on bought things. **Major, open: place search is refused on `vercel.app`** (`PLAN.md` §7).
- **31 Dec 2026**: the live site keeps trips online in hosted Supabase (D135), so phone and laptop show the same trips; a trip file opens into an online account. GitHub and Vercel are connected to the Supabase project (`a2b`); the owner's trip is in. Open: friends can't get sign-up emails until an SMTP service is added.
- **M0 Scaffold**: done 9 Dec 2026, committed (`ec3235d`).
- **M1 Auth + trips**: done 9 Dec 2026, committed (`9ba941f`).
- **M2 Places + map**: done 9 Dec 2026, committed (`670718d`).
- **M3 Itinerary core**: done 10 Dec 2026, committed (`59466d6`).
- **M4 Trip Log, reservations, attachments**: done 10 Dec 2026, committed (`817e368`).
- **M5 Collaboration**: done 10 Dec 2026, committed (`9b0a113`).
- **M6 Budget**: done 10 Dec 2026, committed (`5f4d2b0`).
- **M7 Optimise, warnings, calendar, undo, checklists**: done 10 Dec 2026, committed (`172702b`).
- **M8 Offline PWA + conditions**: done 10 Dec 2026, committed (`86e7307`).
- **Alignment with the 7 Dec prototype (D60–D68)**: done 10 Dec 2026, committed (`b7db8e2`).
- **M9 Email import + AI (D69–D73)**: done 10 Dec 2026, committed (`9aaddab`).
- **M10 Export/import/notifications (D74–D78)**: done 10 Dec 2026, committed (`a7ae4bd`).
- **M11 Guides, ideas, journal (D79–D82)**: done 10 Dec 2026, committed (`40215b1`).
- **M12 Polish (D83, D84)**: done 10 Dec 2026, committed (`50e5a21`).
- **Ideas workshop** (PLAN §6, "After M12"): picked M13 Today, M14 Ready check, M15 Fill the gap, M16 Photos on stops.
- **M13 Today (D85, D86)**: done 10 Dec 2026, committed (`f134653`).
- **M14 Ready check and packing ideas (D87, D88)**: done 10 Dec 2026, committed (`aea428f`).
- **M15 Fill the gap (D89, D90)**: done 10 Dec 2026, committed (`4749c7d`).
- **M16 Photos on stops (D91)**: done 11 Dec 2026, committed (`7927b99`).
- **M17 Undo for plans, days and bookings (D92)**: done 11 Dec 2026, committed (`f3d2357`).
- **M18 Long-press drag on touch (D93)**: done 11 Dec 2026, committed (`03a9af0`).
- **M19 Day maps in the PDF (D94)**: done 11 Dec 2026, committed (`4e7d4be`).
- **M20 WebGL map pins (D95)**: done 11 Dec 2026, committed (`fc9e5ec`).
- **M21 Web push, ready for Vercel (D96)**: done 11 Dec 2026, committed (`d2217a5`).
- **M22 The suitcase (D98, D99)**: done 27 Dec 2026, committed (`3b7ddab`).
- **M23 The mini city (D100)**: done 27 Dec 2026, committed (`fd08450`).
- **M24 3D packing (D101)**: done 27 Dec 2026, committed (`c26da9b`).
- **M25 3D shopping cart (D102)** and **M26 The other screens**: done 27 Dec 2026, committed together.
- **M27 Formatted notes (D103)**: done 27 Dec 2026, committed (`f709f82`).
- **Review of M22–M27**: done 27 Dec 2026.
- **The owner's trip stays on their computer (D113)**: done 27 Dec 2026. Public builds carry no Seoul trip and drop an unedited saved copy; tests use a made-up one; the owner's dev build reads `private/seoul-trip.json`, and saved browsers get its newer plan or list items.
- **Checklists section removed (D114)**: done 28 Dec 2026. Packing and Shopping keep their lists; the 3D cart's card has a bin; deleted things no longer come back when the owner's file gains something.
- **Playtest, 28 Dec 2026**: the map follows the stop or day you open; a reload stays on your section; Undo for things deleted from Packing and Shopping; the address list covers the whole map; suitcase labels stay on screen; Budget's day names scroll with their bars. Second round: on a phone the calendar scrolls under a swipe and a stop moves after press and hold; opening a stop no longer raises the keyboard; short calendar blocks show whole lines; a deleted expense can be undone. Third round: Trip Log headings clear their buttons on narrow phones; an import that finds nothing has no Accept; viewers' empty lists say so; a cancelled date change is forgotten; a section appears before its 3D scene starts. Fourth round: the street map opens on the day in focus and no longer jumps back after an edit.
- **M28 On the road (D118–D120)**: done 29 Dec 2026. Every section fits the bar; the budget and Today say what's left a day; Conditions starts at today and names the days rain or snow is likely; Find (⌘/Ctrl+K) goes to anything in the trip; Repack takes everything out and a tick puts each thing back in its own compartment; helper sentences are gone. Undoing an edit to things on a list keeps what was changed since.
- **M29 Finished days fold away, the Journal opens on writing (D121)**: done 29 Dec 2026.
- **M30 Shops on your way, in Today (D122)**: done 29 Dec 2026. Shopping rows on a phone: one line of buttons, price and day under the name.

## City packs: what works
- Packs are data (`src/city-packs/data/<city>/`), fetched the first time a trip, stop or search is in that city; home and a Seoul trip download no other city (`e2e/citypack.spec.ts`).
- One fare calculator for every city, from the pack's tables; a mode with no confirmed table shows no fare. The route panel cites the table.
- The city is the day's: holidays, rush, events, last trains, blossom, fares' money and the map app follow where the day is.
- A pack's places are in search, Ideas and free time; its 1, 3 and 5-day plans are in Explore and become a trip with "Use this guide", naming the weekdays a plan can't start on.
- Overview's travel guide for the trip's countries: emergency numbers, essentials, the apps people there use.
- A city's own landmarks in the mini city, fetched only for trips with a stop there.
- Cities: Seoul (pack, shops and 64 looked-up routes; no pack places or plans yet, its guide is still the seeded one) and Tokyo (pack, 76 places, three plans, 8 landmarks, checked). Country guides: all 20 of `PLAN.md` §9 are in `src/country-guides/data/` (not all re-checked yet: those with a file in `src/country-guides/checks/` are).
- Checked 30 Dec 2026: `npm run check` (617 unit tests); e2e `citypack` 3, conditions/graph/itinerary/m10/m11/smoke/today 39, shopping/places/gaps/a11y/layout/midtrip/offline 58, `3d` 11, `perf` 1, all passing. `node scripts/citypack/shots.mjs <city>` saves screenshots to `tmp/citypacks/shots/`.

## City packs: stubbed or not yet built
- 48 of the 50 cities, and Seoul's `places.json` and `itineraries.json`.
- Tokyo's transit fare was blanked by the checker (the operator's fare page couldn't be opened, see its `check.json`): its transit legs show no fare; taxi and bike do.
- `e2e/citypack.spec.ts` reads the data files as they are when it runs: build again after a data file changes, or the two disagree.

## Review of M22–M27: what changed
- Going Back to Home shows the cases again; a day chip jumps to its day instead of opening the suitcase; the open thing in the cart is always drawn, however long the list.
- Quick adds and compartment names start from the newest copy (`useGoodsList`); an untouched price field follows a tripmate's price; packing ideas on the Checklists tab go to the packing list, never to shopping.
- Notes: bold over several lines, bullets on an empty first line, links ending in a bracket. The shopping guide reads words from their start ("slippers" isn't "lip"). A shop's name may have 200 characters, like a stop's.
- The dev server listens on this computer only, because it takes fix notes: press backtick in the dev build to mark up the page; notes land in `notes/new/` (`src/dev/`, not in the release build).

## M27: what works
- Stop notes take **bold** (button or Cmd/Ctrl+B), lists and web links. Written notes open as they read; "Edit notes" and "Done" switch. Two people can still type at once.
- The day card and the Trip Log show the formatting; the map file, calendar and PDF get the plain words.

## M26: what works
- Sign-in, Settings, Explore, the public journal, invites, the offline page and every "not found" page share the new look: a coloured ground (`PAGE` in `src/design/places.ts`), `PageHead` / `PageCard` (`src/design/PageHead.tsx`) and a few 3D things that lean after the pointer and hop when touched (`src/three/toysScene.ts`; nothing without a graphics chip).
- Cards, switches, fields, menus and dialogs across the planner have the ink outline. The old sky band, snow caps and sky scene are gone.
- Fixed on the way: two quick edits to one packing or shopping item could undo the first (each started from the copy on screen); they now start from the newest copy (`useGoodsList`).

## M25: what works
- **The Shopping section is a 3D cart** (`src/features/shopping/`): things still to buy lie in it, bought ones stand beside it, and a tapped one floats up with its card: shops that sell it (map search links, "Buy it here"), shopping stops already on the plan, a price to expect, your own price, deals, and the tourist tax refund. First thing added starts a "Shopping" list; Seoul uses its "To buy/book".
- **Data**: `src/providers/shopping/guide.ts`, built in, no key: South Korea and Japan. Tax rules from VisitKorea and the Japan Tourism Agency (the refund-at-departure system from 1 Nov 2026); entries with `src` have sourced prices, the others are our own ranges. Elsewhere the card offers a map search only. **Needs you:** live prices and deals would need a paid service or an account.

## M24: what works
- **The Packing section is the open suitcase** (`src/features/packing/`): cubes A–D, lid pocket, shoes, wash bag, loose, and a backpack for hand luggage. Tap a compartment: it opens, shows what's in it, and takes new things ("3 T-shirts"). Drag a thing from the floor into a compartment, or tap the thing and then the compartment; dragging it back out unpacks it. Compartments can be renamed.
- The list beside it has the count and place of everything, and the packing ideas. Same data as the Checklists tab: ticking there packs it "loose". 32 3D things are picked from an item's name, with colours read from it too ("black jeans").
- Data: `checklist_items.qty`, `.slot`, `.shop`, `checklists.slot_names`, kind `shopping` (migration `20261227000000`). Prices on lists are per piece: totals multiply by the count.

## M23: what works
- **The map pane opens as a 3D toy city** built from the trip's own stops (`src/features/city/`): each place stands where it really is relative to the others (day trips drawn closer, neighbours nudged apart), as a model chosen from its name, then its kind. A place visited on several days is one building. Snow and snowy trees when the coldest typical night is below 0 °C, blossom in March and April.
- Routes and numbered pins in the day colours; one pin a place in the overview, all of a day's pins when a day is focused. Focusing a day flies there, grows its buildings, shrinks the rest and walks its route.
- Hover, selection, hidden days and plans, bookings and the address list are shared with the plan, exactly as on the street map. **City / Street map** switch; dropping a pin always uses the street map; without a graphics chip there is only the street map.
- 300 stops: ready in about 1.3 s, pans at 60 frames a second (Mac with its own graphics).
- Checks: 19 unit tests (ground plan, model choice), a 3D test on the Mac's graphics chip.

## M22: what works
- **Home is a baggage belt** (`src/features/belt/`, `src/features/trips/TripList.tsx`): a case per trip with its tag; scroll, drag or arrow keys move the belt; an empty case makes a new trip.
- **Opening a case shows its sections as objects** (`src/features/suitcase/`): click the object or its label. The tab row stays; "Open the suitcase" goes back; the browser's Back works.
- New look: Gabarito, a flat ground colour per section (`src/design/places.ts`), ink outlines, yellow hover.
- Without a graphics chip (or WebGL) every scene has a flat version with the same buttons.

## Fix, 17 Dec 2026: live weather and exchange rates
- `NEXT_PUBLIC_PROVIDER_SET=open` never reached the browser (the registry looked variables up by a computed name, which Next.js doesn't fill in), so weather and rates were always the samples. Now read by full name, with a lint rule against computed names. Per-kind overrides are `NEXT_PUBLIC_WEATHER_PROVIDER` / `NEXT_PUBLIC_FX_PROVIDER`.
- Day card headers show the live forecast (they always showed typical weather); a forecast day Open-Meteo leaves blank falls back to typical weather instead of 0°.
- Vercel builds use the live services by default (`vercel.json`); local builds and e2e stay on the samples.
- Still true: the European Central Bank rates have no TWD, VND or AED, so those rates are typed in by hand. Place search, routing, flights and the assistant are still samples.

## M21: what works
- **Push on this device**: Settings → Notifications has a Push column (on by default where email is) and a "Push on this device" switch: turn on, send a test, turn off. Notifications show even with A2B closed; tapping one opens its trip.
- **Sent from the app's server** with its own VAPID keys (`web-push`, no vendor account): right after a change that notifies someone, and from the daily scheduled run, which also makes "Trip starts tomorrow". Each notification is pushed once; expired devices are dropped.
- **Vercel**: `vercel.json` schedules `GET /api/digest` daily with Vercel's `CRON_SECRET`; README has the Vercel deploy steps and every variable.
- **Supabase**: `push_subscriptions` (own rows only, saved through `save_push_subscription`), `notifications.pushed_at` (server only), a 'push' rate-limit bucket.
- **Checks**: Vitest +4 (`src/server/push.test.ts` 3, fixture 1); pgTAP 138 (+11, `web_push.test.sql`); Playwright: settings and the closed endpoints in m10; `e2e-supabase/push.spec.ts` (opt-in) sends through `/api/push` on the local stack with the mock sender.
- Local VAPID keys are in `.env.local` (not committed); production needs its own pair.

## M21: stubbed or not yet built
- **Not deployed**: deploying needs your Vercel and Supabase accounts (README → Deploy).
- No automated test drives a real browser push service (headless browsers can't reach one); the mock sender stands in, and the service worker's handlers were written to the spec but only exercised by hand.
- The demo has no server, so push there only stores the choice.
- On the free Vercel plan the reminder run is once a day (21:00 UTC); hourly needs Pro or another scheduler.
- Push, like email, only covers kinds that are also on "In A2B".
- Found while running the opt-in Supabase suite: `e2e-supabase/collab.spec.ts` (from M5) still types into day notes, which the alignment milestone removed (D61), so it fails; the push spec next to it passes.

## M20: what works
- **Pins are drawn by the map**: stop pins are one MapLibre layer instead of an HTML element each; they look as before (day colour, white edge, number), move with the map while panning and zooming, and still show without map tiles (snowfield).
- Hovering a pin highlights its row and dims the other days; hovering a row rings its pin; clicking a pin selects the stop and scrolls the plan to it.
- **Keyboard and screen readers**: "Stops on the map" is a list of buttons, one per pin ("3. Seoul Forest"); tabbing to one shows it over the map and highlights the pin; Enter selects it.
- **Checks**: Playwright map specs now read pins through those buttons and check the layer drew them (`data-rendered-pins`: 3 in the places test, 300 on the large trip, some on the snowfield).

## M20: stubbed or not yet built
- Selected and hovered pins get a ring, not the old grow animation.
- Pins that overlap at low zoom still overlap (no clustering).

## M19: what works
- **Every day in the PDF has a map**: days with two or more located stops on Plan A get a drawing of the route in the day's colour with numbered pins, north up, true to scale, with a scale bar ("5 km"). Stops too close to tell apart share one pin ("4, 5, 6").
- Nothing is fetched to make it: no map tiles, so the export works offline and needs no map service.
- The journal's route sketch now uses the same projection (fills the box instead of a square fit).
- **Checks**: Vitest +5 (`src/lib/sketch.test.ts` 4, `mapStops` 1). Checked by eye: rendered Day 1, Day 3 and Day 11 pages.

## M19: stubbed or not yet built
- No basemap (streets, water, labels) under the route.
- Plan B and other plans are listed but not mapped.

## M18: what works
- **Press and hold to drag on a phone**: holding a stop for about a third of a second picks it up (a short vibration where supported); drag it within the day or to another day. A quick swipe over the itinerary scrolls as usual.
- Mouse dragging still starts from the grip; keyboard dragging and "Move to" are unchanged.
- **Checks**: Playwright +1 (`e2e/phone.spec.ts`: a swipe moves nothing, a hold-and-drag swaps the first two stops of Day 3, using real touch input over CDP).

## M18: stubbed or not yet built
- No auto-scroll tuning for long drags on small screens beyond dnd-kit's default; dragging to a far day is easier with "Move to".
- Calendar blocks keep their own drag (pointer events, no hold), as before.

## M17: what works
- **Plans**: adding a plan, deleting one (with its stops), making one the main plan and renaming it are in the undo history. Delete and "Make Plan B the main plan" offer Undo in a toast ("Deleted Plan B on Day 11").
- **Days**: changing a day's colour is undoable (collapsing a day or hiding it on the map isn't: that's how you're looking, not an edit).
- **Bookings**: adding, editing and deleting a booking are undoable; a deleted booking comes back with its itinerary entries. The delete dialog says "You can undo this", or, when the booking has files, that Undo brings the booking back but not the files.
- **Checks**: Vitest +4 (`undo-trip.test.ts`); Playwright +3 (`e2e/undo.spec.ts`: delete Plan B, undo, redo, undo, reload; make Plan B main and undo; delete a booking, undo, reload).

## M17: stubbed or not yet built
- Days added or removed by changing the trip's dates aren't undoable (Settings asks first when stops would move).
- Files attached to a deleted booking can't come back.
- Undo history is per tab and lost on reload, as before.

## M16: what works
- **Photos find their day and stop**: adding a JPEG reads when and where it was taken (EXIF) in the browser. A photo taken on another trip day goes there ("forest.jpg was taken on Day 3, so it's there."); it's put on the stop that was on at that time (or up to 30 minutes after), else the nearest stop within 300 m.
- **Nothing about where you were is uploaded**: the resized copy has no EXIF (checked in e2e), so GPS stays on the device.
- **Captions and stops**: each photo has a stop picker ("Not at a stop" or any of the day's stops) and a caption; viewers see both. The public journal shows the caption and "At Seoul Forest" under each photo.
- **Supabase**: editors may change only a photo's caption and stop (column grants; the stop must be on the trip; captions ≤ 500); `public_journal` names the stop and is callable only by the server.
- **Checks**: Vitest 259 (+9: `exif.test.ts` 4, `photo-match.test.ts` 4, fixture 1); pgTAP 127 (+9, `journal_photos.test.sql`); Playwright 101 (+1, `e2e/photos.spec.ts`).

## M16: stubbed or not yet built
- Only JPEG EXIF is read (not HEIC/PNG/WebP metadata), and the camera's clock is taken as the trip's local time (no zone in EXIF's DateTimeOriginal).
- No GPS track from photos: "Where you went" is still the visited stops.
- Photos can't be moved to another day after upload (delete and add again).

## M15: what works
- **Free time** under each day's stops (editors): "Free 10:45–13:00 (2 h 15 min)" for every gap of an hour or more between timed stops, and after the last stop until 21:00. **Ideas** lists up to four places that fit: when you'd arrive, how long it usually takes, minutes there and on to the next stop, and "Opening hours unknown" when we can't check. **Add at 11:05** puts it straight into the gap with that time and length; Undo takes it back.
- Ideas come from the same pool as Itinerary → Ideas (published guides for the city, places nearby) minus what's already in the trip, and respect opening hours and closed weekdays when known.
- **Import no longer adds duplicates**: a place already on that day (or twice in one import) is skipped with "Skipped Gyeongbokgung Palace: it's already on Day 15."
- **Checks**: Vitest 250 (+6: `gaps.test.ts` 5, import dedupe 1); Playwright 100 (+2, `e2e/gaps.spec.ts`; M10's import test updated for the skip). The 300-stop perf spec is now its own Playwright project that runs last and alone (under parallel load it measured 32 fps; alone 47–48).

## M15: stubbed or not yet built
- In demo mode the pool is small (the mock gazetteer and one guide), so many windows show one idea or "Nothing nearby fits". Mock places have no opening hours.
- Travel into and out of the gap is a straight-line estimate, not a routed leg; the existing legs are recomputed after adding.
- No free-time ideas in the Today tab yet, and gaps before the day's first stop aren't offered.

## M14: what works
- **Ready check** at the top of Overview: "3 things to sort before you go." for the Seoul demo (3 places still to book, 2 tickets not attached, 20 checklist items not ticked), each with its names and an "Open …" button that switches to the tab that fixes it (and scrolls the itinerary to the first day concerned). Also checks: no dates, nights with nowhere to stay (or "No stays booked for 16 nights" once), bookings needing a check, days with no stops, stops on a closed day or outside opening hours, pending invites. "All set" when nothing is open; hidden after the trip.
- **Packing ideas** at the top of Checklists (editors): thermal layers, hat and gloves, hand warmers, waterproof boots, umbrella, sunscreen, ice cleats for winter trails, passport, laundry kit, each with its reason ("Nights down to −9°", "Icy trails: Seoraksan and 2 more"). Ideas already covered by a checklist item don't show. Untick what you don't need and add the rest in one go.
- **Checks**: Vitest 244 (+8: `ready.test.ts` 4, `packing.test.ts` 4); Playwright 98 (+3, `e2e/ready.spec.ts`).

## M14: stubbed or not yet built
- Packing ideas don't know the destination's plugs, currency or customs (city packs could carry them; only Seoul has one).
- The ready check reads each day's main plan for opening hours; Plan B stops aren't checked.
- Nothing is sent: the ready check isn't part of the "Trip starts tomorrow" digest yet.

## M13: what works
- **Today tab** (after Itinerary): during the trip it shows the day that matches today's date in that day's zone ("Day 3 of 17 · 10:00 in Seoul"), and a trip opens on Today the first time it's opened in a browser tab. Before or after the trip, or with no dates, a day picker previews any day ("Your trip starts in 16 days"), with no "now".
- **Now and next**: what's on now and until when, the next stop with its time, **Leave by** (its start minus the leg into it: "Leave by 12:36 (in 2 h 36 min)") and a directions link (Kakao in Seoul, Google elsewhere). When the day is over: a link to the Journal.
- **Running late** (+15/+30/+60 min) pushes the current stop and the later ones back, up to the first locked or booked stop, which keeps its time; it says what moved ("Moved 1 stop by 30 min. Class, City University keeps its time."). One undoable change.
- **Shift times** in every stop's row menu (15 min earlier, 15/30/60 min later) does the same from any stop, closing M3's "times don't cascade" gap.
- **Been here** on each stop ticks it off for the Journal. Conditions line (temperatures, sunrise and sunset), Plan A/B switcher, tonight's stay ("night 3 of 16") and check-outs. The map fits the day on show.
- **Checks**: Vitest 236 (+9, `src/domain/today.test.ts`); Playwright 95 (+7: `e2e/today.spec.ts` 4; axe on Today in light and dark, and live).

## M13: stubbed or not yet built
- No reminder or notification when it's time to leave (that needs push; parked).
- "Leave by" uses the leg from the stop before; before the day's first stop it doesn't count the trip from the hotel.
- Running late moves times only: it doesn't drop or re-order stops to catch up (the optimiser and warnings are there for that).

## M12: what works
- **Accessibility**: axe finds no serious or critical WCAG 2.1 A/AA issues on the sign-in, Explore, guide, trip list, settings and every planner tab, in light and dark (tested in `e2e/a11y.spec.ts`). Fixed on the way: leg rows, "Attach file", "Add details" / "Mark booked" and the map toggle now include their visible words in their names; budget bars are labelled images; rush and crowd chips and plan tabs have enough contrast.
- **Keyboard**: "Skip to content" is the first stop on every page; planner tabs move with the arrow keys, Home and End; stops can be added and opened from the keyboard, and closing the details drawer returns focus to the stop.
- **Screen readers**: the sun-slider theme control is named and says which theme it gives ("Night, dark theme"); its words are translatable.
- **Performance** (14 days, 300 stops, 300 pins; `src/seed/large.ts`): deriving the trip takes about 0.3 ms, the map 0.1 ms, warnings 0.3 ms. The trip opens in about 1 s. During a drag only thin shells re-render, and the app's script is a few ms per second. Map pins no longer get a compositor layer each, which took the idle page from about 45 to 57–60 fps in the test browser.
- **Empty states and skeletons**: a first-run card on the trip list (New trip, Browse guides) and an "Explore guides" link; Checklists and Journal say what to do next; the guide section loads with a skeleton.
- **README**: what's in the app, running locally, checks, and a deploy guide (Supabase project, `db push`, auth redirect, environment, optional digest, inbound email, journals).
- **Checks**: Vitest 227 (+2 performance); Playwright 88 (+21: 18 axe scans, 2 keyboard, 1 performance); pgTAP 118; SQL checks OK.

## M12: stubbed or not yet built
- **Frame rate is measured in headless Chromium**, which paints without a GPU: a drag over the large trip measures about 48–50 fps there, and the test asserts more than 40. No real-device profiling was done.
- **Lists are not virtualised** (D84). Pins are HTML markers, not a WebGL symbol layer; past a few hundred pins a symbol layer would be the next step.
- **No screen-reader session** (VoiceOver/NVDA) was recorded: the checks are axe plus keyboard. Map pins can be reached and named, but the map itself has no text alternative beyond the address list.
- After a client-side navigation, Chrome starts Tab from the last focused spot rather than the skip link (normal browser behaviour); a fresh page load starts at the skip link.

## M11: what works
- **Publish as a guide** (Overview → Guide, owner): a summary line, Publish / Update / Unpublish, and a copyable link. The guide holds days, plans and stops with times, durations, notes and opening hours; never dates, costs, bookings or their itinerary entries, links, files, comments, people or emails (built by the database from an allow-list; the demo backend built identical JSON for the Seoul trip when compared, though no automated test keeps the two in step).
- **Guide pages** (`/guides/<slug>`, no sign-in): the read-only planner (itinerary, map, day graphs, Trip Log) with "Guide by …" and **Use this guide**, which makes a new undated trip with the same days, Plan A stops and extra plans ("Too cold outside" as Plan B). **Explore** (`/explore`) lists guides with search; the demo has one, "Seoul in two winter days".
- **Ideas** (Itinerary, editors, opens on demand): places from guides for the same city and well-known places nearby, without anything already in the trip; pick a day and Add.
- **Journal tab**: pick a day; tick off where you went (all plans), the route sketch compares Plan A (dashed) with the stops you made in time order; write the day's entry (saves when you leave the box); add photos (shrunk to 1600 px in the browser before upload). The owner can turn on a **public journal link** (`/j/<token>`): days with an entry, photo or visited stop, with routes and photos only; turning it off ends the link.
- **Checks**: Vitest 225 (+11: guide content allow-list, slug, guide as an undated trip, copy into a new trip, ideas ranking and hiding, photo fitting, actual route order, public journal, fixture guides and journal); Playwright 67 (+4, `m11.spec.ts`: publish → Explore → guide page signed out; Use this guide; Ideas add and hide; journal visited/entry/photo 1600 px/public link on and off); pgTAP 118 (+20, `guides_journal.test.sql`); also checked live on Supabase (publish, anon read, entry upsert, photo upload and path rule, public journal via the server with signed links, other users locked out).

## M11: stubbed or not yet built
- **The guide's copy is a snapshot**: editing the trip doesn't change the guide until "Update guide". No guide cover photos, likes, follows or comments; Explore lists the newest 100 with a text filter, no paging.
- **Journal photos aren't tied to a stop** in the UI (the column exists) and have no captions yet; no EXIF reading (time or place) and no GPS track: "where you went" is the visited stops in time order, not a recorded path.
- **The public journal on Supabase needs the server** (`SUPABASE_SECRET_KEY`) to sign photo links; `/api/journal/[token]` was not exercised in e2e (the RPC and signing were checked live).
- Ideas come only from published guides and the places provider's nearby search (the mock gazetteer in demo mode): no ratings, opening-hours fit or "fits this day" ranking.

## M10: what works
- **Export** (Overview → "Export and import", anyone on the trip): **KML** with 17 folders for Seoul, each in its day colour with numbered placemarks and the day's route; Plan B and later plans are subfolders ("Plan B: Indoor backup" with B1, B2…). **ICS** with Plan A's timed stops and the bookings in UTC (08:15 on Sat 9 Jan in Seoul is 23:15Z on the 8th), location and coordinates included. **PDF** (5 pages for Seoul): title, dates, bookings, then each day with colour swatch, numbered stops, times, addresses and notes, Korean set in Pretendard. **Print**: the itinerary as a list, without the map, tabs, graphs, menus or "Add a place".
- **Whole-day route links** under each day card: Google Maps (one link up to 11 stops, then parts) and, in Seoul, Kakao Map first (parts of 5 stops).
- **Import places** (editors): paste names (bullets and "1." labels dropped), paste or choose a CSV (quoted fields; columns name/day/plan/time/minutes/notes/address/lat/lng in any order) or a KML (A2B's own export round-trips with days and plans). A preview shows the changes per day and plan, plus names that couldn't be found; Accept adds them as one undoable change ("Imported 2 stops").
- **Notifications**: a bell on every sky band with the unread count; kinds: someone mentions you, new comments, someone joins your trip, a booking arrives by email, and "Trip starts tomorrow" (day 1's stop count, first stop and time, first booking). Opening one goes to the trip and marks it read; "Mark all read". **Settings → Notifications**: per kind, in A2B and email.
- **Digest**: the reminder appears from midnight the day before in the trip's time zone (25 Dec in Seoul for the 26 Dec trip), once. `POST /api/digest` with `x-digest-secret` makes due reminders for everyone and sends one email per person with what they chose by email (mock sender for now), marking them emailed.
- **Checks**: Vitest 214 (+21: KML structure and colours, ICS times/folding, route chunks, names/CSV/KML parsing and the import proposal, prefs, "tomorrow" across the KST midnight, digest payload equal to the SQL one, fixture notifications, digest emails); Playwright 63 (+6, `m10.spec.ts`: KML 17 folders + Plan B, ICS KST→UTC, PDF; route links + print; import names → diff → accept → undo; CSV file to two days; the bell on 25 Dec + settings; digest 503) and the mention test in `collab.spec.ts` now checks Ken's bell; pgTAP 98 (+13, `notifications.test.sql`); the Supabase path was also checked live (mention → bell rows → mark read; kind cannot be changed).

## M10: stubbed or not yet built
- **No emails are actually sent**: the digest goes through the mock `EmailSender` until a mail service is chosen (needs an account: your call). The "Email" column in settings is stored and respected by the digest.
- **No scheduler is set up** for `/api/digest`: any hourly cron (Vercel Cron, GitHub Actions, Supabase pg_cron + pg_net) can call it with `DIGEST_SECRET`. Without it, the in-app reminder still appears when people open A2B.
- **PDF has no day maps** (D11 wanted static maps from the MapLibre canvas); the KML route is straight lines between stops, not the travelled path.
- **No push notifications** (web push needs VAPID keys and a service-worker handler); no notification for edits by others (the activity feed covers that).
- Import does not merge duplicates: importing a place already on that day adds it again (the preview shows both).

## M9: what works
- **Paste an email** (Trip Log → "Import from email"): the parser reads flights (number, airport codes → cities and time zones per end, times, reference) and stays (name, address, check-in/out, reference); each find shows its times, whether its dates fit this trip, and whether it looks like a booking already there. "Add for review" saves it marked "Needs review" without touching the itinerary; "Looks right" on the card confirms it and adds its departure/arrival or check-in/out entries. Pasting the ZZ-560 sample adds "ZZ-560 Seoul to Kunming", Mon 11 Jan, Ref. K7Q2PX, flagged as possibly the seed's ZZ-560.
- **Import address**: each person has `trips+<12 hex>@in.a2b.localhost` (shown in the dialog, with Copy), from `inbound_addresses`, readable only by its owner.
- **Webhook** `POST /api/inbound-email` ({to, from, subject, text} + `x-inbound-secret`): with Supabase it finds the person by token, stores the email (`inbound_emails`), parses it, matches a trip they can edit by dates/destination and adds needs-review bookings linked to the email (`source_email_id`); unknown addresses are accepted and dropped (202). Checked live against the local stack. Fixture mode reports what it read (dry run); without `INBOUND_EMAIL_SECRET` it answers 503.
- **Gmail behind a flag**: `NEXT_PUBLIC_GMAIL_IMPORT=1` shows "Check Gmail for confirmations", which lists the sample confirmations from the mock mailbox; picking one fills the dialog.
- **Assistant** (button in the tab bar, editors only): chat panel with two starters for the focused day ("Fill Sat 9 Jan around existing stops", "Propose a Plan B for Sat 9 Jan"). Each reply's tool calls become a proposal: places resolved through the places provider, shown per day and plan with new (+), removed (−), moved and retimed rows; Accept applies it as one undoable write ("Applied the assistant's 3 changes"), Reject leaves the trip unchanged; a proposal the trip has since outgrown is refused. Tools: add a stop (at a time, placed in time order), create a plan (B, C…), move, remove, retime; locked and booked stops are left alone.
- **Mock AI**: reads the trip JSON from the system prompt; "fill" finds free stretches of Plan A between 09:00 and 22:00 (15 min travel each side) and suggests the nearest unvisited place (Sat 9 Jan: Seochon Village at 20:35 after Tosokchon); "Plan B" proposes three indoor places near the day's stops at 10:00, 12:30 and 15:00.
- **Rate limit**: 10 requests, then one per 30 s, per person (Postgres `take_token('ai')` with Supabase; in-memory in fixture mode); a refusal says how long to wait. **Dev meter** under the panel: calls, tokens in/out, model, USD estimate, requests left.
- **Checks**: Vitest 193 (+25: parser, matching, needs-review booking, import address, inbound pipeline, context, tool checks, mock days and free stretches, proposals/ops/diff, token bucket, fixture profile token); Playwright +4 (`m9.spec.ts`: ZZ-560 paste → needs review on 11 Jan → confirm; fill Sat 9 Jan → diff → reject → unchanged; Plan B accepted; rate limit + webhook 503); pgTAP +12 (`email_ai.test.sql`: tokens private and stable, emails private and not writable by people, buckets private, burst of 10, refusal with wait, no made-up buckets).

## M9: stubbed or not yet built
- **No real AI model**: the Anthropic provider needs `@anthropic-ai/sdk` and a paid API account: waiting for your OK (D72). Until then the mock answers only "fill" and "Plan B" requests by date or day number.
- **No mail service** receives mail for the import addresses yet (Postmark/Resend/Mailgun need an account); the webhook is ready for any of them with a small mapping to {to, from, subject, text}. Attachments in emails (PDF tickets) are not read.
- **Gmail** is the mock mailbox only (a Google Cloud OAuth client and Gmail's restricted-scope review are needed).
- The email parser is heuristic: one booking per email, English labels, common date formats; a Claude parser (`AI_PARSE_MODEL`) can replace it behind the same interface.
- There's no inbox page for received emails yet (they are stored and readable by their owner); emails that matched no trip stay there.
- Undoing an accepted Plan B removes its stops but leaves the empty plan (undo covers stops, as in M7).

## Alignment with the 7 Dec prototype (D60–D68): what changed
- **One list, the itinerary (D60)**: lists are gone (UI, map layer, drag targets, fixture, Supabase). Migration `20261217000000_one_list.sql` moves any list items to the end of Plan A on the trip's last day, then drops `lists`, `items.list_id` and the XOR check and makes `items.day_plan_id` not null; RPCs `create_trip`, `apply_trip_changes`, `move_items`, `log_activity` and `get_shared_trip` recreated without lists. Shortening a trip offers "delete the extra days" or "move their stops to the new last day". pgTAP: `one_list.test.sql` (+8), RLS test now checks stop notes; 73 tests.
- **No day or trip notes (D61)**: `days.notes`, `days.notes_ydoc` and `trips.notes` dropped; stop notes are Yjs (`items.notes_ydoc`, `StopNotes.tsx` in the details drawer). Before the drop, `scripts/export-notes.ts` wrote `tmp/notes-export-2026-12-10.json`: **2 non-empty notes** (the Seoul trip note, once from the seed and once from the local database; no day notes).
- **No "≈" or "approx" (D62)**: legs show time, distance and the chosen mode's cost (transit: stored fare, else the Seoul subway table; taxi: meter fare with day/night/late-night bands; bike: Ttareungyi ₩1,000 an hour; walk: Free); changing the mode changes the cost. Clicking a leg anywhere but its mode control, or Enter/Space, opens the route panel (steps, basis of the cost, event detail, directions link). Rush and crowd-event flags on legs leaving inside them.
- **Amounts (D50 amended)**: every amount is `<Money>`: hovering or focusing it swaps its own text to the other currency and back; no tooltip; `aria-label` holds both.
- **Trip Log (D64)**: Flights (every non-lodging booking), Lodging (add, edit, delete), then every place of interest across all plans, once each (same name key, or same kind within 60 m), with days and times, cost, booking state and notes; the name jumps to the stop. Grouped by category (default), by day or A–Z; transit, lodging and other stops sit in a collapsed "Left out of the log". A category menu sets the kind on every instance. No Reservations tab.
- **Checklists (D65)**: any number of named lists; "New list"; rename by editing the title; delete with an Undo toast. Seed: "To buy/book" and "To-dos".
- **One graph per day (D66)**: `<DayGraph>` on every day card (one shared, remembered mode) and large in Conditions (its own mode), replacing the sky ribbon. Weather (sky by sun altitude, sun arc and disc, half-suns with times, golden light, snowy ridge, animated snow or rain by mm/h), Temperature (live hourly, else a diurnal model; ice blue to coral, 0° line, min and max), Traffic (four-lane road with snowbanks, rush consensus tinted and labelled with lighter tints where fewer sources agree, cars in rush, tumbleweeds outside, "No commuter rush" on weekends and holidays, gold crowd-event bands with a slow jam, leg-departure triangles). Stops band in the day colour (B1… on Plan B). Hover or ←/→ (Shift: 1 h) shows a cursor and a readout in an aria-live region. One canvas per graph, animated only on screen, paused in hidden tabs, one still frame with reduced motion.
- **Conditions**: large graph with a day picker, the one-line finding (e.g. "Thu 31 Dec: trains packed 07:00–09:00 and 17:00–20:00; Bosingak bell-ringing 22:50–00:20"), the whole-trip overview (click a row to pick a day), the existing tiles and day rows, then "Sources and cross-checks" (weather, the four rush sources and their consensus, crowd-event sources). Sources appear nowhere else except route panels.
- **Crowd events (D67)**: Bosingak bell-ringing (31 Dec 22:50–00:20) and New Year sunrise crowds (1 Jan 06:00–08:30) in the city pack, shown on the traffic graph, in the readout, in the day header and as leg flags. Holidays have no commuter rush; 31 Dec is a working day.
- **Seed, Doc revision 538 (D68)**: 1 Jan starts with the Achasan sunrise festival, then Baegundae from Bukhansan Ui station by 10:00, then dinner near base; 9 Jan: breakfast, the full Achasan ridge from exit 2 at 09:00 to Yongmasan, lunch by Achasan station, Gyeongbokgung, Bukchon, Insadong/Ikseon-dong, Tosokchon.
- **1 Jan route corrected**: Achasan → Bukhansan Ui is Line 5 to Cheonggu, Line 6 to Bomun, then the Ui-Sinseol Line (two changes, about 1 h 20 min with the walk down; times are estimates from the line maps). The old note said "Line 5, then Ui LRT", which don't meet.
- **1 and 9 Jan swapped (D97)**: 1 Jan is the Achasan sunrise, the ridge to Yongmasan, home to rest, then Gyeongbokgung, Bukchon, Insadong and Tosokchon; 9 Jan is Baegundae, dinner near base and packing. The palaces moved too: after Baegundae they would miss the 16:00 last entry.
- **9 Jan routes stored**: breakfast at Konkuk → Bukhansan Ui (52 min) and Baegundae → RIVER27 (161 min: 90 min walk down, then 71 min), read from Kakao Map on 20 Dec. Before, both legs were straight-line estimates, and the way home left out the walk down.
- **Bugs checked**: no footers or footnotes on any tab (a day card's temperature tooltip naming the source was removed); the sun slider shows no phase name (only its aria-valuetext); the tab is "Conditions". Also fixed: a change made offline no longer reappears when the trip is read back from the device copy (a queued write no longer triggers a re-read).
- **Checks**: lint, typecheck, 168 Vitest tests (+trip-log 6, day-graph 8), 53 Playwright tests (new: `graph.spec.ts` 6, `align.spec.ts` 5; updated M1 shrink, M3 drag (Tosokchon Sat 9 Jan → Fri 8 Jan), M4 Trip Log acceptance, collab stop notes), pgTAP 73, SQL checks ok. Demo data moved to `a2b.fixture.v6` (sign in again).

## Alignment: what data the migration removed
- On the old seed in the local database the migration moved **20 list items** ("Maybe", "Other ski resorts", "Restaurants"…) to the end of the last day's Plan A (112 items before and after), then dropped the lists themselves. The new seed has no lists, so a fresh `db reset` has nothing to move.
- Dropped columns: `days.notes`, `days.notes_ydoc`, `trips.notes` (2 notes exported as above), `items.list_id`.

## Alignment: not done or different
- There was no "Edit trip notes" field in the UI, so nothing to remove there.
- Live hourly weather (readouts like "Partly cloudy, light snow 0.4 mm/h", feels-like from Open-Meteo) needs `NEXT_PUBLIC_PROVIDER_SET=open` and dates within 16 days; the trip is further out today, so graphs use normals, a diurnal curve and a wind-chill feels-like at a typical 9 km/h.
- Japan has no city pack, so its Traffic graphs say "Away from the city: quiet roads".
- Switching tabs keeps the pane's scroll position (unchanged from M0–M8).

## M8: what works
- **Conditions tab**: tiles for coldest night, warmest day, expected snowy/wet days and earliest sunset; one row per day with the low–high bar on a shared scale (0° marked), "Forecast" or "Typical", chance of snow/rain, sunrise–sunset with daylight and "Dark from", a clothing hint, holidays ("Public holiday: New Year's Day") and crowd events (Bosingak bell-ringing on 31 Dec). Weather is fetched once per place; days sit at their own stops (D17 amendment).
- **Installable**: web manifest, icons generated from the mark (`scripts/gen-icons.ts`), Apple touch icon.
- **Offline** (D14 amendment): the service worker keeps the app files, each page opened and map tiles; trips opened recently and the trip list are kept in IndexedDB. Without a connection a trip reloads from the device ("You're offline. Showing what's saved on this device."), edits keep working and wait in an outbox ("1 change saved on this device will sync when you reconnect."), and are sent in order on reconnect ("Synced 1 change made offline."), reaching other people at once. A page never opened here shows "This page isn't saved on this device" with the trips that are. Trip cards say "On this device".
- **Files offline**: each booking file has "Keep on this device"; kept files open without a connection.
- **Addresses list** over the map: each day's stops with their address (or coordinates) and a Copy button.
- **Checks**: Vitest +4 (conditions, forecast range, outbox replay order/refusal/stop); Playwright +6 (installable, offline reload + delete + sync, offline page, addresses, offline reorder reaching a second person, Conditions).

## M8: stubbed or not yet built
- Service workers run only in production builds (`npm run build && npx next start`), not `next dev`; set `NEXT_PUBLIC_SW=off` to disable.
- In Supabase mode, offline sign-in trusts the session stored on the device; trip creation, invites and profile edits need a connection (only trip edits go to the outbox).
- An outbox write that partly reached the server before the connection dropped is sent again whole; a duplicate is refused and reported.
- Japan has no city pack yet, so its Conditions rows show "No weather data for this place yet" in mock mode (Open-Meteo forecasts work with `NEXT_PUBLIC_PROVIDER_SET=open`).

## M7: what works
- **Warnings** on each stop and day (D56): "Closed on this weekday", "Outside hours (08:00–22:00)", "Outside hours: entry closes 12:00" (Ulsanbawi on Plan B after 12:00), "Overlaps Myeongdong street food by 20 min", "Outdoors after dark (sunset 17:21)", "Leaves in rush hour (17:30)", "After the last trains", "4 h 55 min of travel this day". Times without a set start flow from the previous stop plus travel.
- **Optimise route** on each day plan (D57): dialog with "Start and end at RIVER27", "Keep stops with a set time where they are", the new order (anchors marked "stays put") and "Saves 22 min of travel (1 h 31 min → 1 h 9 min)" or "already the quickest"; "Use this order" is undoable.
- **Undo / Redo** (D55): buttons beside the tabs, ⌘/Ctrl+Z and ⇧⌘Z / Ctrl+Y, "Deleted Narita… · Undo" and "Optimised the route · Undo" toasts; 50 steps per trip.
- **Calendar** (D58): Itinerary → Calendar; day columns in day colours, dashed blocks for estimated times, "2 stops without a time"; drag to move (snaps to 15 min, across days), drag the bottom edge to resize, keyboard ↑/↓, Shift+↑/↓, ←/→; Enter or click opens the stop.
- **Checklists tab** (D59): lists with progress ("1 of 5 done"), "Still to buy: US$495.00 · ₩193,900", tick, edit text / price / who's on it, remove, add with a price, new list (packing or to-do), delete list; viewers read only. Migration `20261216000000_checklists.sql` (amount + currency, same-trip guards).
- **Checks**: 150 Vitest tests (+ warnings, optimise incl. 40 random instances where 2-opt never ends worse than nearest-neighbour and locked stops never move, undo diff/restore, calendar placement, checklists); pgTAP 66 (+6 checklists); Playwright +5 (Ulsanbawi warning, optimise + undo/redo, delete + Ctrl+Z, checklists + viewer, calendar keyboard).

## M7: stubbed or not yet built
- Undo history lives in the tab's memory and covers items only (not days, plans, bookings, budget or checklists).
- "After the last trains" uses one rough time per city (Seoul ≈ 23:30), not per line; real timetables would need a transit provider.
- Travel times are straight-line estimates unless the city pack knows the route, so the optimiser's savings are estimates too.
- The calendar shows each day's current plan only, has no week/zoom controls, and doesn't drag stops in from the lists (use the list view or "Move to").
- Opening hours come from free text ("08:00–22:00", "Entry until 12:00"); the places provider's structured hours aren't read by the warnings yet.

## M6: what works
- **Budget tab**: spent, planned and budget with a meter (a marker where the budget ends when over), "¥24,818 over budget" / "left"; bars by category (ranked, figure on each, D53); bars by day with tooltips and a table view; legend everywhere.
- **Expenses**: add, edit, delete in a sheet; any currency with the rate fetched for its date (mock FX provider) and editable; the rate is stored with the expense (D50). Paid by anyone on the trip; split equally, by exact amounts, percentages or shares, with each person's part shown live and "¥1,000 still to assign" until it adds up (D51). List grouped by day, newest first, with the original amount and rate.
- **Expenses from anywhere**: "Add as expense" on a stop (drawer) and a booking (Trip Log) starts one prefilled with name, cost, currency, category and day, linked to it; once linked the button shows the expense ("Expense: ¥30,000") and the cost moves from planned to spent (D54).
- **Home currency**: "Show amounts in JPY | SGD" when the trip has a home rate; "≈ SGD 5,660.51"; the rate and its date are shown, "Use today's rate" refreshes it.
- **Settle up**: balances (gets back / owes / all square), the fewest repayments (D52), "Mark as paid" and undo; viewers see it all read-only.
- **CSV export** of all expenses (RFC 4180, formula cells defused).
- **Backend**: migration `20261215000000_budget.sql`: `settlements`, `item_id`/`reservation_id` on expenses, `home_rate`/`home_rate_date` on trips, a same-trip guard on payer, shares and settlements, `save_expense` RPC (expense + shares in one transaction, refuses a split that leaves nobody), activity entries for expenses and repayments, settlements in Realtime.
- **Checks**: Japan settle-up matches the hand-checked result (Priya → Maya ¥137,097, Ken → Maya ¥97,607); split rounding always sums exactly; a stored rate doesn't change history; Seoul ski costs total ₩190,000 (₩189,900 + rounding in the source); pgTAP 60 tests (+9 budget); Playwright +4 (settle-up and undo, a foreign exact split, booking ↔ expense, viewer + CSV).

## M6: stubbed or not yet built
- FX rates come from the mock provider (fixed table); a real FX provider needs a key decision (free ECB feed is the likely pick, asked before adding).
- No receipts on expenses yet (attachments exist for bookings; reuse in M8/M10).
- Settle-up is per trip currency only; repayments in another currency are entered as the trip-currency amount.
- Checklists' prices show on the Checklists tab and don't count in the budget (D59).

## M5: what works
- **Presence**: avatars of everyone else on the trip ("Ken is looking at this trip"), and a coloured ring with the person's name on the stop they have open. Colours are stable per person.
- **Live edits**: what one person saves shows up for the others. Demo (two tabs as two people, D44): 60–250 ms. Local Supabase (two browsers, real sessions): the read-back starts ~100 ms after the write commits; end to end from Ken pressing Tab to Maya's screen 0.95–2 s, most of it Ken's own write on the local Docker stack (0.4–0.9 s per request here).
- **Shared day notes** (Yjs, D47): "+ Notes" under each day; two people typing at once both survive (tested in both backends), cursors stay put, saved ~0.7 s after the last keystroke and on leaving.
- **Comments with @mentions** in the stop drawer: `@` opens a people list (keyboard or click), mentions are highlighted, "mentioned you" for the person named, Ctrl/⌘+Enter posts, the author or owner deletes; comment counts on the stop rows. Viewers can comment (D48).
- **People** (Overview): role select per person, "Make Ken the owner" (with confirmation), invite by email + role, **Copy invite link**, leave the trip. **Invite page** `/invite/<token>`: who invited you to what, sign in or create an account, join, with clear "this invite is for nia@…" and "used or withdrawn" states.
- **Share link** (Overview, owner): "Anyone with the link can view" gives `/s/<token>`: a signed-out, read-only itinerary and Trip Log with references, costs, notes, files and comments left out (D49). Off kills the link.
- **Activity feed** (Overview): "Ken edited Narita T1", "Maya moved 3 stops", "Nia joined the trip", folded and timed.
- **Security**: migration `20261214000000_collaboration.sql` (guards, RPCs `transfer_ownership`, `accept_invite`, `invite_preview`, `leave_trip`, `set_trip_sharing`, `get_shared_trip`, `comments`, `activity_log` + trigger, Realtime publication). **pgTAP suite** `supabase/tests/database/rls.test.sql` (51 tests, `npx supabase test db`, now in CI): a non-member gets 0 rows in all 15 trip tables and can't write; a viewer can't edit items, days, the trip, bookings or her own role but can comment (not as someone else); an editor can't change roles, remove people, share or take ownership; the owner can't make a second owner or leave without handing over; transfer moves `owner_id`; anon sees nothing but a live share link, which hides confirmation numbers. The old SQL checks moved to `supabase/checks/`.
- **Checks**: 121 Vitest tests (+4 fixture collaboration, +3 mentions, +2 activity diff, +2 Yjs notes: concurrent typing, cursor mapping); 27 Playwright tests (+5 in a `collab` project that runs after the rest, one at a time: presence, editing ring and rename < 1 s measured in the watching tab, §4.9 colour < 1 s; concurrent notes; viewer comment with @mention; invite link → join → role change → hand over; share link read-only and off); `npm run e2e:supabase` (opt-in, local stack) runs the same flow across two real browsers.

## M5: stubbed or not yet built
- Invite **emails** aren't sent (no email provider yet): the owner copies the invite link. Mentions don't notify anyone outside the app (M10 notifications).
- Notes are plain text, not rich text (D47 defers Tiptap).
- Live edits re-read the whole trip; fine at this size, worth patching rows into the cache for big trips.
- No offline queue: edits made while disconnected fail with a toast (the Realtime channel reconnects on its own).
- §4.9's "calendar block" still waits for the calendar view (M7).

## M4: what works
- **Trip Log tab**: "To book" lists every item marked to book (day or list), with **Add details** (opens the booking form prefilled from the item and marks it booked) and **Booked**. Below, every booking in real-time order with its type icon, times, nights, reference, cost, "Needs review" and notes.
- **Booking form** (sheet) for flights, stays, trains, buses, ferries, car rentals, restaurants, activities and other: wording per type (Departure/Arrival, Check-in/Check-out, Pick-up/Drop-off, Start/End), a date, time and **time zone per end** (all IANA zones offered), codes and names for transport, address for the rest (looked up on the map), guests or seats, cost, status, notes. Refuses unknown zones and an end that comes before the start in real time.
- **Cross-zone display**: "Departs 23:40 SIN → arrives 07:15 NRT +1 · Fri 2 Apr · 6 h 35 min · Times are local: Singapore → Tokyo". Arrival-only flights read "Arrives 17:25 ICN".
- **On the itinerary**: "Show on the itinerary" adds Check-in/Check-out (Departs/Arrives…) entries to the right days at the right place by time, moves them when dates change and removes them with the booking. Rows say which end they are and show ✓ Booked. Each day card lists where everyone sleeps: "RIVER27, Jayang-dong · Night 5 of 16", "Check-in 21:00 · Night 1 of 16", "Check-out 07:45".
- **Booking status on any stop** in the place drawer (not needed / to book / booked).
- **Attachments**: attach PDFs, images or text to a booking, open them through a short-lived link, remove them. Supabase: private bucket, Storage policies per trip folder, 5-minute signed URLs (checked with a script: Ken uploads and opens, Priya can open but not upload, an outsider gets "not found", no public URL, .exe refused). Demo: files kept in this browser, 2 MB each.
- **Both backends**: `saveReservation`, `deleteReservation`, `addAttachment`, `attachmentUrl`, `deleteAttachment`. Migration `20261213000000_trip_log.sql` (item links, `attachments`, bucket and policies); `supabase/checks/triplog_check.sql` checks editors, viewers, outsiders, the one-entry-per-end rule and cascades. The Supabase save path (upsert, linked items, move, delete) was run against the local stack.
- **Checks**: 110 Vitest tests (+9 booking logic: SQ 638 +1 and 6 h 35, Auckland → Honolulu across the date line, New York DST nights, RIVER27's 16 nights, entries added/moved/removed, Konjiam ×2 + Everland to book; +6 wording and form round-trip; +2 fixture Trip Log) and 22 Playwright tests (+4: RIVER27 on every night and check-out on 11 Jan, to-book list and booking Everland; SQ 638 cross-zone line; Ken adds a stay with entries, files and delete; viewer read-only).

## M4: stubbed or not yet built
- No flight lookup by number yet (the flights provider is still a mock; M8), and no email import of bookings.
- Booking costs don't flow into the budget yet (M6 Budget).
- Attachments on stops (not bookings) are supported by the data layer but not shown in the place drawer.
- Booking addresses resolve through the mock places provider in demo mode, so unknown addresses get no pin.

## M3: what works
- **Drag and drop** (dnd-kit): grab a stop by its handle to reorder it, move it to another plan, day or list, or drop it on a **day chip** (the chip strip is now sticky) to add it to the end of that day. Dragging a selected stop moves the whole selection. One write per drop, optimistic, toast with **Undo**. Keyboard: Space / arrows / Space, with screen-reader announcements by name.
- **Multi-select**: Ctrl/⌘/Shift-click a stop's name or use "Select" in its ⋯ menu; a bar shows "n selected · Move to day · ✕" (Escape clears).
- **Row menu ⋯** (the non-drag alternative): Details, Select, Move up, Move down, **Move to day ▸** (every day, plan and list, with dates and colours).
- **Times**: start time and minutes in the drawer for day stops; with no length the kind's typical length is used and shown as "–~end" (`visitSpan`).
- **Connectors**: mode picker per leg (transit, walk, taxi/car, bike, none), time, distance, fare, "≈" for estimates, and a **Kakao Map** link in Korea (Google Maps elsewhere). **Day totals** under each plan: stops, travel time and distance, fares, planned costs.
- **Plan A/B**: add Plan B/C… from the day's ⋯ menu, rename inline, hide on the map (eye), **make Plan B the main plan** (letters and positions swap atomically, D37), delete a non-main plan.
- **Day colour popover** on the header dot: 12 palette swatches, hex field, reset to default. Header dot, chip, pins, route, legend and sky-ribbon bars change at once; pin glyphs flip white/dark by luminance.
- **Map legend toggles**: one per day (hide/show its pins and route) plus places-to-visit and bookings. Unscheduled list places **cluster** (count shown when the style has glyphs); day stops never cluster. Hovering a stop dims the other days' pins and routes.
- **Both backends**: `updateItems`, `updateDay`, `addPlan`, `updatePlan`, `promotePlan`, `deletePlan`. Supabase uses the `move_items` and `promote_plan` RPCs (migration `20261212000000_planner_ops.sql`); `supabase/checks/planner_check.sql` checks editor swaps/promotion and viewer refusal. Clicked through on local Supabase as Ken: recolour, add + promote a plan, move two stops; rows checked in Postgres.
- **Checks**: 93 Vitest tests (+10 plan ops incl. ₩1,650 for 12 km and the #E11D48 glyph test, +2 fixture planner writes, +2 map content: legend filters and the colour override reaching pins and routes) and 18 Playwright tests (+6: drag Tosokchon from Maybe into Sat 9 Jan → number, pin and connector; §4.9 colour within 1 s; Plan B pins, hide, promote; add a plan and the Kakao leg; move two selected stops; viewer has no handles).

## M3: stubbed or not yet built
- §4.9's "calendar block" waits for the calendar view (M7); the collaborator half waits for Realtime (M5).
- Plan/day map visibility toggles are personal and not saved (D36); the stored `hidden_on_map` flags are only defaults.
- Times don't cascade: changing one stop's time doesn't shift the next ones (the optimiser and warnings come in M7).
- Routing is still the mock (stored Kakao routes or straight line × 1.3, D24); routes are straight segments.
- Day titles and notes can't be edited in the UI yet (the API is there: `updateDay`).

## M2: what works
- **Add a place** box at the end of every day (per plan) and every list: debounced search (250 ms, one session token per search, ranked near the day's first stop or the trip centre), keyboard combobox, Enter to add, toast with Undo. Mock gazetteer covers both seed trips plus extra Seoul and Busan places (Cafe Onion Seongsu/Anguk, Haeundae, Gamcheon, Jagalchi…).
- **Paste a link or coordinates**: Google Maps place/search links (uses the place pin, not the viewport), Kakao Map `link/map|to|by` links, and "lat, lng". Kakao place ids and Google links without coordinates are looked up by name; short links get an explanation (D33).
- **Drop a pin**: map shows a crosshair and a banner; a click adds "Dropped pin" to that day or list and opens its drawer to rename (D34).
- **Details drawer** (click a stop or list place, or a saved dot on the map): name, kind, address, coordinates, rating, weekly opening hours from the provider (D31), "open in Kakao Map / Google Maps", website, notes, **Move to** any day plan or list, remove. Read-only for viewers.
- **Map**: new stops get numbered pins in the day colour at once (optimistic); saved places are dots filled by kind with a list-colour ring (D32).
- **Both backends**: `addItem` / `updateItem` / `deleteItem` in fixture and Supabase (migration `20261211000000_item_place_ref.sql`); RLS checked with a script: editor insert/update/delete OK, viewer refused.
- **Checks**: 79 Vitest tests (+11 link/coords parser and debounce incl. the fake-timer "≤1 request per 250 ms pause" test, +5 item ops) and 12 Playwright tests (+3: Cafe Onion → pin 1 in palette[1] on Day 2, drawer hours and Move to; Google link, "lat, lng" and map pin drop; viewer has no controls).

## M2: stubbed or not yet built
- Only the mock places provider is wired; Google/Kakao place search needs keys and a server-side proxy (later, with the places cache, D31).
- No photos (mock has none); no "nearby" suggestions UI yet.
- Times, durations, reordering and drag and drop are M3; new stops have no start time.
- Free-text destinations from M1 still have no map centre.

## M1: what works
- **Two backends behind one interface** (`src/data/`): the default fixture backend runs in the browser with demo accounts and the seed trips saved in localStorage; `NEXT_PUBLIC_DATA_SOURCE=supabase` uses the local Supabase stack (Auth, RLS, RPCs). Both were clicked through.
- **Sign-in**: `/sign-in` with demo-account buttons and local accounts (fixture), or email + password, sign-up with name, and magic link (Supabase; emails land in Mailpit). `/auth/callback` finishes magic links. Signed-out visitors go to sign-in and come back to the page they asked for. Account menu with Settings and Sign out. Query cache resets when the user changes.
- **Settings** (`/settings`): name (renames you on every trip), home currency, km/mi, 24/12-hour clock, usual travel mode; "Reset demo data" in fixture mode.
- **New trip** (3 steps): destinations (built-in city list with keyboard combobox, or any free text; several allowed) → dates or "I don't know yet" + N days → trip name (defaults to "4 days in Busan" style) and invites with roles. Creates days with automatic palette colours, a Plan A per day and a "Places to visit" list; trip zone, currency and map centre come from the first city.
- **Home**: trip cards from the `trip_summaries` view with dates ("Dates not set" when undated), days, stops, people; rename (editors) and delete with confirmation (owner only).
- **Overview tab**: name, description, trip and home currency, budget; dates editor (dated ↔ undated, longer or shorter). Shortening a trip that has stops on the removed days asks: delete them with the days, or move them to "Places to visit". People: members with roles, pending invites, invite/remove (owner). Viewers see everything read-only with a note.
- **Hero**: days to go before the trip, "3/5 day of the trip, today" during it; shows active members only.
- **Database**: migration `20261210000000_trip_ops.sql` (profile from sign-up metadata, `trip_summaries` view with `my_role`, `create_trip` and `apply_trip_changes` RPCs, both security invoker). Generated types in `src/data/supabase/database.types.ts`.
- **Checks**: lint, typecheck, 63 Vitest tests (+10 trip-ops: day generation, titles, date changes both ways, move vs delete; +6 fixture backend: sign-in, per-user visibility, viewer/editor/owner rules, rename propagation), 9 Playwright tests (sign-in redirect, per-user trips, "4 days in Busan" → Day 1–4 in palette[0..3] and "Dates not set", shrink prompt moving 7 stops to Places to visit, second user can't open the first user's trip, viewer is read-only, plus the M0 planner/map/theme/phone tests).
- **Checked against local Supabase**: sign-in as maya@a2b.test sees only Japan; created "4 days in Busan" with an invite (rows checked in Postgres); extended to 6 days and shortened to 4, with a stop on day 6 moved to "Places to visit"; settings rename updated profile, members and auth metadata.

## M1: stubbed or not yet built
- Invites are stored as pending members only: no email, no accept link, so invitees can't join yet (sharing, M7).
- Auth is client-side only (D26): no server-side session refresh; fine while every page reads data in the browser.
- The destination picker uses the built-in city list (about 40 cities) plus free text; free-text places get no map centre or zone. Places search arrives in M2.
- Removing a member doesn't yet re-assign their expenses or checklist items (M5/M6).
- Units, clock and travel-mode settings are saved but not yet applied everywhere (distances and times still use km / 24-hour).
- Still read-only itinerary: adding and moving places is M2–M3.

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
- Tabs Trip Log, Budget, Checklists, Conditions show "arrives in Mx".
- Map routes are straight segments (D24).
- Google provider set, real flight status, Claude AI, email parsing via AI: interfaces only.
- CI workflow written but not yet run on GitHub (no remote configured).

## During the trip (27 Dec 2026)
Every screen walked at the trip's real date, phone and desktop, on the graphics chip. Fixed:
- **The right day**: Journal, Conditions and new expenses used UTC, so they were a day behind until 09:00 in Korea. `liveIndex()` / `localDate()` in `src/domain/today.ts`. The itinerary list and calendar open on today; Conditions too.
- **Ready check** drops what only concerned days that are over (yesterday's flight ticket).
- **Today** shows the day's notes ("Buy crampons", 12:00) with a Done button; names wrap instead of being cut.
- **Phone**: shopping names have room, side panels are wider so all four ways to split an expense fit, the checklist's bin sits by its title.
- **Undo** messages stay 10 s (`UNDO_MS`). The budget's rate date reads "4 Dec".
- **Guides** count stops as trips do (places on the main plans): Explore said 11, the guide 9. Migration `20261227120000_guide_stop_count.sql`.
- **Trip file** (D104): save a trip from Overview, open it on another device from the home page.
- **Typical weather anywhere** (D105): five years of records where there's no city pack, e.g. the Japan trip.
- **CI**: the database job uses the project's own Supabase CLI (looking up the latest one hit GitHub's rate limit); the frame rate is judged only where there's a graphics chip.
- **Calendar** (D106): choose each day's plan in its header, zoom, timed notes, overlapping stops side by side. Running late moves timed notes too.
- **Any city for a new trip** (D107), and on the phone the suitcase labels no longer touch.
- **Place search worldwide** (D108), free and without an account.
- **Backgrounds** (D109): a print and a night colour for every place, and an airport hall behind the suitcases.
- **Playtest**: sections open at their top; bookings and very long names no longer push a phone sideways; Enter twice adds a place once; "1,234" is a valid amount and "1e9" isn't; messages sit above the phone's Map button; an empty trip shows a park instead of a bare board, and undated empty days no blank graph; a page for addresses that don't exist. `src/i18n.test.ts` now checks that every fixed text key exists (two were missing).
- **Street routes** (D110): walking, cycling and driving legs follow real streets, worldwide, free and without an account; the street map draws them.
- **Today counts the hotel**: "Leave by" for the day's first stop starts where you slept, and Tonight says how long the way back takes, with directions and the last trains.
- The sun's arc in the day graph is whole in spring and summer too (it was cut flat above 36°); the section strip fades at its ends instead of chopping words.
- **Ideas from what's really nearby**: free time now offers places within a short walk of the stops, in any city (OpenStreetMap through Photon), one of each kind first. Short hops count as walks, longer ones as public transport, also outside Seoul (they used to count as walks there, so long gaps looked too short).
- **Free time in Today**: what's left of today's gaps, with the same ideas.
- Free servers get one request at a time, and none for a while after they refuse (`src/providers/gentle.ts`); routes and nearby places are kept on the device.
- **Journal photos move between days** (the stop menu has "Move to another day"), and removing one asks first: it can't be undone. Migration `20261227180000_journal_photo_day.sql`.
- **Spent, in Today**: the day's costs with their total, and "Add cost" already set to that day. Someone travelling alone no longer sees "Paid by" and "Split".
- Fixed: Today, Journal and Shopping could slide up as a whole and leave white below (hidden screen-reader text escaped the scrolling pane; `e2e/layout.spec.ts` checks every section).
- The exported map file (KML) follows the streets the app has looked up.
- **Tonight says when tomorrow starts** and when to leave the hotel for it.
- **Better public transport times** where no real route is stored (D112): checked against the 64 real Kakao Map journeys, the average miss fell from 31 to 9 minutes, and from 15 to under 5 on hops up to 5 km.
- Free time leaves out the travel to the next stop, and the evening after a flight or train out; the last day no longer reports a missing bed.
- Tablets: the suitcase on the home page stands below the "Your trips" title on short screens, and the open section's tab stays in sight when the tablet is turned.
- **Rain and snow warnings**: an outdoor stop or event says "Rain from 15:00" when the live hourly forecast has at least 0.5 mm in an hour of the visit (Itinerary and Today).
- The last lines of Today, Journal and Conditions scroll clear of the phone's Map button.
- Offline changes are saved on the device at once, so closing the app straight after a change no longer makes it look undone on reopening.
- **Two days can swap plans** (day menu → Swap with): stops, times and the day's name trade places; bookings, locked and visited stops stay; one undo.
- **Fixed**: second menus (Move to day, Shift times) ran off the left of a phone; messages had a see-through background. A new expense no longer opens with an error; booking times aren't clipped on a phone.
- **Ready check lists outdoor stops with rain or snow forecast**, with their days, until they're over.
- **Tonight also says what weather to dress for tomorrow**: the range, how cold it feels when you set off, and the first rain or snow.
- **Review of everything since the last push**, seven fixes: rain and snow are counted in the hour they fall (day graph and warnings were an hour late); streets and nearby places that couldn't be fetched are asked for again after a minute; two stops at one address no longer switch street routes off for a minute; an arrival day keeps its free evening; Today takes the travel out of what's left of a gap; one lost request no longer blanks place search; a photo that can't be removed says so.
- **A stop's ⋯ menu has Delete** (with Undo), and a day's ⋯ menu has **Focus on day N**: the map goes to that day and hides the other days' pins, routes and bookings; the same item then reads Show all days.
- **Settings that did nothing now work**: Distances (miles), Clock (12-hour) and Usual way of getting around (new stops start with it) were saved but never read.
- Focus follows you: opening a stop, chip or Trip Log visit on another day takes the map there instead of leaving it on hidden pins.
- **Fixed**: Seoul fares were labelled in the trip's currency (US$1,550.00 for a subway ride in the public guide); they're in won now, whatever the trip is kept in. No tilde before a visit's end time.
- **Fixed**: a booking priced in the home currency (a flight in S$ on a yen trip) was left out of the planned costs; it counts at the trip's home rate.
- **Fixed**: a half-typed currency ("US") could be saved, on a booking it then broke the whole page; an unknown one took the previous currency's rate, and a rate typed while today's was loading got replaced.
- **Fixed**: clicking through a stop's name, start or length put the old value back over a tripmate's newer one (the day colour's hex field too).
- "1 day" and "1 stop" in the trip's header; a trip over 120 days says so instead of only greying out the button.
- **Place search keeps to where you are**: the country (South Korea), or the prefecture or state in big ones (Kyoto Prefecture), with a "Search in" menu to change it, remembered per trip; one button widens a search that found nothing. The exact name comes first, bus stops and signboards last.
- **Fixed**: `npm run dev` searched only the built-in practice places, so Seoul Station couldn't be added there; it uses the live services now, like the site.
- **Fixed** (demo mode): a second tab could keep showing the old value when the "saved" message beat the data; it reads again when the data lands.
- **Pasted map links**: Naver links that name the place are looked up; sharing from a phone's map app (name, address, short link) looks up the name; a link that says neither where nor what says so, instead of being searched as if it were a name.
- **Fixed**: when the place search couldn't be reached it said "Nothing found"; it now says it isn't answering, with Try again.
- Shopping guide: Nonfiction (perfume) has its own shop and price, so "Santal Cream" isn't taken for skincare.
- **Product links on the shopping list**: paste a link (in the add box or on a thing's card) and the card shows the product's photo, name and shop, and opens its page. A shop that shares no preview keeps the link, with your own photo.
- **What a thing is for**: "Ski helmet" says it's for the ski day, what hiring costs there, and which shop is near a stop before then.
- **Shopping and packing lists are dragged into your own order** (grip, long press on a phone, or keyboard).
- **Rename, delete and rearrange wherever you typed it in**: a pencil on every thing to buy and to pack (and on a thing's card); an open compartment has rename, take out, delete and drag; days get a name (day menu); a stop's menu has Rename and Duplicate; links on a stop are added and removed; your own comments can be edited; attached files are renamed, and ask before being removed for good.
- On a narrow screen a long thing-to-buy name takes the whole line, with its buttons under it.
- Not run yet: the migrations `20261228000000_product_links.sql` and `20261228120000_edit_comments.sql` need Docker (`npx supabase db reset`, `npm run db:types`); the types were edited by hand.

## Known issues
- npm 11 blocks install scripts; @parcel/watcher, @swc/core and esbuild are left blocked and nothing needs them so far.
- The Supabase CLI suggests opting into an experimental stack; `supabase/config.jsonc` is left as generated.
- The phone layout shows the plan and map one at a time, so drops onto the map aren't possible.
- Fixture data lives in one browser's localStorage, so two demo users only "share" a trip inside the same browser; the trip file (D104) moves a trip to another one.
