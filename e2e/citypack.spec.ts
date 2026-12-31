/**
 * City packs (D123–D131): every complete city's own 3-day plan becomes a trip with its stops, its
 * fares in its own money and its country's travel guide; and nobody downloads a city they aren't in.
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { expect, type Page } from "@playwright/test";
import { SEOUL, signIn, test } from "./helpers";

const DATA = join(__dirname, "../src/city-packs/data");
const GUIDES = join(__dirname, "../src/country-guides/data");
const read = (...path: string[]) => JSON.parse(readFileSync(join(...path), "utf8"));
const has = (city: string, file: string) => existsSync(join(DATA, city, file));

const ALL = readdirSync(DATA).filter((c) => has(c, "pack.json")).sort();
/** A city counts once it has all three files (a pack alone gives fares and weather, but no plans). */
const COMPLETE = ALL.filter((c) => has(c, "places.json") && has(c, "itineraries.json"));

interface Stop { place: string; mode?: string }
const FARE_OF: Record<string, string> = { transit: "transit", drive: "taxi", cycle: "cycle" };

/** The symbol fares are written with: the app's own rule (`fmtMoney`). */
const symbol = (currency: string) =>
  new Intl.NumberFormat("en-GB", { style: "currency", currency, currencyDisplay: ["KRW", "JPY"].includes(currency) ? "narrowSymbol" : "symbol" })
    .formatToParts(1)
    .find((p) => p.type === "currency")!.value;

const day = (page: Page, n: number) => page.locator("section[id^=day-]:visible").nth(n - 1);
const sideways = (page: Page) =>
  page.evaluate(() => {
    const main = [...document.querySelectorAll<HTMLElement>("#main")].find((m) => m.offsetParent);
    return Math.max(document.documentElement.scrollWidth - innerWidth, main ? main.scrollWidth - main.clientWidth : 0);
  });

function watch(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  return errors;
}

test("there is a complete city to check", () => {
  expect(COMPLETE.length).toBeGreaterThan(0);
});

for (const city of COMPLETE) {
  test(`${city}: its 3-day plan from Explore becomes a trip with its stops, fares and travel guide`, async ({ page }) => {
    test.setTimeout(90_000);
    const pack = read(DATA, city, "pack.json");
    const places: { id: string; name: string }[] = read(DATA, city, "places.json");
    const plan = (read(DATA, city, "itineraries.json") as { days: number; plan: { stops: Stop[] }[] }[]).find((i) => i.days === 3)!;
    const first: Stop[] = plan.plan[0].stops;
    const names = first.map((s) => places.find((p) => p.id === s.place)!.name);
    const errors = watch(page);

    await page.setViewportSize({ width: 1400, height: 900 });
    await signIn(page, "Maya", "/explore");
    const card = page.locator(`[data-city-guide="${city}"]`);
    const slider = card.getByRole("slider", { name: `Days in ${pack.name}` });
    await slider.press("Home");
    await expect(slider).toHaveValue("1");
    await slider.press("ArrowRight"); // there is no 2-day plan
    await expect(slider).toHaveValue("3");
    await expect(card.getByRole("radio", { checked: true })).toHaveAccessibleName("All year");
    await expect(card.getByRole("radio", { name: "Winter" })).toBeDisabled();
    await card.getByRole("link").click();
    await expect(page).toHaveURL(new RegExp(`/guides/a2b-${city}-3-days$`));
    await expect(day(page, 1)).toContainText(names[0]);

    await page.getByRole("button", { name: "Use this guide" }).click();
    await expect(page).toHaveURL(/\/trips\/[0-9a-f-]{36}$/);
    await expect(page.locator("[data-day-chip]:visible")).toHaveCount(3);
    const rows = day(page, 1).locator("li[data-item]");
    await expect(rows).toHaveCount(names.length);
    for (const [k, name] of names.entries()) await expect(rows.nth(k).getByText(name, { exact: true }).first()).toBeVisible();

    // each leg: walking is free, a way of travelling with a fare table in the pack is priced in the
    // city's money, and one without a confirmed table shows no fare at all (D125)
    const costs = day(page, 1).locator("[data-leg-cost]");
    await expect(costs).toHaveCount(first.length - 1);
    for (const [k, s] of first.slice(0, -1).entries()) {
      const mode = s.mode ?? "transit";
      const want = mode === "walk" ? /^Free$/ : pack.fares?.[FARE_OF[mode]] ? new RegExp(`^${symbol(pack.currency).replace(/[$.]/g, "\\$&")}`) : /^$/;
      await expect(costs.nth(k), `leg ${k + 1} (${mode})`).toHaveText(want);
    }
    // the plan may only use ways the pack has no fares for: go the first leg by one it has
    const by = Object.keys(FARE_OF).find((m) => pack.fares?.[FARE_OF[m]]);
    if (by) {
      await day(page, 1).locator("[data-mode-control] select").first().selectOption(by);
      await expect(costs.first()).toHaveText(new RegExp(`^${symbol(pack.currency).replace(/[$.]/g, "\\$&")}`));
    }

    await page.getByRole("tab", { name: "Overview" }).click();
    const guide = page.locator(`[data-travel-guide="${pack.countryCode}"]:visible`);
    if (existsSync(join(GUIDES, `${pack.countryCode}.json`))) await expect(guide).toBeVisible();
    else await expect(page.locator("[data-travel-guide]:visible")).toHaveCount(0);

    // a phone: nothing scrolls sideways in the guide card, the plan or the guide page
    await page.setViewportSize({ width: 390, height: 844 });
    await expect.poll(() => sideways(page), "overview").toBe(0);
    await page.locator("#tab-itinerary:visible").click();
    await expect(day(page, 1)).toContainText(names[0]);
    await expect.poll(() => sideways(page), "itinerary").toBe(0);
    await page.goto(`/guides/a2b-${city}-3-days`);
    await expect(day(page, 1)).toContainText(names[0]);
    await expect.poll(() => sideways(page), "guide page").toBe(0);

    expect(errors).toEqual([]);
  });
}

/** Words found only in a city's own data files: plain ones, so they read the same inside a script. */
function marks(city: string): string[] {
  const plain = (s: unknown): s is string => typeof s === "string" && s.length >= 16 && /^[\w ,.-]+$/.test(s);
  const pack = read(DATA, city, "pack.json");
  const out: unknown[] = [...(pack.rush ?? []), ...(pack.normals ?? [])].map((r: { name: string }) => r.name);
  if (has(city, "places.json")) out.push(...read(DATA, city, "places.json").flatMap((p: { id: string; address: string }) => [p.id, p.address]));
  if (has(city, "itineraries.json")) out.push(...read(DATA, city, "itineraries.json").flatMap((i: { plan: { title: string }[] }) => i.plan.map((d) => d.title)));
  return [...new Set(out.filter(plain))];
}

test("home and a Seoul trip fetch no other city's data", async ({ page }) => {
  const scripts: Promise<string>[] = [];
  page.on("response", (r) => {
    if (/\/_next\/static\/.+\.js(\?|$)/.test(r.url()) && r.ok()) scripts.push(r.text().catch(() => ""));
  });
  const fetched = async () => {
    await page.waitForLoadState("networkidle");
    return (await Promise.all(scripts)).join("\n");
  };
  const others = ALL.filter((c) => c !== "seoul").flatMap((c) => marks(c).map((m) => ({ city: c, mark: m })));
  const found = (text: string) => others.filter((o) => text.includes(o.mark));

  await signIn(page, "You", "/");
  await expect(page.getByRole("link", { name: /Winter by the Han/ })).toBeVisible();
  const home = await fetched();
  expect(found(home)).toEqual([]);
  // home needs no city at all: Seoul's own pack arrives with the trip
  const seoul = marks("seoul");
  expect(seoul.length).toBeGreaterThan(0);
  expect(seoul.filter((m) => home.includes(m))).toEqual([]);

  await page.goto(SEOUL);
  await expect(page.locator("[data-leg-cost]:visible").first()).toHaveText(/₩|Free/);
  await page.getByRole("tab", { name: "Overview" }).click();
  await expect(page.locator('[data-travel-guide="KR"]:visible')).toBeVisible();
  await page.getByRole("tab", { name: "Conditions" }).click();
  const trip = await fetched();
  expect(seoul.some((m) => trip.includes(m))).toBe(true);
  expect(found(trip)).toEqual([]);
});
