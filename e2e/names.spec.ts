import { expect } from "@playwright/test";
import { JAPAN, SEOUL, signIn, test } from "./helpers";

test("things to buy and to pack are renamed in place; Escape and an empty name keep the old one", async ({ page }) => {
  await signIn(page, "You", SEOUL);
  await page.getByRole("tab", { name: "Shopping" }).click();
  await page.getByLabel(/^Add something/).fill("Gloves for hiking");
  await page.keyboard.press("Enter");
  const row = (name: string) => page.locator(`[data-buy="${name}"]`);
  const pencil = (name: string) => row(name).getByRole("button", { name: `Rename ${name}` });
  await pencil("Gloves for hiking").click();
  await page.keyboard.type("Ski gloves");
  await page.keyboard.press("Enter");
  await expect(pencil("Ski gloves")).toBeFocused();
  for (const way of ["Escape", "Backspace"]) {
    await pencil("Ski gloves").click();
    if (way === "Escape") await page.keyboard.type("Nope");
    await page.keyboard.press(way);
    await page.keyboard.press("Enter");
    await expect(row("Ski gloves")).toBeVisible();
    await page.keyboard.press("Escape");
  }
  // and on its card
  await row("Ski gloves").getByRole("button", { name: /Where to buy/ }).click();
  const card = page.locator("[data-item-card]");
  await card.getByRole("button", { name: "Rename Ski gloves" }).click();
  await page.keyboard.type("Warm gloves");
  await page.keyboard.press("Enter");
  await expect(card.getByRole("heading", { name: "Warm gloves" })).toBeVisible();
  await page.reload();
  await expect(row("Warm gloves")).toBeVisible();

  await page.getByRole("tab", { name: "Packing" }).click();
  await page.getByLabel("Add something to pack").fill("Umbrela");
  await page.keyboard.press("Enter");
  await page.locator('[data-pack="Umbrela"]').getByRole("button", { name: "Rename Umbrela" }).click();
  await page.keyboard.type("Umbrella");
  await page.locator("[data-packed]").click(); // leaving the field saves too
  await expect(page.locator('[data-pack="Umbrella"]')).toBeVisible();
});

test("an open compartment has rename, take out, remove and the drag grip", async ({ page }) => {
  await signIn(page, "Maya", JAPAN);
  await page.getByRole("tab", { name: "Packing" }).click();
  await page.getByRole("region", { name: "Packed suitcase" }).locator('[data-slot="A"]').click();
  const cube = page.locator('[data-compartment="A"]');
  for (const x of ["Shirts", "Socks"]) {
    await cube.getByLabel("Add to Cube A").fill(x);
    await page.keyboard.press("Enter");
  }
  await cube.getByRole("button", { name: "Rename Shirts" }).click();
  await page.keyboard.type("T-shirts");
  await page.keyboard.press("Enter");
  await expect(cube.getByRole("button", { name: "Drag T-shirts" })).toBeVisible();
  await cube.getByRole("button", { name: "Take out T-shirts" }).click();
  await expect(page.locator('[data-pack="T-shirts"]').getByLabel(/Where/)).toHaveValue("");
  await cube.getByRole("button", { name: "Remove Socks" }).click();
  await expect(page.locator('[data-pack="Socks"]')).toHaveCount(0);
});

test("days and plans get names; stops are renamed and duplicated, and undone", async ({ page }) => {
  await signIn(page, "Maya", JAPAN);
  const day = page.locator("section[id^=day-]").nth(2);
  const menu = (item: string | RegExp) => page.getByRole("menuitem", { name: item });
  await day.getByRole("button", { name: "Plans for day 3" }).click();
  await menu(/Name this day|Rename this day/).click();
  await page.getByLabel("Name of Day 3").fill("Temple day");
  await page.keyboard.press("Enter");
  await expect(day.getByText("Temple day")).toBeVisible();
  await day.getByRole("button", { name: "Rename Temple day" }).click();
  await page.keyboard.press("Backspace");
  await page.keyboard.press("Enter"); // a day needs no name
  await expect(day.getByText("Temple day")).toHaveCount(0);
  await expect(day.getByRole("button", { name: "Plans for day 3" })).toBeFocused();

  await day.getByRole("button", { name: "Plans for day 3" }).click();
  await menu("Add Plan B").click();
  await day.getByRole("button", { name: "Plans for day 3" }).click();
  await menu("Rename Plan B").click();
  await page.getByLabel("Rename Plan B").fill("If it rains");
  await page.keyboard.press("Enter");
  await expect(day.getByRole("tab", { name: "Plan B: If it rains" })).toBeVisible();

  const first = page.locator("section[id^=day-]").first();
  const more = first.getByRole("button", { name: /^More for / });
  const count = await more.count();
  const name = (await more.nth(1).getAttribute("aria-label"))!.replace("More for ", "");
  await more.nth(1).click();
  await menu("Rename").click();
  await page.getByLabel(`Name of ${name}`).fill("Second stop");
  await page.keyboard.press("Enter");
  await expect(first.getByRole("button", { name: "Second stop", exact: true })).toBeVisible();
  const stop = first.getByRole("button", { name: "More for Second stop" });
  await stop.click();
  await menu("Select").click();
  await stop.click();
  await menu("Rename").click();
  await expect(page.getByLabel("Name of Second stop")).toBeFocused();
  await page.keyboard.press("Escape"); // leaves the field, not the selection
  await expect(page.getByRole("region", { name: "Selected places" })).toBeVisible();
  await stop.click();
  await menu("Duplicate").click();
  await expect(more).toHaveCount(count + 1);
  await expect(more.nth(2)).toHaveAccessibleName("More for Second stop");
  await page.getByRole("button", { name: /^Undo/ }).first().click();
  await expect(more).toHaveCount(count);
});

test("a stop keeps web links; your own comment can be corrected, and Escape leaves the drawer open", async ({ page }) => {
  await signIn(page, "Maya", JAPAN);
  await page.locator("section[id^=day-]").first().locator("[data-name]").first().click();
  const drawer = page.getByRole("dialog");
  const add = drawer.getByLabel("Add a link");
  await add.fill("not a link");
  await page.keyboard.press("Enter");
  await expect(page.getByText("That isn't a web address.")).toBeVisible();
  await expect(add).toHaveValue("not a link");
  await add.fill("www.example.com/menu");
  await page.keyboard.press("Enter");
  await expect(drawer.getByRole("link", { name: "example.com" })).toHaveAttribute("href", "https://www.example.com/menu");
  await drawer.getByRole("button", { name: "Remove the link to example.com" }).click();
  await expect(drawer.getByRole("link", { name: "example.com" })).toHaveCount(0);

  await drawer.getByRole("combobox", { name: "New comment" }).fill("Meet at nien");
  await drawer.getByRole("button", { name: "Post" }).click();
  await drawer.getByRole("button", { name: "Edit your comment" }).click();
  await page.keyboard.press("Escape");
  await expect(drawer.getByRole("button", { name: "Edit your comment" })).toBeFocused();
  await expect(drawer.locator("[data-comment]")).toContainText("Meet at nien");
  await drawer.getByRole("button", { name: "Edit your comment" }).click();
  await drawer.getByLabel("Your comment").fill("Meet at nine");
  await drawer.getByRole("button", { name: "Save" }).click();
  await expect(drawer.locator("[data-comment]")).toContainText("Meet at nine");
});
