import { expect } from "@playwright/test";
import { JAPAN, SEOUL, signIn, test } from "./helpers";

test("a thing in Seoul's cart says where to buy it, for how much, and the tax refund", async ({ page }) => {
  await signIn(page, "You", SEOUL);
  await page.getByRole("tab", { name: "Shopping" }).click();
  await page.getByLabel("Add something to buy").fill("10 Sheet masks");
  await page.keyboard.press("Enter");
  await page.locator('[data-cart-item="Sheet masks"]').click();
  const card = page.locator("[data-item-card]");
  await expect(card.locator("[data-shops]")).toContainText("Olive Young");
  await expect(card.locator("[data-price]")).toContainText("₩1,000 – ₩4,000 a sheet");
  await expect(card.locator("[data-refund]")).toContainText("From ₩15,000 in one shop");
  await expect(card.getByRole("link", { name: "Find Olive Young on the map" })).toHaveAttribute("href", /map\.kakao\.com\/link\/search\//);

  // where I'll buy it and my own price stay after a reload, and count towards what's left
  await card.getByRole("button", { name: "Buy it here: Olive Young" }).click();
  await card.getByLabel("Your price, each").fill("1500");
  await page.keyboard.press("Enter");
  const row = page.locator('[data-buy="Sheet masks"]');
  await expect(row).toContainText("at Olive Young");
  await expect(row).toContainText("₩15,000");
  await page.reload();
  await page.getByRole("tab", { name: "Shopping" }).click();
  await expect(row).toContainText("at Olive Young");

  await page.locator('[data-cart-item="Sheet masks"]').click();
  await card.getByRole("button", { name: "Bought it" }).click();
  await expect(row.getByRole("checkbox")).toBeChecked();

  // the bin on the card or on the list deletes it for good
  await page.locator('[data-cart-item="Sheet masks"]').click();
  await card.getByRole("button", { name: "Remove Sheet masks" }).click();
  await expect(card).toHaveCount(0);
  const pants = page.locator('[data-buy="Shell pants"]');
  await pants.getByRole("button", { name: "Remove Shell pants" }).click();
  await expect(pants).toHaveCount(0);
  await page.locator("[data-sonner-toast]").filter({ hasText: "Deleted Shell pants" }).getByRole("button", { name: "Undo" }).click();
  await expect(pants).toHaveCount(1);
  await pants.getByRole("button", { name: "Remove Shell pants" }).click();
  await expect(pants).toHaveCount(0);
  // a reload stays on the section
  await page.reload();
  await expect(page.getByRole("tab", { name: "Shopping" })).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("[data-bought]")).toHaveText("0 of 16 bought");
  await expect(row).toHaveCount(0);
});

test("a trip with no shopping list starts one, with that country's shops", async ({ page }) => {
  await signIn(page, "Maya", JAPAN);
  await page.getByRole("tab", { name: "Shopping" }).click();
  await page.getByLabel("Add something to buy").fill("Matcha Kit Kat");
  await page.keyboard.press("Enter");
  await page.locator('[data-buy="Matcha Kit Kat"]').getByRole("button", { name: /^Edit / }).click();
  const card = page.locator("[data-item-card]");
  await expect(card.locator("[data-shops]")).toContainText("Don Quijote");
  await expect(card.locator("[data-refund]")).toContainText("From ¥5,000");
});

test("a thing for a stop on the plan says when it's needed, where to hire it, and which shop is on the way", async ({ page }) => {
  await signIn(page, "You", SEOUL);
  await page.getByRole("tab", { name: "Shopping" }).click();
  await page.getByLabel("Add something to buy").fill("Ski helmet");
  await page.keyboard.press("Enter");
  const row = page.locator('[data-buy="Ski helmet"]');
  await expect(row.locator("[data-for]")).toContainText("for Konjiam Resort, 6 h, Day");
  await row.getByRole("button", { name: /^Edit / }).click();
  const card = page.locator("[data-item-card]");
  await expect(card.locator("[data-need]")).toContainText("and one more day");
  await expect(card.locator("[data-hire]")).toContainText("₩55,000");
  await expect(card.locator("[data-on-the-way]")).toContainText("from Gwangjang Market, Day");
  await expect(card).not.toContainText("Lotte World Mall");
});

test("a product link shows its page's name; a shop without a preview keeps the link, with your own photo", async ({ page }) => {
  await signIn(page, "You", SEOUL);
  await page.getByRole("tab", { name: "Shopping" }).click();
  // pasted straight into the list: the page names the thing
  await page.getByLabel("Add something to buy").fill("https://shop.example/1");
  await page.keyboard.press("Enter");
  const first = page.locator('[data-buy="2 Pack Santal Cream, 3000"]');
  await expect(first.getByRole("link", { name: /Open the product page/ })).toHaveAttribute("href", "https://shop.example/1");
  await expect(first.locator("[data-qty]")).toHaveText("1");

  // pasted onto a thing that's already there
  await page.locator('[data-buy="Shell pants"]').getByRole("button", { name: /^Edit / }).click();
  const card = page.locator("[data-item-card]");
  await card.getByLabel("Product link").fill("https://closed.example/pants");
  await page.keyboard.press("Enter");
  const link = card.locator("[data-product]").getByRole("link");
  await expect(link).toHaveAttribute("href", "https://closed.example/pants");
  await expect(link).toContainText("closed.example");
  const png = await page.evaluate(() => {
    const c = Object.assign(document.createElement("canvas"), { width: 900, height: 600 });
    c.getContext("2d")!.fillRect(0, 0, 900, 600);
    return c.toDataURL("image/png").split(",")[1];
  });
  await card.locator("input[type=file]").setInputFiles({ name: "p.png", mimeType: "image/png", buffer: Buffer.from(png, "base64") });
  await expect(card.locator("[data-product] img")).toHaveAttribute("src", /^data:image\/jpeg/);
  await page.reload();
  await expect(page.locator('[data-buy="Shell pants"] img')).toHaveCount(1);
  // on a phone the picture, the name and the counter stand side by side
  await page.setViewportSize({ width: 390, height: 844 });
  const box = async (sel: string) => (await page.locator(`[data-buy="Shell pants"] ${sel}`).first().boundingBox())!;
  const [pic, name, count] = [await box("a"), await box("[data-name]"), await box('[data-qty]')];
  expect(pic.x + pic.width).toBeLessThanOrEqual(name.x);
  expect(name.x + name.width).toBeLessThanOrEqual(count.x);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.locator('[data-buy="Shell pants"]').getByRole("button", { name: /^Edit / }).click();
  await card.getByRole("button", { name: "Remove link" }).click();
  await expect(card.getByLabel("Product link")).toBeVisible();
});

test("things on the shopping list are dragged into your own order", async ({ page }) => {
  // tall, so the page doesn't scroll along near its edge
  await page.setViewportSize({ width: 1280, height: 1100 });
  await signIn(page, "You", SEOUL);
  await page.getByRole("tab", { name: "Shopping" }).click();
  const rows = page.locator("[data-buy]");
  const names = () => rows.evaluateAll((l) => l.slice(0, 3).map((x) => x.getAttribute("data-buy")!));
  const [a, b, c] = await names();
  // with the mouse, below the third
  const grip = page.getByRole("button", { name: `Drag ${a}`, exact: true });
  const from = (await grip.boundingBox())!;
  const to = (await rows.nth(2).boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + 5, to.y + to.height - 6, { steps: 12 });
  await page.mouse.up();
  await expect.poll(names).toEqual([b, c, a]);
  // with the keyboard, back up one
  await grip.focus();
  await page.keyboard.press("Space");
  await expect(page.getByText(`Picked up ${a}`)).toBeAttached();
  // the drag library listens for the arrows a moment after the row is picked up
  await page.waitForTimeout(100);
  await page.keyboard.press("ArrowUp");
  await expect(page.getByText(`${a} is now 2 of`)).toBeAttached();
  await page.keyboard.press("Space");
  await expect.poll(names).toEqual([b, a, c]);
  await page.reload();
  await expect.poll(names).toEqual([b, a, c]);
});

test("a bought thing's price and shop are typed on its card; its row only shows them", async ({ page }) => {
  await signIn(page, "You", SEOUL);
  await page.getByRole("tab", { name: "Shopping" }).click();
  const row = page.locator('[data-buy="Shell pants"]');
  await row.getByRole("checkbox").check();
  await expect(row.getByRole("textbox")).toHaveCount(0);
  await row.getByRole("button", { name: "Edit Shell pants" }).click();
  const card = page.locator("[data-item-card]");
  await expect(card.getByRole("button", { name: /Rename/ })).toHaveText("Rename Shell pants");
  await card.getByLabel("Your price, each").fill("89000");
  await card.getByLabel("Bought at").fill("Dongmyo flea market, stall 12");
  await page.keyboard.press("Enter");
  await page.reload();
  await expect(row).toContainText("₩89,000");
  await expect(row).toContainText("at Dongmyo flea market, stall 12");
  await expect(row.getByRole("textbox")).toHaveCount(0);
  await page.setViewportSize({ width: 360, height: 800 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
});

test("a thing with a brand in its name gets its product pages suggested; one tap saves one, and a no is remembered", async ({ page }) => {
  await signIn(page, "You", SEOUL);
  await page.getByRole("tab", { name: "Shopping" }).click();
  const add = async (name: string) => {
    await page.getByLabel("Add something to buy").fill(name);
    await page.keyboard.press("Enter");
    return page.locator(`[data-buy="${name}"]`);
  };
  const plain = await add("Wool blanket");
  await expect(plain).toBeVisible();
  await expect(page.locator("[data-suggestions]")).toHaveCount(0);

  const cream = await add("NONFICTION Santal Cream");
  const offers = cream.locator("[data-suggestions]");
  await expect(offers.getByRole("listitem")).toHaveCount(3);
  await offers.getByRole("button", { name: "Use this page: Santal Cream Hand Cream" }).click();
  await expect(offers).toHaveCount(0);
  await expect(cream.getByRole("link", { name: /Open the product page/ })).toHaveAttribute("href", "https://shop.example/products/2");

  // what was on the list before gets them too, when the list is opened again
  const old = await add("Anua heartleaf toner");
  await expect(old.locator("[data-suggestions]")).toBeVisible();
  await page.reload();
  await page.getByRole("tab", { name: "Shopping" }).click();
  await expect(old.locator("[data-suggestions]").getByRole("listitem")).toHaveCount(3);
  await expect(offers).toHaveCount(0);

  // one with a link to another shop is offered the brand's own in its card only
  await page.getByLabel("Add something to buy").fill("Laneige lip mask https://other.example/mask");
  await page.keyboard.press("Enter");
  const mask = page.locator('[data-buy="Laneige lip mask"]');
  await expect(mask).toBeVisible();
  await expect(mask.locator("[data-suggestions]")).toHaveCount(0);
  await mask.getByRole("button", { name: "Edit Laneige lip mask" }).click();
  const open = page.locator("[data-item-card]");
  await open.locator("[data-suggestions]").getByRole("button", { name: /^Use this page: lip mask Perfume/ }).click();
  await expect(open.locator("[data-suggestions]")).toHaveCount(0);
  await expect(mask.getByRole("link", { name: /Open the product page/ })).toHaveAttribute("href", "https://shop.example/products/1");
  await open.getByRole("button", { name: "Close" }).click();

  // renaming asks again; a no stays a no, on the card too
  await plain.locator("[data-name]").click();
  await page.keyboard.type("COSRX snail cream");
  await page.keyboard.press("Enter");
  const snail = page.locator('[data-buy="COSRX snail cream"]');
  await snail.getByRole("button", { name: "No, thanks" }).click();
  await expect(snail.locator("[data-suggestions]")).toHaveCount(0);
  await snail.getByRole("button", { name: "Edit COSRX snail cream" }).click();
  const card = page.locator("[data-item-card]");
  await expect(card.getByLabel("Product link")).toBeVisible();
  await expect(card.locator("[data-suggestions]")).toHaveCount(0);
});
