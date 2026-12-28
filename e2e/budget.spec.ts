import { expect, type Page } from "@playwright/test";
import { JAPAN, signIn, test } from "./helpers";

const budget = (page: Page) => page.getByRole("tab", { name: "Budget" }).click();
const balance = (page: Page, name: string) => page.locator(`[data-balance="${name}"]`);

test.describe("Budget", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1400, height: 900 });
  });

  test("Japan: balances and the two repayments match the hand-checked settle-up", async ({ page }) => {
    await signIn(page, "Maya", JAPAN);
    await budget(page);
    await expect(balance(page, "Maya")).toContainText("gets back ¥234,704");
    await expect(balance(page, "Ken")).toContainText("owes ¥97,607");
    await expect(balance(page, "Priya")).toContainText("owes ¥137,097");
    const moves = page.locator("[data-transfer]");
    await expect(moves).toHaveCount(2);
    await expect(moves.nth(0)).toContainText("Priya");
    await expect(moves.nth(0)).toContainText("¥137,097");

    // mark Priya's repayment: one transfer left, and it can be undone
    await moves.nth(0).getByRole("button", { name: "Mark as paid" }).click();
    await expect(moves).toHaveCount(1);
    await expect(balance(page, "Priya")).toContainText("all square");
    await page.getByRole("button", { name: "Undo Priya paying Maya" }).click();
    await expect(moves).toHaveCount(2);
  });

  test("add a foreign-currency expense split by exact amounts; the stored rate converts it", async ({ page }) => {
    await signIn(page, "Maya", JAPAN);
    await budget(page);
    await page.getByRole("button", { name: "Add expense" }).click();
    const form = page.getByRole("dialog", { name: "Add an expense" });
    await form.getByLabel("What was it?").fill("Airport taxi");
    await form.getByLabel("Amount", { exact: true }).fill("100");
    await form.getByLabel("Currency").fill("SGD");
    await expect(form.getByLabel("1 SGD in JPY")).not.toHaveValue("1");
    await form.getByLabel("1 SGD in JPY").fill("110");
    await form.getByRole("radio", { name: "Exact amounts" }).click();
    await form.getByLabel("Amount for Maya").fill("50");
    await form.getByLabel("Amount for Ken").fill("30");
    await form.getByLabel("Amount for Priya").fill("10");
    await expect(form.getByRole("status")).toHaveText(/10\.00 still to assign/);
    await expect(form.getByRole("button", { name: "Save" })).toBeDisabled();
    await form.getByLabel("Amount for Priya").fill("20");
    await expect(form.getByRole("status")).toHaveText("The split adds up.");
    await form.getByRole("button", { name: "Save" }).click();

    const row = page.locator('[data-expense="Airport taxi"]');
    await expect(row).toContainText("¥11,000");
    await expect(row).toContainText("Exact amounts, 3 people");
    // Maya paid ¥11,000 and owes ¥5,500 of it: she gets back ¥5,500 more than before
    await expect(balance(page, "Maya")).toContainText("gets back ¥240,204");
  });

  test("an unknown currency can't be saved, nor at another currency's rate", async ({ page }) => {
    await signIn(page, "Maya", JAPAN);
    await budget(page);
    await page.getByRole("button", { name: "Add expense" }).click();
    const form = page.getByRole("dialog", { name: "Add an expense" });
    const save = form.getByRole("button", { name: "Save" });
    await form.getByLabel("What was it?").fill("Snacks");
    await form.getByLabel("Amount", { exact: true }).fill("10");
    await form.getByLabel("Currency").fill("SGD");
    await expect(form.getByLabel("1 SGD in JPY")).toHaveValue(/\d/);
    await form.getByLabel("Currency").fill("SG");
    await expect(form.getByRole("status")).toHaveText("Use a three-letter currency code, like SGD.");
    await expect(save).toBeDisabled();
    await form.getByLabel("Currency").fill("ZZZ");
    await expect(form.getByText("No rate found for this pair.")).toBeVisible();
    await expect(form.getByLabel("1 ZZZ in JPY")).toHaveValue("");
    await expect(save).toBeDisabled();
  });

  test("a deleted expense can be brought back, split and all", async ({ page }) => {
    await signIn(page, "Maya", JAPAN);
    await budget(page);
    const row = page.locator("[data-expense]").first();
    const name = (await row.getAttribute("data-expense"))!;
    const same = page.locator(`[data-expense="${name}"]`);
    const before = await row.innerText();
    const owed = await balance(page, "Maya").innerText();
    await row.getByRole("button", { name: /^Edit/ }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Delete expense" }).click();
    await expect(same).toHaveCount(0);
    await page.locator("[data-sonner-toast]").getByRole("button", { name: "Undo" }).click();
    await expect(same).toHaveCount(1);
    expect(await same.innerText()).toBe(before);
    expect(await balance(page, "Maya").innerText()).toBe(owed);
  });

  test("bookings open their expense, or start one prefilled from the booking", async ({ page }) => {
    await signIn(page, "Maya", JAPAN);
    await page.getByRole("tab", { name: "Trip Log" }).click();
    const out = page.locator("[data-booking]", { hasText: "SQ 638" });
    await out.getByRole("button", { name: "Expense: ¥418,128" }).click();
    const edit = page.getByRole("dialog", { name: "Edit expense" });
    await expect(edit.getByLabel("What was it?")).toHaveValue("Flights, 3 people");
    await expect(edit.getByText("For: SQ 638 Singapore → Tokyo Narita")).toBeVisible();
    await edit.getByRole("button", { name: "Cancel" }).click();

    const back = page.locator("[data-booking]", { hasText: "SQ 619" });
    await back.getByRole("button", { name: "Add as expense" }).click();
    const add = page.getByRole("dialog", { name: "Add an expense" });
    await expect(add.getByLabel("What was it?")).toHaveValue("SQ 619 Osaka Kansai → Singapore");
    await expect(add.getByLabel("Category")).toHaveValue("transport");
    await expect(add.getByLabel("Date")).toHaveValue("2027-04-07");
    await add.getByLabel("Amount", { exact: true }).fill("30000");
    await add.getByRole("button", { name: "Save" }).click();
    await expect(back.getByRole("button", { name: "Expense: ¥30,000" })).toBeVisible();
  });

  test("viewers see the budget but can't change it; CSV downloads", async ({ page }) => {
    await signIn(page, "Priya", JAPAN);
    await budget(page);
    await expect(balance(page, "Priya")).toContainText("owes ¥137,097");
    await expect(page.getByRole("button", { name: "Add expense" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Mark as paid" })).toHaveCount(0);
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export CSV" }).click();
    expect((await download).suggestedFilename()).toMatch(/japan.*-expenses\.csv$/);
  });
});
