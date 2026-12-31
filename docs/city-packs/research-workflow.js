export const meta = {
  name: 'city-pack-research',
  description: 'Research, check and model city packs and country guides to docs/city-packs/SPEC.md',
  phases: [
    { title: 'Research', detail: 'facts, places, shop branches and landmark models per city; country and shopping guides' },
    { title: 'Assemble', detail: 'merge places, write 1/3/5-day itineraries' },
    { title: 'Check', detail: 'a separate agent re-checks every fact, time and coordinate' },
    { title: 'Seal', detail: 'apply corrections, re-check itineraries, write check.json' },
  ],
}
const ROOT = '/Users/conradlimky/Desktop/projects/a2b'
const TODAY = '2026-12-30'
// shopping = the countries whose shopping guide (D136) is to be written: every country with a city in this run that has none yet
const { cities = [], countries = [], shopping = [], template = false } = args

const RULES = `You are one of several agents building "city packs" for A2B, a trip planner, in ${ROOT} (work there; other agents are writing other files in the same folder right now).
FIRST read ${ROOT}/docs/city-packs/SPEC.md completely: it is the contract for every file you write.
Rules that are not negotiable:
- Every fact needs a source link you opened yourself today and "checked": "${TODAY}". Prefer the operator's or government's own site. If you cannot confirm a fact on a page you actually read, write null (or leave it out of a list). NEVER fill a number, time, price or date from memory or by guessing: your memory is older than today and prices change.
- Write every sentence yourself; copy no descriptions or photos. Names, numbers, times and coordinates are facts and may be taken.
- Web access: only the built-in WebSearch and WebFetch tools (if they are not in your tool list, load them with ToolSearch "select:WebSearch,WebFetch"). If WebFetch cannot read an official page, you may fetch that one page with curl (--max-time 25, one request, no loops over a site). NEVER use Firecrawl, Exa, Parallel, Perplexity, Consensus or any other MCP search/scrape tool: they cost money. One page at a time per site; no crawling.
- If an operator's own site refuses you (403, script-only page), look for the same fact on another OFFICIAL page: the operator's PDF fare table or press release, its page in the local language, the city or transport ministry's page. A travel blog, Wikipedia or a fare-calculator site does not count for fares, holidays or opening times. If no official page can be read, the fact is null, and a 'transitNote'/'why' says so.
- Coordinates only through: node scripts/citypack/geocode.mjs "<name>" --near <lat>,<lng> [--local "<local script name>"]  (it queues, is slow on purpose and caches). If it returns null or a point that is clearly a different thing, try the official/local name once more; if still nothing, take the coordinate printed on the place's own official access page or its OpenStreetMap page and say so in the source; else drop the place.
- Never open, read or list anything under ${ROOT}/private. Do not run git commit/push, npm install, a dev server, or Blender (except through art/build-city.sh where your task says so). Write only the files your task names.
- Dates YYYY-MM-DD; times are minutes after local midnight unless the spec says HH:MM; weekdays 0 = Sunday; money as plain numbers in the city's currency. Dated things cover 2026-12-30 to 2027-12-31.
End with a short plain report: what you wrote, counts, and what you left null and why.`

const packPrompt = (c) => `${RULES}

YOUR TASK: write ${ROOT}/src/city-packs/data/${c.id}/pack.json for ${c.name} (${c.country}, code ${c.cc}), exactly in the SPEC's pack.json shape, with "landmarks": [].
${c.id === 'seoul' ? `Seoul already has data in ${ROOT}/src/city-packs/data/seoul/pack.json (moved from the old format, mostly without sources). Keep its "routes" and related keys untouched, re-confirm every other fact from an official page and add its source, fix what is wrong, null what you cannot confirm.` : ''}
Sections, each from an official page you read:
- center/radiusKm/areas/timezone/currency. Choose radiusKm so the usual day-out spots are inside but the next big city is not${c.note ? ` (${c.note})` : ''}.
- holidays: only holidays this city/state has on top of the national ones (usually none: {"dates":{}, "source":null}).
- rush: 1–4 independent sources for when trains/roads are packed on working days (transit operator's off-peak or crowding page, transport ministry survey, city traffic authority). am and pm windows in minutes.
- normals: the national weather service's climate normals for this city, all 12 months: mean daily max (hi), mean daily min (lo), days with rain (wetDays, say the threshold in "name" if it is not 1 mm), snow days where published (else null). Put the normals period in "name".
- blossomMonths: months the city's famous blossom is out, if it has one, with a source; else {"months":[], "source":null}.
- events: the days in 2026-12-30…2027-12-31 when streets and trains are packed in one part of the city (New Year, big fireworks, marathons, parades, major festivals, Songkran-type events). Only with a confirmed date for that year from the organiser or city; otherwise leave it out. Aim for 5–12.
- fares.transit: the main metro/rail operator's adult fare table as flat, bands or steps (see spec). Use the fare a visitor normally pays (IC/contactless where that is normal). null if fares are zone-based or not by distance; then add "transitNote" saying why.
- fares.taxi: the regulated standard taxi meter: flag fall and distance, per-distance step, night surcharge bands. null if unregulated/app-priced.
- fares.cycle: the city's public bike share casual price. null if none.
- lastTransit: when last trains/metros leave the centre.
- lines: the metro lines by the code/letter people see, with official names and colours (hex) if the operator publishes them; {} otherwise.
When done run: node scripts/citypack/check.mjs ${c.id} --draft --blanks   and fix every ✗ that is about pack.json.`

const KINDS_A = 'sights, outdoor places and activities (kinds "sight", "outdoor", "activity"): at least 34 in total — about 20 sights (landmarks, museums, temples/churches/shrines, viewpoints, neighbourhoods worth a walk), 8 outdoor (parks, gardens, beaches, hikes), 6 activities (theme parks, aquariums, baths/onsen/spas, shows, cooking classes with a fixed venue)'
const KINDS_B = 'food, cafés, shopping and nightlife (kinds "food", "cafe", "shop", "night"): at least 30 in total — about 13 food (named restaurants, food halls, markets and street-food streets that locals and visitors really go to, across budgets, including cheap ones a student would use), 5 cafés, 8 shops/markets/malls/shopping streets, 4 night (night markets, bar streets, observation decks open late, live music)'
const placesPrompt = (c, half) => `${RULES}

YOUR TASK: write ${ROOT}/src/city-packs/data/${c.id}/places.${half}.json — a JSON array of places in ${c.name} in the SPEC's places.json shape. Your half is ${half === 'a' ? KINDS_A : KINDS_B}. Another agent is doing the other kinds; do not include them.
The city centre for --near is about ${c.lat},${c.lng}; keep every place within about ${c.km ?? 40} km of it.
For each place: name in Latin letters + local script; area; coordinates via geocode.mjs (required); a short address in your own words; opening hours from the place's own site (per weekday; null if you cannot confirm; "hoursNote" for last entry / closed-day rules, ≤ 60 characters); usual visit minutes (your judgement, it is not a sourced fact); cost for one adult from the official page (0 if free; null if not confirmed; for food only if the place's own menu or site gives prices — then a typical spend for one, with "note"); indoor true/false; the official website; sources listing what each confirms ("for").
No two places within 60 m of each other. Pick what a Singapore-based student on a first or second visit would actually go to, spread across the city's areas, not only the top ten. Work steadily: batch your geocode calls a few at a time, and do not spend more than a couple of fetches on one place — null and move on.
Before finishing, validate your file is JSON (node -e "JSON.parse(require('fs').readFileSync('src/city-packs/data/${c.id}/places.${half}.json','utf8')).length").`

const artPrompt = (c) => `You are building the 3D landmarks for ${c.name} in A2B's mini city, in ${ROOT} (other agents are writing other files there right now).
Read first: ${ROOT}/tmp/citypacks/map/4.md (sections 3, 4 and 5: sizes, helper costs, conventions, budgets, the template), ${ROOT}/art/kit.py and ${ROOT}/art/city.py (how Seoul's toy buildings are made: same style — chunky, friendly, flat colours, lit windows as one mesh, no textures).
${template ? `You are the FIRST city, so also do this once: (1) in art/city.py put the final "reset()" and "ship(...)" lines under "if __name__ == '__main__':" so other scripts can import its helpers without rebuilding city.glb (do NOT rebuild city.glb; check with git status that public/models/city.glb is unchanged). (2) Add a way to SEE a build: extend art/build-city.sh so that "sh art/build-city.sh ${c.id} --preview" also renders, inside the same lock and in the same Blender run or a second one, a contact sheet PNG of every part (each on a plain ground, three-quarter view from the front (-Y) and slightly above, vertex colours visible) to tmp/citypacks/preview/${c.id}.png, about 1600 px wide; use whichever render engine works headless on this Mac (try Workbench, then Cycles with few samples). Then look at the PNG with the Read tool. Keep both scripts short.` : `To see your models: "sh art/build-city.sh ${c.id} --preview" builds and writes tmp/citypacks/preview/${c.id}.png; look at it with the Read tool and improve until each landmark is recognisable.`}
YOUR TASK:
1. Choose 5 to 8 landmarks of ${c.name} that a visitor would recognise from the skyline or a postcard and would actually put in an itinerary (they must be visitable places). Original models only: model them yourself from your knowledge of their shape; do not download or trace anything; no logos or text.
2. Write ${ROOT}/art/cities/${c.id}.py following the template in 4.md §5 (import city's helpers, one function per landmark, camelCase unique part names, origin at the centre of the ground, front faces -Y, height ≤ 4.6, footprint normally ≤ 2.3 across, thin base).
3. Build ONLY with: sh art/build-city.sh ${c.id} --preview   (it queues behind other cities' builds; never start Blender yourself). Budget: file ≤ 200 KB (aim 120–160), ≤ 4,000 triangles per part, ≤ 20,000 in all. The SHIP line prints sizes; iterate until inside the budget and it looks right. At most 6 builds.
4. Write ${ROOT}/src/city-packs/data/${c.id}/landmarks.json: an array of { "match": "<regex source, case-insensitive, matching the place's English names and common variants, with \\\\b around short words>", "part": "<part name>", "room": <half the ground it needs, largest reach from origin in x or z plus 0.2, minimum 1.15>, "name": "<the place's usual English name>" } — one per part, most specific first.
Do not edit anything under src/ except that one file, never touch public/models/city.glb, never open ${ROOT}/private, no git commits, no installs.
Report: the landmarks, file size in KB, triangles, and anything that does not look right yet.`

const assemblePrompt = (c) => `${RULES}

YOUR TASK for ${c.name} (${c.id}), in ${ROOT}/src/city-packs/data/${c.id}/:
1. Merge places.a.json and places.b.json into places.json (one array, sights first). Remove duplicates and anything that breaks the spec; if two places are within 60 m keep the better known. You need at least 60 valid places: if you are short, research and add more yourself under the same rules. Then delete the two part files.
2. If landmarks.json exists: put its array into pack.json as "landmarks" (keep the rest of pack.json exactly as it is), make sure every landmark's regex matches the name of a place in places.json (add the missing landmark as a place, researched properly, or adjust the regex if it is only a spelling difference), then delete landmarks.json. If pack.json does not exist yet, wait a minute and look again (up to 10 minutes); if landmarks.json does not exist yet, leave "landmarks" as it is.
3. Write itineraries.json: exactly three plans, 1, 3 and 5 days, in the SPEC's shape, built only from place ids in places.json. Good days: grouped by area, 4–7 stops, a sensible lunch and dinner stop, the headline sights in the 1-day plan, day trips or slower days only in the 5-day plan; start around 09:00, end by about 21:30; "mode" is how to get to the NEXT stop. Each stop must be inside its opening hours and leave enough time to reach the next: the checker computes this. A longer plan may reuse the shorter plan's days. Set "avoidStart" to the weekdays the plan cannot start on because something is closed (at most 3; otherwise swap stops).
4. Run: node scripts/citypack/check.mjs ${c.id} --blanks   and fix until it prints OK (without --draft).`

const checkPackPrompt = (c) => `${RULES}

YOU ARE THE CHECKER, a different agent from the one who researched this. Do not trust its sources: for each fact open the official page yourself (find it yourself if the given link is weak, dead or not official).
YOUR TASK: re-check every fact in ${ROOT}/src/city-packs/data/${c.id}/pack.json for ${c.name}: each fare number and band (transit, taxi incl. night surcharge hours, bike), each rush window, the 12 months of normals (compare at least hi and lo for every month against the weather service's table), blossom months, every event's date/time/place for the right year, last trains, line names/colours, the shop branches in shops.json beside it (each chain really has a shop there; use "file": "shops.json" for these), the centre and radius (is anything important outside? does it swallow another big city?), and any local holidays.
Do NOT edit pack.json. Write ${ROOT}/src/city-packs/data/${c.id}/check.pack.json: { "corrected": [ { "file": "pack.json", "id": "<json path, e.g. fares.taxi.bands[0].flag>", "field": "<short name>", "was": <old>, "now": <new>, "source": "<url>" } ], "blanked": [ { "file": "pack.json", "field": "<json path>", "why": "<why it cannot be confirmed>" } ], "confirmed": <how many facts you confirmed unchanged>, "notes": "<anything the next agent must know>" }.
"blanked" is for facts you could not confirm on any official page (they will be set to null) — be strict: a fact only stays if you saw it.`

const checkPlacesPrompt = (c, part) => `${RULES}

YOU ARE THE CHECKER, a different agent from the one who researched this. Do not trust its sources: open each place's official page yourself.
YOUR TASK: re-check the ${part === 1 ? 'FIRST half (indexes 0 to floor(n/2)-1)' : 'SECOND half (indexes floor(n/2) to n-1)'} of the array in ${ROOT}/src/city-packs/data/${c.id}/places.json (${c.name}). For each place:
- hours: every weekday's opening and closing time and closed days against the official page (also seasonal rules that apply in 2027: put the rule in hoursNote if it differs by season);
- cost: the adult price;
- coordinates: run node scripts/citypack/geocode.mjs "<name>" --near ${c.lat},${c.lng} --local "<local>" and compare; more than 300 m apart must be looked at by hand (official access page, OpenStreetMap) and either corrected or explained in "notes"; also check the place is really in the stated area and still open (not permanently closed or moved);
- kind and indoor are sensible.
Do NOT edit places.json. Write ${ROOT}/src/city-packs/data/${c.id}/check.places${part}.json: { "corrected": [ { "file": "places.json", "id": "<place id>", "field": "hours|hoursNote|cost|lat,lng|kind|name|…", "was": <old>, "now": <new value in the spec's shape>, "source": "<url>" } ], "blanked": [ { "file": "places.json", "id": "<place id>", "field": "hours|cost", "why": "…" } ], "removed": [ { "id": "<place id>", "why": "closed for good / cannot be located / …" } ], "confirmed": <number of facts confirmed unchanged>, "notes": "" }.
Be strict: hours or a price you could not see on an official page today are "blanked". Do not spend more than three fetches on one place.`

const sealPrompt = (c) => `${RULES}

YOUR TASK for ${c.name} (${c.id}), in ${ROOT}/src/city-packs/data/${c.id}/: the checkers have written check.pack.json, check.places1.json and check.places2.json (any that is missing means that checker failed: say so in your report and carry on).
1. Apply every "corrected" entry to pack.json / places.json / shops.json (keep the data in the spec's shape; add the checker's source to that fact's sources with checked ${TODAY}), set every "blanked" fact to null (remove a blanked event from the list), and remove "removed" places. If places.json then has fewer than 60 places, research and add replacements under the rules (these new ones you must verify carefully yourself).
2. Re-run node scripts/citypack/check.mjs ${c.id} --blanks and repair itineraries.json so every plan is still possible (changed hours, removed places); set "checked" to ${TODAY}.
3. Write check.json exactly as the spec says: { "city": "${c.id}", "checked": "${TODAY}", "corrected": [...all three lists joined...], "blanked": [...joined, plus removed places as { "file": "places.json", "field": "<id>", "why": … }], "confirmed": <sum> }. Then delete check.pack.json, check.places1.json, check.places2.json.
4. The final command must print OK: node scripts/citypack/check.mjs ${c.id} --blanks
Report as JSON-like lines: places=<n> corrected=<n> blanked=<n> blanks=<n from the checker script> ok=<true|false>, then anything worth knowing.`

const guidePrompt = (g) => `${RULES}

YOUR TASK: write ${ROOT}/src/country-guides/data/${g.cc}.json, the travel guide for ${g.name}, exactly in the SPEC's "Country guide" shape.
- holidays: the national public holidays from 2026-12-30 to 2027-12-31 from the government's own list (include substitute/observed days as their own dates). If the 2027 list is not published officially yet, include only what is fixed by law and confirmed, and say so in your report.
- apps: 12–25 apps and websites that people who LIVE there actually use day to day and that are useful to a visitor: maps and navigation, public transport and train booking, taxi/ride-hailing, food delivery and restaurant booking/reviews, payments and transit cards, messaging, translation, tickets/attractions, shopping, weather and disaster alerts, eSIM/mobile. Local favourites first (the way Naver Map, KakaoMap and Kakao T are for Korea); worldwide apps only where they really are what people there use. For each: the maker's own page as url, what it is for, "does" in ≤ 6 words of your own, and whether it has an English version, takes cards issued abroad, and works with a foreign phone number — true/false only if a page from the maker (help centre, store listing) says so, else null.
- essentials: emergency numbers; plug types, volts and Hz; entry rule for a Singapore passport holder on a short tourist visit (from that country's immigration/foreign ministry or Singapore's MFA; include any required online arrival card in the value); how people pay; tipping; tap water; SIM/eSIM; which side of the road; the transit card; the visitor tax refund rule. Each value ≤ 60 characters, each with its source; null when not confirmed.
- mapApp: "kakao" for South Korea, "amap" for mainland China, otherwise "google" (use "naver" only if told).
Run: node scripts/citypack/check.mjs --country ${g.cc} --blanks   and fix until OK.`

const guideCheckPrompt = (g) => `${RULES}

YOU ARE THE CHECKER, a different agent from the researcher. Re-check ${ROOT}/src/country-guides/data/${g.cc}.json (${g.name}) against official pages you open yourself: every holiday date for the right year, every emergency number, plugs/voltage, the entry rule for Singapore passport holders, tax refund, driving side, and for each app that its url is the maker's real page, that it still exists, and each true/false claim (set to null what no maker page confirms). Remove an app that is discontinued or not really used there; you may add an obviously missing essential local app (researched properly).
You MAY edit the file directly (you are the only one writing it now). Also write ${ROOT}/src/country-guides/checks/${g.cc}.json: { "country": "${g.cc}", "checked": "${TODAY}", "corrected": [ { "field": "…", "was": …, "now": …, "source": "…" } ], "blanked": [ { "field": "…", "why": "…" } ], "confirmed": <n> }.
Finish with node scripts/citypack/check.mjs --country ${g.cc} --blanks printing OK. Report corrected=<n> blanked=<n> ok=<true|false>.`

const shoppingPrompt = (g) => `${RULES}

YOUR TASK: write ${ROOT}/src/country-guides/shopping/${g.cc}.json, the shopping guide for ${g.name}, exactly in the SPEC's "Shopping guide" shape (at least 25 entries).
- Shops: the chains and markets visitors and locals really use for each kind of thing, each with its own page as source.
- Prices: only from a page you read today that shows them. No page, no price: null. Do NOT estimate, and do not carry over the ranges in ${ROOT}/src/providers/shopping/guide.ts, which are mostly estimates (its shops, trigger words and sourced prices are a starting point for KR and JP; re-check them).
- Deals, refund and hire (ski, hiking, traditional dress and the like, at named places): sourced, or left out.
- Test your "match" patterns on ten ordinary product names each way: what should match does, and things like "slippers" don't match "lip".
Finish by validating the file is JSON. Report entries=<n> priced=<n> null=<n>.`

const shoppingCheckPrompt = (g) => `${RULES}

YOU ARE THE CHECKER, a different agent from the researcher. Re-check ${ROOT}/src/country-guides/shopping/${g.cc}.json (${g.name}) against pages you open yourself: every price range, shop, deal, hire price and the refund rule (it must agree with ${ROOT}/src/country-guides/data/${g.cc}.json). Set to null any price you could not see on a page; remove a shop that has closed or doesn't sell the thing.
You MAY edit the file directly. Also write ${ROOT}/src/country-guides/checks/${g.cc}.shopping.json in the same shape as the country guide's check file. Report corrected=<n> blanked=<n> priced=<n>.`

const shopsPrompt = (c) => `${RULES}

YOUR TASK: write ${ROOT}/src/city-packs/data/${c.id}/shops.json for ${c.name}: branches of the shops named in ${ROOT}/src/country-guides/shopping/${c.cc}.json, in the shape of ${ROOT}/src/city-packs/data/seoul/shops.json. Use each shop's exact "name". Coordinates only through geocode.mjs (--near ${c.lat},${c.lng}); up to 8 branches a chain, in the areas visitors go to; leave out a chain with none in the city. If the country has no shopping guide, write nothing and say so.`

// a city's branches need its country's shopping guide first
const shoppingRun = async (g) => {
  await agent(shoppingPrompt(g), { label: `shopping:${g.cc}`, phase: 'Research' })
  const report = await agent(shoppingCheckPrompt(g), { label: `check-shopping:${g.cc}`, phase: 'Check' })
  return { shopping: g.cc, report }
}
const shoppingDone = new Map(shopping.map((g) => [g.cc, shoppingRun(g).catch((e) => ({ shopping: g.cc, report: `failed: ${e.message}` }))]))

const cityRun = async (c) => {
  await parallel([
    () => agent(packPrompt(c), { label: `facts:${c.id}`, phase: 'Research' }),
    () => agent(placesPrompt(c, 'a'), { label: `places-a:${c.id}`, phase: 'Research' }),
    () => agent(placesPrompt(c, 'b'), { label: `places-b:${c.id}`, phase: 'Research' }),
    async () => {
      await shoppingDone.get(c.cc)
      return agent(shopsPrompt(c), { label: `shops:${c.id}`, phase: 'Research' })
    },
    ...(c.art === false ? [] : [() => agent(artPrompt(c), { label: `art:${c.id}`, phase: 'Research' })]),
  ])
  await agent(assemblePrompt(c), { label: `assemble:${c.id}`, phase: 'Assemble' })
  await parallel([
    () => agent(checkPackPrompt(c), { label: `check-facts:${c.id}`, phase: 'Check' }),
    () => agent(checkPlacesPrompt(c, 1), { label: `check-places1:${c.id}`, phase: 'Check' }),
    () => agent(checkPlacesPrompt(c, 2), { label: `check-places2:${c.id}`, phase: 'Check' }),
  ])
  const report = await agent(sealPrompt(c), { label: `seal:${c.id}`, phase: 'Seal' })
  return { city: c.id, report }
}
const guideRun = async (g) => {
  await agent(guidePrompt(g), { label: `guide:${g.cc}`, phase: 'Research' })
  const report = await agent(guideCheckPrompt(g), { label: `check-guide:${g.cc}`, phase: 'Check' })
  return { country: g.cc, report }
}
const out = await parallel([...cities.map((c) => () => cityRun(c)), ...countries.map((g) => () => guideRun(g)), ...[...shoppingDone.values()].map((p) => () => p)])
return out
