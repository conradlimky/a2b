import { expect, type Page } from "@playwright/test";
import { JAPAN, signIn, test } from "./helpers";

const day = (page: Page, n: number) => page.locator("section[id^=day-]").nth(n - 1);

test("notes take bold, lists and links, read that way everywhere, and stay after a reload", async ({ page }) => {
  await signIn(page, "Maya", JAPAN);
  const open = () => day(page, 3).getByRole("button", { name: "Kiyomizu-dera", exact: true }).click();
  await open();
  const box = page.getByRole("dialog");
  const notes = box.getByRole("textbox", { name: "Notes" });
  await notes.fill("Go early\nhttps://example.com/tea.");
  await notes.evaluate((el: HTMLTextAreaElement) => el.setSelectionRange(3, 8));
  await box.getByRole("button", { name: "Bold" }).click();
  await notes.evaluate((el: HTMLTextAreaElement) => el.setSelectionRange(el.value.length, el.value.length));
  await notes.press("Enter");
  await box.getByRole("button", { name: "List" }).click();
  await notes.pressSequentially("matcha");
  await box.getByRole("button", { name: "Done", exact: true }).click();

  const view = box.locator("[data-notes-view]");
  await expect(view.locator("b")).toHaveText("early");
  await expect(view.getByRole("listitem")).toHaveText("matcha");
  await expect(view.getByRole("link")).toHaveAttribute("href", "https://example.com/tea");

  // saved a moment after the last keystroke: the plan behind the drawer shows it then
  const onPlan = () => expect(day(page, 3)).toContainText("Go early https://example.com/tea. matcha");
  await onPlan();
  await page.reload();
  await onPlan();
  await open();
  await expect(view.locator("b")).toHaveText("early");
  await box.getByRole("button", { name: "Edit notes" }).click();
  await expect(notes).toHaveValue("Go **early**\nhttps://example.com/tea.\n- matcha");
});
