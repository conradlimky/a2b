import { expect, type Page } from "@playwright/test";
import { JAPAN, SEOUL, signIn, test } from "./helpers";

test("phone shows one pane at a time with a Plan/Map toggle", async ({
  page,
}) => {
  await signIn(page, "You", SEOUL);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator("[data-pane=map]")).toBeHidden();
  await page.getByRole("button", { name: "Map", exact: true }).click();
  await expect(page.locator("[data-pane=map]")).toBeVisible();
  await expect(page.locator("[data-pane=plan]")).toBeHidden();
  await page.getByRole("button", { name: "Plan", exact: true }).click();
  await expect(page.locator("[data-pane=plan]")).toBeVisible();
});

/** Real touch input through the DevTools protocol (Playwright has no touch-move API). */
async function touchDrag(page: Page, from: { x: number; y: number }, to: { x: number; y: number }, holdMs: number) {
  const cdp = await page.context().newCDPSession(page);
  const at = (p: { x: number; y: number }) => [{ x: Math.round(p.x), y: Math.round(p.y), id: 1 }];
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(from) });
  await page.waitForTimeout(holdMs);
  for (let k = 1; k <= 12; k++) {
    const p = { x: from.x + ((to.x - from.x) * k) / 12, y: from.y + ((to.y - from.y) * k) / 12 };
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: at(p) });
    await page.waitForTimeout(16);
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}

test("phone: press and hold a stop to drag it; a quick swipe scrolls instead (M18)", async ({ page }) => {
  await signIn(page, "You", SEOUL);
  const d3 = page.locator("section[id^=day-]").nth(2);
  const names = () => d3.locator("li[data-item]").evaluateAll((lis) => lis.slice(0, 3).map((l) => l.querySelector("h3, [data-name]")?.textContent ?? l.textContent ?? ""));
  const first = d3.locator("li[data-item]").first();
  await first.scrollIntoViewIfNeeded();
  const before = await names();
  expect(before[0]).toContain("Cafe Onion Seongsu");
  const a = (await first.boundingBox())!;
  const b = (await d3.locator("li[data-item]").nth(1).boundingBox())!;
  const start = { x: a.x + a.width * 0.6, y: a.y + a.height / 2 };

  // a swipe with no hold: nothing moves
  await touchDrag(page, start, { x: start.x, y: b.y + b.height * 0.9 }, 0);
  await page.waitForTimeout(300);
  expect(await names()).toEqual(before);

  // hold, then drag below the second stop
  await first.scrollIntoViewIfNeeded();
  const a2 = (await first.boundingBox())!;
  const b2 = (await d3.locator("li[data-item]").nth(1).boundingBox())!;
  await touchDrag(page, { x: a2.x + a2.width * 0.6, y: a2.y + a2.height / 2 }, { x: a2.x + a2.width * 0.6, y: b2.y + b2.height * 0.85 }, 500);
  await expect.poll(async () => (await names())[0]).toContain("Seoul Forest");
  expect((await names())[1]).toContain("Cafe Onion Seongsu");
});

test("phone: every way to split an expense is within reach, once there's someone to split with", async ({ page }) => {
  const add = async () => {
    await page.getByRole("tab", { name: "Budget", exact: true }).click();
    await page.getByRole("button", { name: "Add expense" }).click();
    await expect(page.getByLabel("What was it?")).toBeVisible();
  };
  await signIn(page, "You", SEOUL);
  await add();
  await expect(page.getByRole("radio", { name: "Shares" })).toHaveCount(0);
  await signIn(page, "Maya", JAPAN);
  await add();
  const shares = page.getByRole("radio", { name: "Shares" });
  await expect(shares).toBeInViewport({ ratio: 1 });
  await shares.click();
  await expect(shares).toBeChecked();
});

test("phone: a menu's second menu stays on the screen, and messages can be read over the page", async ({ page }) => {
  await signIn(page, "You", SEOUL);
  // signing in left a mouse pointer mid-screen, which a phone hasn't got: it closes a menu opening under it
  await page.mouse.move(0, 0);
  const d3 = page.locator("section[id^=day-]").nth(2);
  const sub = page.locator("[data-slot=dropdown-menu-sub-content]");
  await d3.getByRole("button", { name: "Plans for day 3" }).tap();
  await page.getByRole("menuitem", { name: "Swap with" }).tap();
  await expect.poll(async () => (await sub.boundingBox())?.x ?? -1).toBeGreaterThanOrEqual(0);
  const box = (await sub.boundingBox())!;
  expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  await page.getByRole("menuitem", { name: /^Day 7/ }).tap();
  const toast = page.locator("[data-sonner-toast]", { hasText: "Swapped Day 3 and Day 7" });
  await expect(toast).toBeVisible();
  expect(await toast.evaluate((e) => getComputedStyle(e).backgroundColor)).toMatch(/^rgb\(/);
});

test("phone: a new expense opens without an error, and asks for an amount once one is typed", async ({ page }) => {
  await signIn(page, "You", SEOUL);
  await page.locator("#tab-budget").tap();
  await page.getByRole("button", { name: "Add expense" }).first().tap();
  const form = page.getByRole("dialog");
  await form.getByLabel("What was it?").fill("Socks");
  await expect(form.getByRole("status")).toHaveCount(0);
  await form.getByLabel("Amount").fill("0");
  await expect(form.getByRole("status")).toHaveText("Enter an amount above zero.");
  await form.getByLabel("Amount").fill("5000");
  await expect(form.getByRole("button", { name: "Save" })).toBeEnabled();
});

test("phone: a swipe over the calendar scrolls it, press and hold moves a stop, a tap opens it without the keyboard", async ({ page }) => {
  await signIn(page, "You", SEOUL);
  await page.getByRole("radio", { name: "Calendar" }).tap();
  const block = page.locator('section[aria-label^="Day 3,"] [data-cal-item="Seoul Forest"]');
  await block.scrollIntoViewIfNeeded();
  const label = () => block.getAttribute("aria-label");
  const before = await label();
  const at = async () => {
    const b = (await block.boundingBox())!;
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  };
  const a = await at();
  await touchDrag(page, a, { x: a.x, y: a.y - 96 }, 0);
  await page.waitForTimeout(300);
  expect(await label()).toBe(before);

  await block.scrollIntoViewIfNeeded();
  const b = await at();
  await touchDrag(page, b, { x: b.x, y: b.y - 48 }, 500);
  await expect.poll(label).not.toBe(before);

  await block.tap();
  const drawer = page.getByRole("dialog");
  await expect(drawer).toBeVisible();
  await expect(drawer.getByLabel("Name", { exact: true })).not.toBeFocused();
});

test("phone: press and hold a thing on the shopping list to move it; a quick swipe scrolls instead", async ({ page }) => {
  await signIn(page, "You", SEOUL);
  await page.getByRole("tab", { name: "Shopping", exact: true }).click();
  const rows = page.locator("[data-buy]");
  const names = () => rows.evaluateAll((l) => l.slice(0, 3).map((x) => x.getAttribute("data-buy")!));
  const [a, b, c] = await names();
  await rows.nth(2).scrollIntoViewIfNeeded();
  const drag = async (holdMs: number) => {
    const from = (await rows.first().boundingBox())!;
    const to = (await rows.nth(1).boundingBox())!;
    const x = from.x + from.width * 0.45;
    await touchDrag(page, { x, y: from.y + from.height / 2 }, { x, y: to.y + to.height * 0.85 }, holdMs);
  };
  await drag(0);
  await page.waitForTimeout(300);
  expect(await names()).toEqual([a, b, c]);
  await drag(500);
  await expect.poll(names).toEqual([b, a, c]);
  // letting go isn't a tap: the card stays closed
  await expect(page.locator("[data-item-card]")).toHaveCount(0);
});

test("Shopping rows keep to one line of buttons, with the price and day under the name", async ({ page }) => {
  await signIn(page, "You", SEOUL);
  await page.getByRole("tab", { name: "Shopping", exact: true }).click();
  await page.getByLabel("Add something to buy").fill("Crampons, 20000");
  await page.getByLabel("Add something to buy").press("Enter");
  const row = page.locator('[data-buy="Crampons"]');
  await expect(row).toContainText(/₩20,000 · for .*Day \d/);
  expect((await row.boundingBox())!.height).toBeLessThan(60);
});

test("editing from the shopping list comes back to the list, where it was; from the cart it stays in the cart", async ({ page }) => {
  await signIn(page, "You", SEOUL);
  await page.getByRole("tab", { name: "Shopping", exact: true }).click();
  const list = page.locator("[data-shopping]");
  const card = page.locator("[data-item-card]");
  const row = page.locator('[data-buy="Power bank"]');
  const scrolled = () => page.locator("#main").evaluate((e) => e.scrollTop);
  const edit = row.getByRole("button", { name: "Edit Power bank" });
  await edit.scrollIntoViewIfNeeded();
  const before = await scrolled();
  expect(before).toBeGreaterThan(100);

  await edit.tap();
  await card.getByLabel("Your price, each").fill("30000");
  await card.getByRole("button", { name: "Close" }).tap();
  await expect(list).toBeVisible();
  await expect(row).toContainText("30,000");
  expect(Math.abs((await scrolled()) - before)).toBeLessThan(60);

  await edit.tap();
  await card.getByRole("button", { name: "Bought it" }).tap();
  await expect(list).toBeVisible();
  await expect(row.getByRole("checkbox")).toBeChecked();

  await edit.tap();
  await card.getByRole("button", { name: "Remove Power bank" }).tap();
  await expect(list).toBeVisible();
  await expect(row).toHaveCount(0);

  await page.getByRole("button", { name: "Cart", exact: true }).tap();
  await page.locator('[data-cart-item="Headlamp"]').tap();
  await card.getByRole("button", { name: "Close" }).tap();
  await expect(card).toHaveCount(0);
  await expect(list).toBeHidden();
});
