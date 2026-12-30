/** The 3D scenes on a real graphics chip: they load, answer to clicks, and don't report errors. */
import { expect, type Page } from "@playwright/test";
import { JAPAN, SEOUL, signIn, test } from "./helpers";

test("belt to case to section, clicking the things themselves", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await signIn(page, "You", "/");
  await expect(page.locator("[data-belt=ready]")).toBeAttached();
  await page.getByRole("link", { name: /Winter by the Han/ }).click();
  await expect(page.locator("[data-case=open]")).toBeVisible();
  // the wallet lies just above its label
  const label = (await page.getByRole("button", { name: "Budget" }).boundingBox())!;
  await page.mouse.click(label.x + label.width / 2, label.y - 14);
  await expect(page.getByRole("tab", { name: "Budget", exact: true })).toHaveAttribute("aria-selected", "true");
  expect(errors).toEqual([]);
});

test("the mini city shares hover, days and the street map with the plan", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await signIn(page, "You", SEOUL);
  await expect(page.locator("[data-city=ready]")).toBeVisible({ timeout: 15_000 });
  await expect(page.locator("[data-map-pin]").first()).toBeAttached();
  // pointing at a row names its building
  await page.locator("li[data-item]", { hasText: "Lamb Skewer Street" }).first().hover();
  await expect(page.locator("[data-city-tip]")).toContainText("Lamb Skewer Street");
  // opening a stop takes the map to its day; the address list covers the whole map
  await expect(page.locator("[data-city]")).toHaveAttribute("data-day", "");
  const stop = page.locator("li[data-item]", { hasText: "Lamb Skewer Street" }).first();
  await stop.getByRole("button", { name: /^Lamb Skewer Street/ }).click();
  await page.keyboard.press("Escape");
  await expect(page.locator("[data-city]")).toHaveAttribute("data-day", "1");
  await page.getByRole("button", { name: "Addresses" }).click();
  await expect(page.getByRole("button", { name: "Street map" })).toBeHidden();
  await page.locator("[data-addresses]").getByRole("button", { name: "Close" }).click();
  // hiding a day takes its pins away
  const day1 = page.locator("[data-map-pin]").filter({ hasText: "Lamb Skewer Street" });
  await expect(day1).toHaveCount(1);
  await page.getByRole("group", { name: "Map legend" }).getByRole("button", { name: "Day 1", exact: true }).click();
  await expect(day1).toHaveCount(0);
  await page.getByRole("button", { name: "Street map" }).click();
  await expect(page.locator(".maplibregl-canvas")).toBeVisible();
  await page.getByRole("button", { name: "City", exact: true }).click();
  await expect(page.locator("[data-city=ready]")).toBeVisible();
  expect(errors).toEqual([]);
});

test("a thing dragged from the floor lands in the cube it's dropped on", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await signIn(page, "Maya", JAPAN);
  await page.getByRole("tab", { name: "Packing" }).click();
  await expect(page.locator("[data-pack-scene=ready]")).toBeVisible();
  await page.waitForTimeout(1500); // the lid opens and everything settles
  const bag = (await page.locator('[data-slot="hand"]').boundingBox())!;
  const c = (await page.locator('[data-slot="C"]').boundingBox())!;
  const before = await page.locator('section[aria-labelledby="to-pack"] li').count();
  // the first thing lies just right of the hand luggage
  await page.mouse.move(bag.x + bag.width + 80, bag.y - 45);
  await page.mouse.down();
  await page.mouse.move(c.x + 60, c.y - 60, { steps: 12 });
  await page.mouse.up();
  await expect(page.locator('[data-slot-list="C"] li')).toHaveCount(1);
  await expect(page.locator('section[aria-labelledby="to-pack"] li')).toHaveCount(before - 1);
  expect(errors).toEqual([]);
});

test("things drop into the 3D cart and open when tapped", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await signIn(page, "Maya", JAPAN);
  await page.getByRole("tab", { name: "Shopping" }).click();
  await expect(page.locator("[data-cart-scene=ready]")).toBeVisible();
  await page.getByLabel("Add something to buy").fill("Umbrella");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(2500);
  const box = (await page.locator("[data-cart-scene]").boundingBox())!;
  // alone in the cart, so it lies in the middle of the basket
  await expect(async () => {
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2 - 10);
    await expect(page.locator("[data-item-card]")).toBeVisible({ timeout: 500 });
  }).toPass({ timeout: 4000 });
  expect(errors).toEqual([]);
});

test("the belt still has its cases after coming back from a trip", async ({ page }) => {
  await signIn(page, "You", "/");
  await expect(page.locator("[data-belt=ready]:visible")).toBeVisible();
  await page.getByRole("link", { name: /Winter by the Han/ }).click();
  await expect(page.locator("[data-case=open]")).toBeVisible();
  await page.goBack();
  await expect(page.locator("[data-belt=ready]:visible")).toBeVisible();
  await expect(page.locator("[data-trips]:visible")).toHaveCSS("opacity", "1");
});

test("a thing beyond what the cart draws still shows when it's opened", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await signIn(page, "Maya", JAPAN);
  await page.getByRole("tab", { name: "Shopping" }).click();
  await expect(page.locator("[data-cart-scene=ready]")).toBeVisible();
  const add = page.getByLabel("Add something to buy");
  for (let i = 1; i <= 32; i++) {
    await add.fill(`Umbrella ${i}`);
    await page.keyboard.press("Enter");
  }
  await expect(page.getByRole("button", { name: "Where to buy Umbrella 32" }).first()).toBeVisible();
  await page.getByRole("button", { name: "Where to buy Umbrella 32" }).first().click();
  await expect(page.locator("[data-item-card]")).toBeVisible();
  await page.waitForTimeout(1500);
  // it floats in the middle of what's free above its card
  const box = (await page.locator("[data-cart-scene]").boundingBox())!;
  const card = (await page.locator("[data-item-card]").boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + (card.y - box.y) / 2);
  await expect(page.locator("[data-cart-scene] .cursor-pointer")).toBeAttached();
});

test("the street map opens on the day you're looking at, and stays where you moved it", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await signIn(page, "Maya", JAPAN);
  await expect(page.locator("[data-city=ready]")).toBeVisible({ timeout: 15_000 });
  const pins = page.locator("[data-rendered-pins]");
  const drawn = async () => Number(await pins.getAttribute("data-rendered-pins"));
  await page.locator('[data-day-chip="4"]').click();
  await page.getByRole("button", { name: "Street map" }).click();
  // Kyoto's day fills the map, so Tokyo's and Osaka's stops are off it
  await expect(pins).toHaveAttribute("data-rendered-pins", /^[1-9]\d*$/, { timeout: 20_000 });
  await page.waitForTimeout(1500);
  const day = await drawn();
  const all = await page.locator("[data-map-pin]").count();
  expect(day).toBeLessThan(all);

  // zoom out to see more, then edit a stop: the map stays put
  const out = page.getByRole("button", { name: "Zoom out" });
  for (let i = 0; i < 6; i++) {
    await out.click();
    await page.waitForTimeout(400);
  }
  await expect.poll(drawn).toBeGreaterThan(day);
  const wide = await drawn();
  const d4 = page.locator("section[id^=day-]").nth(3);
  await d4.getByRole("button", { name: /^More for/ }).first().click();
  await page.getByRole("menuitem", { name: "Move down" }).click();
  await page.waitForTimeout(1500);
  expect(await drawn()).toBe(wide);
});

test("with a day open, the city still shows the other days that are switched on", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await signIn(page, "Maya", JAPAN);
  await expect(page.locator("[data-city=ready]")).toBeVisible({ timeout: 15_000 });
  const pins = page.locator("[data-city-pins]");
  const drawn = async () => Number(await pins.getAttribute("data-city-pins"));
  const chip = (n: number) => page.getByRole("group", { name: "Map legend" }).getByRole("button", { name: `Day ${n}`, exact: true });
  await page.locator('[data-day-chip="4"]').click();
  await expect(page.locator("[data-city]")).toHaveAttribute("data-day", "4");
  const all = await drawn();
  await page.getByRole("button", { name: "Plans for day 4" }).click();
  await page.getByRole("menuitem", { name: "Focus on day 4" }).click();
  await expect(chip(5)).toHaveAttribute("aria-pressed", "false");
  const alone = await drawn();
  expect(alone).toBeLessThan(all);
  await chip(5).click();
  await expect.poll(drawn).toBeGreaterThan(alone);
});

const TOKYO = ["tokyo/meijiJingu", "tokyo/sensoji", "tokyo/shibuyaCrossing", "tokyo/shibuyaSky", "tokyo/skytree", "tokyo/tokyoStation"];
const landmarks = async (page: Page) => ((await page.locator("[data-city-landmarks]").getAttribute("data-city-landmarks")) ?? "").split(" ").filter(Boolean);
const cityFiles = (page: Page) => {
  const asked: string[] = [];
  page.on("request", (r) => r.url().includes("/models/cities/") && asked.push(new URL(r.url()).pathname));
  return asked;
};

test("Tokyo's own landmarks stand where the trip stops at them", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const asked = cityFiles(page);
  await signIn(page, "Maya", JAPAN);
  await expect(page.locator("[data-city=ready]")).toBeVisible({ timeout: 15_000 });
  expect(await landmarks(page)).toEqual(expect.arrayContaining(TOKYO));
  expect(asked).toContain("/models/cities/tokyo.glb");
  expect(errors).toEqual([]);
});

test("a trip without landmarks asks for no city's file", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  const asked = cityFiles(page);
  await signIn(page, "You", SEOUL);
  await expect(page.locator("[data-city=ready]")).toBeVisible({ timeout: 15_000 });
  expect(await landmarks(page)).toEqual([]);
  expect(asked).toEqual([]);
});

test("the city is still built when a landmark file can't be fetched", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/models/cities/*", (r) => r.abort());
  const asked = cityFiles(page);
  await signIn(page, "Maya", JAPAN);
  await expect(page.locator("[data-city=ready]")).toBeVisible({ timeout: 15_000 });
  expect(asked).toContain("/models/cities/tokyo.glb");
  expect(await landmarks(page)).toEqual([]);
  await expect(page.locator("[data-map-pin]").first()).toBeAttached();
  await expect(page.locator(".maplibregl-canvas")).toHaveCount(0);
  expect(errors).toEqual([]);
});
