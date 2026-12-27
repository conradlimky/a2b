import { expect, type Page } from "@playwright/test";
import { SEOUL, signIn, test } from "./helpers";

const day = (page: Page, n: number) => page.locator("section[id^=day-]").nth(n - 1);
const undoToast = (page: Page, text: string) => page.locator("[data-sonner-toast]", { hasText: text }).getByRole("button", { name: "Undo" });

test.describe("Undo for plans, days and bookings (M17)", () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page, "You", SEOUL);
  });

  test("delete Plan B with its stops, undo from the toast, redo, undo again after a reload", async ({ page }) => {
    const d11 = day(page, 11);
    await d11.getByRole("tab", { name: /Plan B/ }).click();
    page.once("dialog", (d) => d.accept());
    await d11.getByRole("button", { name: "Plans for day 11" }).click();
    await page.getByRole("menuitem", { name: "Delete Plan B" }).click();
    await expect(d11.getByRole("tab", { name: /Plan B/ })).toHaveCount(0);

    await undoToast(page, "Deleted Plan B on Day 11").click();
    await d11.getByRole("tab", { name: /Plan B/ }).click();
    await expect(d11.locator(".num").filter({ hasText: /^B1$/ }).first()).toBeVisible();

    await page.getByRole("button", { name: "Redo" }).click();
    await expect(d11.getByRole("tab", { name: /Plan B/ })).toHaveCount(0);
    await page.getByRole("button", { name: "Undo" }).first().click();
    await expect(d11.getByRole("tab", { name: /Plan B/ })).toBeVisible();
    await page.reload();
    await expect(day(page, 11).getByRole("tab", { name: /Plan B/ })).toBeVisible();
  });

  test("two days trade stops and names, the class stays, one undo puts it all back", async ({ page }) => {
    const [d3, d7] = [day(page, 3), day(page, 7)];
    await d3.getByRole("button", { name: "Plans for day 3" }).click();
    await page.getByRole("menuitem", { name: "Swap with" }).press("ArrowRight");
    await page.getByRole("menuitem", { name: /^Day 7/ }).click();
    await expect(d3.getByText("Gyeongbokgung Palace", { exact: true })).toBeVisible();
    await expect(d3.getByText("Class, Hanyang University", { exact: true })).toBeVisible();
    await expect(d7.getByText("Seoul Forest", { exact: true })).toBeVisible();
    await expect(d7.getByText("Seoul Forest, class, Jamsil lights")).toBeVisible();

    await undoToast(page, "Swapped Day 3 and Day 7").click();
    await expect(d3.getByText("Seoul Forest", { exact: true })).toBeVisible();
    await expect(d3.getByText("Seoul Forest, class, Jamsil lights")).toBeVisible();
    await expect(d7.getByText("Gyeongbokgung Palace", { exact: true })).toBeVisible();
    await page.reload();
    await expect(day(page, 3).getByText("Seoul Forest", { exact: true })).toBeVisible();
  });

  test("make Plan B the main plan, then undo it", async ({ page }) => {
    const d11 = day(page, 11);
    await d11.getByRole("tab", { name: /Plan B/ }).click();
    await d11.getByRole("button", { name: "Plans for day 11" }).click();
    await page.getByRole("menuitem", { name: "Make Plan B the main plan" }).click();
    await expect(d11.getByRole("tab", { name: /Plan A: Skip class: Seoraksan/ })).toBeVisible();
    await undoToast(page, "Made Plan B the main plan for Day 11").click();
    await expect(d11.getByRole("tab", { name: /Plan A: Go to class/ })).toBeVisible();
    await expect(d11.getByRole("tab", { name: /Plan B: Skip class: Seoraksan/ })).toBeVisible();
  });

  test("delete a booking, undo brings it back, and it stays after a reload", async ({ page }) => {
    await page.getByRole("tab", { name: "Trip Log" }).click();
    const card = page.locator("[data-booking]", { hasText: "MU-580" });
    await expect(card).toHaveCount(1);
    await card.getByRole("button", { name: /^Delete / }).click();
    await expect(page.getByRole("alertdialog")).toContainText("You can undo this.");
    await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
    await expect(card).toHaveCount(0);
    await undoToast(page, "Deleted MU-580").click();
    await expect(card).toHaveCount(1);
    await page.reload();
    await page.getByRole("tab", { name: "Trip Log" }).click();
    await expect(page.locator("[data-booking]", { hasText: "MU-580" })).toHaveCount(1);
  });
});
