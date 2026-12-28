import { expect, type Page } from "@playwright/test";
import { PALETTE } from "../src/lib/colour";
import { hexToRgb, JAPAN, signIn, signOut, test } from "./helpers";

async function newTrip(page: Page, place: string, days: number) {
  await page.getByRole("button", { name: "New trip" }).click();
  await page.getByRole("combobox", { name: "Where to?" }).fill(place);
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("radio", { name: "I don't know yet" }).click();
  for (let n = 3; n < days; n++)
    await page.getByRole("button", { name: "+1" }).click();
  for (let n = 3; n > days; n--)
    await page.getByRole("button", { name: "−1" }).click();
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "Create trip" }).click();
  await expect(page).toHaveURL(/\/trips\/[0-9a-f-]{36}$/);
}

test("'4 days in Busan' creates 4 undated days in the first four palette colours", async ({
  page,
}) => {
  await signIn(page, "You");
  await newTrip(page, "Busan", 4);
  await expect(
    page.getByRole("heading", { level: 1, name: "4 days in Busan" }),
  ).toBeVisible();
  const days = page.locator("section[id^=day-]");
  await expect(days).toHaveCount(4);
  for (let k = 0; k < 4; k++) {
    await expect(
      days.nth(k).getByRole("heading", { name: `Day ${k + 1}` }),
    ).toBeVisible();
    await expect(
      days.nth(k).locator("header i[aria-hidden]").first(),
    ).toHaveCSS("background-color", hexToRgb(PALETTE[k]));
  }
  await page.goto("/");
  await expect(
    page.getByRole("link", { name: /4 days in Busan/ }),
  ).toContainText("Dates not set");
});

test("shortening a trip asks what to do with stops on the removed days", async ({
  page,
}) => {
  await signIn(page, "Maya", JAPAN);
  await page.getByRole("tab", { name: "Overview" }).click();
  await page.getByRole("button", { name: "Change dates" }).click();
  // a cancelled change leaves nothing behind
  await page.getByLabel("Start", { exact: true }).fill("2027-04-20");
  await page.getByRole("button", { name: "Cancel" }).click();
  await page.getByRole("button", { name: "Change dates" }).click();
  await expect(page.getByLabel("Start", { exact: true })).toHaveValue("2027-04-03");
  await page.getByLabel("End", { exact: true }).fill("2029-04-05");
  await expect(page.getByText("A trip can be up to 120 days.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Apply" })).toBeDisabled();
  await page.getByLabel("End", { exact: true }).fill("2027-04-05");
  await page.getByRole("button", { name: "Apply" }).click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toContainText("2 days will go");
  await dialog
    .getByRole("button", { name: "Move their stops to the new last day" })
    .click();
  await expect(page.getByText("Dates updated.")).toBeVisible();
  await page.getByRole("tab", { name: "Itinerary" }).click();
  await expect(page.locator("section[id^=day-]")).toHaveCount(3);
  // Kinkaku-ji (day 4) and Dotonbori (day 5) now end day 3
  const last = page.locator("section[id^=day-]").nth(2);
  await expect(last.getByRole("button", { name: "Kinkaku-ji", exact: true })).toBeVisible();
  await expect(last.getByRole("button", { name: "Dotonbori", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Places to visit" })).toHaveCount(0);
});

test("a second user can't see the first user's new trip; viewers can't edit", async ({
  page,
}) => {
  await signIn(page, "You");
  await newTrip(page, "Daegu", 2);
  const url = page.url();
  await signOut(page);
  await signIn(page, "Ken");
  await expect(page.getByRole("link", { name: /2 days in Daegu/ })).toHaveCount(
    0,
  );
  await page.goto(url);
  await expect(
    page.getByText(/doesn't exist or you don't have access/),
  ).toBeVisible();
  await signIn(page, "Priya", JAPAN);
  await page.getByRole("tab", { name: "Overview" }).click();
  await expect(page.getByText(/You can view this trip/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Change dates" })).toHaveCount(
    0,
  );
});
