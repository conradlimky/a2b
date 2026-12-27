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
  await page.locator('[data-buy="Matcha Kit Kat"]').getByRole("button", { name: /Where to buy/ }).click();
  const card = page.locator("[data-item-card]");
  await expect(card.locator("[data-shops]")).toContainText("Don Quijote");
  await expect(card.locator("[data-refund]")).toContainText("From ¥5,000");
});
