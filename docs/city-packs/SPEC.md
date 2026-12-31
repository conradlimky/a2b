# City packs, country guides and shopping guides: data contract (D123–D131, D136)

This is what every research, checking, art and code agent works to. If something here is wrong, fix this file in the same commit. Reader maps of the code as it stood before this work are in `tmp/citypacks/map/*.md` (not tracked).

## Rules for facts
- Every fact has a `source`: `{ "url": "https://…", "checked": "YYYY-MM-DD" }`. `checked` is the day someone opened that page and saw the fact there.
- Prefer the operator's or government's own site. A newspaper or a guide site only when no official page states it; never a forum.
- **A fact that can't be confirmed is `null` (or left out of a list). Never guess, never fill from memory.** Arithmetic on confirmed figures is fine.
- Write every sentence yourself. No copied descriptions, no photos, no logos. Names, numbers, times and coordinates are facts and can be taken.
- Look things up politely: built-in web search and fetch only (no paid or per-call search tools, no Firecrawl, Exa or Parallel), one page at a time per site, no crawling. Coordinates only through `node scripts/citypack/geocode.mjs` (it waits its turn and keeps answers).
- Nothing from `private/` is read or copied, ever.
- Names are in Latin letters (`name`), with the local script in `local`. Money is in the city's currency, as numbers. Times of day are minutes after local midnight unless stated. Dates are `YYYY-MM-DD`. Weekdays: 0 = Sunday.
- Period covered for dated things (holidays, events): 2026-12-30 to 2027-12-31.

## Files
```
src/city-packs/data/<city>/pack.json          facts about the city
src/city-packs/data/<city>/places.json        60+ places
src/city-packs/data/<city>/itineraries.json   1, 3 and 5 days
src/city-packs/data/<city>/check.json         what the checker changed (see below)
src/city-packs/data/<city>/shops.json         { source, branches: { "<shop name>": [[lat, lng], …] } }, the shops named in the country's shopping guide (D136)
src/country-guides/data/<CC>.json             holidays, local apps, essentials (CC = ISO code, upper case)
src/country-guides/shopping/<CC>.json         shopping guide: shops, prices, tips, refund, hire (D136; planned, no file or loader yet)
art/cities/<city>.py → public/models/cities/<city>.glb   5–8 landmarks
```
`<city>` is the id in `src/lib/cities.ts` (lower case, no spaces: `tokyo`, `hongkong`, `kualalumpur`).
Check a city's files with `node scripts/citypack/check.mjs <city>` and a country's with `node scripts/citypack/check.mjs --country <CC>`. Both must print `OK`.

## pack.json
```jsonc
{
  "id": "tokyo", "name": "Tokyo", "countryCode": "JP",
  "center": { "lat": 35.6812, "lng": 139.7671 },   // where visitors spend their time, not the geographic middle
  "radiusKm": 40,                                    // covers the city and its usual day-out spots, without reaching the next pack's city
  "timezone": "Asia/Tokyo", "currency": "JPY",
  "areas": ["Tokyo"],                                // what OpenStreetMap calls the state/prefecture/city here, for regional search
  "checked": "2026-12-30",

  // only holidays this city has on top of its country's (state or city holidays); usually {}
  "holidays": { "dates": {}, "source": null },

  // when trains and roads are packed on working days; 1–4 independent sources, official first
  "rush": [ { "key": "metro", "short": "Tokyo Metro", "name": "Tokyo Metro, off-peak travel page", "am": [450, 570], "pm": [1050, 1170], "source": { "url": "…", "checked": "…" } } ],

  // monthly averages; first entry is the national weather service, all 12 months. A second source only if it is independent.
  "normals": [ { "key": "jma", "short": "JMA", "name": "Japan Meteorological Agency 1991–2020 normals, Tokyo", "source": {…},
                 "months": { "1": { "hi": 9.8, "lo": 1.2, "wetDays": 4.5, "snowDays": 2.8 }, "2": {…} /* … "12" */ } } ],
  // hi/lo = mean daily maximum/minimum °C. wetDays = days with ≥1 mm (say in "name" if the source uses another threshold). snowDays null where the source has none.

  "blossomMonths": { "months": [3, 4], "source": {…} },   // months cherry (or the city's famous) blossom is out; { "months": [], "source": null } if none

  // things that fill streets and trains on one day: New Year countdowns, big fireworks, marathons, parades, festivals
  "events": [ { "date": "2026-12-31", "from": 1320, "to": 1500, "lat": 35.6595, "lng": 139.7005, "radiusKm": 2,
                "title": "…", "short": "≤ 3 words", "detail": "one sentence, ours", "sources": [ { "url": "…", "checked": "…", "says": "what this page confirms" } ] } ],

  "fares": {
    // adult, the usual way a visitor pays (IC/contactless card where that's the norm)
    "transit": {
      "operator": "Tokyo Metro", "payment": "IC card",
      "table": { "kind": "bands", "bands": [[6, 178], [11, 209], [19, 252], [27, 293], [40, 324]] },
      // kinds: {"kind":"flat","fare":2.9}
      //        {"kind":"bands","bands":[[kmUpTo, fare],…]}            last band also covers anything longer
      //        {"kind":"steps","base":1550,"baseKm":10,"steps":[{"toKm":50,"everyKm":5,"add":100},{"toKm":null,"everyKm":8,"add":100}]}
      "note": "one sentence, ours, saying what this covers and what it doesn't (other operators, zones, caps)",
      "source": {…}
    },   // or null when fares aren't by distance and no single flat fare exists; say why in "transitNote"
    "taxi": {
      "operator": "Tokyo 23 wards, standard taxi", "round": 100,
      // each band: the meter in force from..to (minutes; to < from wraps past midnight). Together they cover the whole day.
      // a band is either a full meter {flag, flagM, stepM, step} or {"pct": 20} = the first band's meter plus 20%
      "bands": [ { "label": "day", "from": 300, "to": 1320, "flag": 500, "flagM": 1096, "stepM": 255, "step": 100 }, { "label": "night", "from": 1320, "to": 300, "pct": 20 } ],
      "note": "…", "source": {…}
    },   // or null
    "cycle": { "name": "Docomo Bike Share", "firstMinutes": 30, "firstFee": 165, "everyMinutes": 30, "fee": 165, "note": "…", "source": {…} }   // or null
  },

  "lastTransit": { "minutes": 1440, "note": "…", "source": {…} },   // when the last trains start leaving the centre; may pass 1440; or null
  "lines": { "G": { "name": "Ginza Line", "colour": "#FF9500" } },  // metro lines by the code people see; {} if not looked up
  "landmarks": [],                                                   // filled in by the 3D stage: { "match": "regex, case-insensitive", "part": "skytree", "room": 1.3, "name": "Tokyo Skytree" }

  // optional, only where someone looked up real door-to-door transit routes (Seoul has 64); leave all three out otherwise
  "routesFrom": "Kakao Map",                                         // the app they were read from
  "routesChecked": "6 Dec 2026",                                     // when, as shown next to a route
  "routes": { "37.449,126.451>37.535,127.067": [103, 17000, 71.5, 0, [["w", 4, 233], ["b", "6013", "from stop", "to stop", 90, 4]]] }
  // key = routeKey(from, to) (3 decimals); value = [minutes, fare, km, changes, steps]; a step is
  // ["w", minutes, metres] walk · ["s" | "b", line, from, to, minutes, stops] subway | bus · ["x", label, from, to, minutes] intercity coach, ["x", label, from, to, minutes, "train"] intercity train · ["h", minutes, text] hike
}
```

## places.json
An array of at least 60 places a visitor would really go to, spread over kinds: about 20 sights, 12 food, 5 cafés, 7 shops or markets, 7 outdoor, 5 activities, 4 night. Food and cafés are named places with their own official page or listing, not "a ramen shop".
```jsonc
{
  "id": "senso-ji",            // slug, unique in the city, never renamed later
  "name": "Senso-ji", "local": "浅草寺",
  "kind": "sight",             // sight | food | cafe | shop | outdoor | activity | night | event
  "area": "Asakusa",
  "lat": 35.7148, "lng": 139.7967,           // the entrance or the thing itself, 4+ decimals, WGS-84 (China too: not GCJ-02)
  "address": "Asakusa, Taito City, Tokyo",   // short, ours
  "hours": [ [[0,1,2,3,4,5,6], 360, 1020] ], // [weekdays, open, close]; close may pass 1440; open all day = [days, 0, 1440]; null = not confirmed
  "hoursNote": "Main hall; grounds always open",   // optional, ≤ 60 characters: last entry, seasonal change, closed-day rule
  "minutes": 60,               // usual visit
  "cost": { "amount": 0 },     // one adult; 0 = free; { "amount": 2100, "note": "Main deck" }; null = not confirmed. Food: typical spend for one, only if a source gives it
  "indoor": false,
  "website": "https://www.senso-ji.jp/",
  "sources": [ { "url": "…", "checked": "…", "for": ["hours", "cost", "place"] } ]   // every non-null hours and cost needs a source that lists it in "for"
}
```
Two places may not be within 60 m of each other (the app would treat them as one). All inside `radiusKm` of the centre.

## itineraries.json
An array of exactly three: `days` 1, 3 and 5.
```jsonc
{
  "days": 3, "title": "3 days in Tokyo", "summary": "≤ 300 characters, ours",
  "checked": "2026-12-30",
  "avoidStart": [1],          // weekdays the plan can't start on because a stop would be closed; [] if any day works
  "plan": [ { "title": "Asakusa and Ueno", "stops": [ { "place": "senso-ji", "start": "09:00", "minutes": 60, "mode": "transit", "note": "" } ] } ]
  // place = an id from places.json. mode = how to get to the NEXT stop: walk | transit | drive | cycle. 4–7 stops a day, with a meal.
}
```
A plan must be possible: each stop inside its opening hours for every allowed start weekday, and `start + minutes + travel time ≤ next start`, where travel time is what the app's `usualMinutes(mode, km)` gives (the checker script prints it).

## Country guide: `src/country-guides/data/<CC>.json`
```jsonc
{
  "code": "JP", "name": "Japan", "checked": "2026-12-30",
  "mapApp": "google",   // google | kakao | naver | amap: what directions links should open
  "holidays": { "dates": { "2027-01-01": "New Year's Day" }, "source": {…} },   // national public holidays, 2026-12-30 to 2027-12-31, from the government's list
  // what people who live there use, and what a visitor can actually sign up for
  "apps": [ {
    "name": "GO", "local": "ゴー",
    "for": "taxi",       // maps | transit | taxi | food | pay | chat | translate | stay | tickets | shop | weather | safety | sim | other
    "does": "Hail and pay for taxis",          // ≤ 6 words, ours
    "url": "https://go.goinc.jp/",             // the maker's own page
    "english": true, "foreignCard": true, "foreignNumber": true,   // true | false | null (not confirmed): has an English version, takes cards issued abroad, works with a foreign phone number
    "source": {…}
  } ],
  "essentials": {
    "emergency": [ { "label": "Police", "number": "110", "source": {…} } ],
    "plugs": { "types": ["A", "B"], "volts": 100, "hz": "50/60", "source": {…} },
    "entry": { "value": "Visa-free, 90 days", "source": {…} },          // for a Singapore passport, from that country's immigration or foreign ministry; null if not confirmed
    "payment": { "value": "Cards in cities, cash at small shops", "source": {…} },
    "tipping": { "value": "Not expected", "source": {…} },
    "water": { "value": "Tap water is safe", "source": {…} },
    "sim": { "value": "eSIM or airport SIM; passport needed", "source": {…} },
    "driving": { "value": "Left", "source": {…} },
    "transitCard": { "value": "Suica or PASMO; phone wallet works", "source": {…} },
    "taxFree": { "value": "…", "source": {…} }                           // visitor tax refund rule, or null
  }
}
```
Each `value` is ≤ 60 characters. 12–25 apps per country, the ones locals really use first; include the worldwide ones (Google Maps, Grab, Uber) only where they are what people there use.

## Shopping guide: `src/country-guides/shopping/<CC>.json` (D136)
Every country we add, now or later, gets one, and every city gets its `shops.json`. Until the first is written, Korea and Japan live in `src/providers/shopping/guide.ts`, where 40 of the 47 price ranges are estimates without a source.
```jsonc
{
  "code": "JP", "currency": "JPY", "checked": "2026-12-30",
  "refund": { "min": 5000, "how": ["≤ 2 short lines, ours"], "source": {…} },   // or null; must agree with the country guide's taxFree
  "shops": { "donki": { "name": "Don Quijote", "local": "ドン・キホーテ", "source": {…} } },   // the chain's own page
  "entries": [ {
    "id": "sheet-mask",
    "match": "sheet ?masks?|face ?masks?",   // regex source, read from the start of a word, case ignored; end with \\b when needed
    "shops": ["donki"],                       // 1–3 ids from "shops" that really sell it
    "price": { "low": 300, "high": 1800, "per": "a pack", "source": {…} },   // null without a page that shows it: NEVER an estimate
    "deals": [ { "text": "≤ 80 characters, ours", "source": {…} } ]
  } ],
  "hire": [ { "match": "konjiam", "notes": ["…"], "price": { "amount": 55000, "per": "6 h: …", "source": {…} }, "source": {…} } ]
}
```
At least 25 entries: beauty, medicine, clothes and shoes, outdoor and winter gear (where people go for it), snacks and drinks, electronics, stationery, souvenirs, and what that country is known for. The first entry that matches wins, so the narrow ones go first. A price is what shops there charge today, from the shop's or maker's own page, else a dated price survey or article.
A city's `shops.json` gives branches (OpenStreetMap, through `geocode.mjs`) of the shops in its country's guide, near where visitors go; it needn't have every branch, so the app never says "nearest".

## check.json (written by the checker, never by the researcher)
```jsonc
{ "city": "tokyo", "checked": "2026-12-30",
  "corrected": [ { "file": "places.json", "id": "senso-ji", "field": "hours", "was": "…", "now": "…", "source": "https://…" } ],
  "blanked":   [ { "file": "pack.json", "field": "fares.cycle", "why": "official page gives no per-minute price" } ],
  "confirmed": 143 }
```
The checker opens each fare, holiday, opening time and price again on its own, from the official page, without trusting the researcher's source. Coordinates are compared with `geocode.mjs`: more than 300 m off is looked at by hand and corrected or explained.

## 3D landmarks
5–8 landmarks a visitor would recognise from the skyline or a postcard, modelled from scratch with `art/kit.py` in the Seoul city's toy style: see `tmp/citypacks/map/4.md` §3–§5 for helpers, sizes and budgets. One file per city, at most 200 KB and 20,000 triangles, each part at most 4,000. Build only through `sh art/build-city.sh <city>` (one Blender job at a time; it waits its turn). Each landmark gets a line in the pack's `landmarks`.
