import { expect } from "@playwright/test";
import { PALETTE } from "../src/lib/colour";
import { hexToRgb, JAPAN, signIn, test } from "./helpers";

const BUSAN_TRIP = async (page: import("@playwright/test").Page) => {
  await page.getByRole("button", { name: "New trip" }).click();
  await page.getByRole("combobox", { name: "Where to?" }).fill("Busan");
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("radio", { name: "I don't know yet" }).click();
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "Create trip" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "3 days in Busan" })).toBeVisible();
};

test("searching 'Cafe Onion' finds the Seongsu café; adding it to a day gives a numbered pin in the day colour", async ({ page }) => {
  await signIn(page, "You");
  await BUSAN_TRIP(page);
  await page.getByRole("button", { name: "Add a place to Day 2" }).click();
  await page.getByRole("combobox", { name: "Add a place to Day 2" }).fill("Cafe Onion");
  await expect(page.getByRole("option", { name: /Cafe Onion Seongsu/ })).toBeVisible();
  await page.getByRole("option", { name: /Cafe Onion Seongsu/ }).click();
  const day2 = page.locator("section[id^=day-]").nth(1);
  await expect(day2.getByRole("button", { name: "Cafe Onion Seongsu", exact: true })).toBeVisible();
  const pin = page.locator("[data-map-pin] [data-pin-glyph]", { hasText: "1" });
  await expect(pin).toHaveCount(1, { timeout: 20_000 });
  await expect(pin).toHaveCSS("background-color", hexToRgb(PALETTE[1]));
  // details drawer: hours from the places provider; move it to another day
  await day2.getByRole("button", { name: "Cafe Onion Seongsu", exact: true }).click();
  const drawer = page.getByRole("dialog");
  await expect(drawer.getByText("Opening hours")).toBeVisible();
  await drawer.getByLabel("Move to").selectOption({ label: "Day 3" });
  await expect(page.getByText("Moved to Day 3.")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(day2.getByText(/^Nothing here yet/)).toBeVisible();
});

test("a pasted map link or 'lat, lng' adds a pin; dropping a pin on the map works too", async ({ page }) => {
  await signIn(page, "You");
  await BUSAN_TRIP(page);
  await page.getByRole("button", { name: "Add a place to Day 1" }).click();
  const box = page.getByRole("combobox", { name: "Add a place to Day 1" });
  await box.fill("https://www.google.com/maps/place/Haeundae+Beach/@35.15,129.15,15z/data=!3d35.1587!4d129.1604");
  await page.getByRole("option", { name: /Haeundae Beach \(from the Google Maps link\)/ }).click();
  await box.fill("35.0975, 129.0106");
  await page.getByRole("option", { name: /Pin at 35.0975, 129.0106/ }).click();
  const day1 = page.locator("section[id^=day-]").first();
  await expect(day1.getByRole("button", { name: "Haeundae Beach", exact: true })).toBeVisible();
  await expect(day1.getByRole("button", { name: "Dropped pin", exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Drop a pin on the map" }).click();
  await expect(page.getByText(/Click the map to drop a pin into Day 1/)).toBeVisible();
  const map = page.getByRole("region", { name: "Trip map" });
  await map.click({ position: { x: 200, y: 200 } });
  const drawer = page.getByRole("dialog");
  await expect(drawer.getByLabel("Name")).toHaveValue("Dropped pin");
  await drawer.getByLabel("Name").fill("Our guesthouse");
  await drawer.getByLabel("Name").blur();
  await page.keyboard.press("Escape");
  await expect(day1.getByRole("button", { name: "Our guesthouse", exact: true })).toBeVisible();
  await expect(page.locator("[data-map-pin]")).toHaveCount(3);
  await expect(page.locator("[data-rendered-pins]")).toHaveAttribute("data-rendered-pins", "3", { timeout: 20_000 }); // drawn by the map layer
});

test("viewers get no add or edit controls", async ({ page }) => {
  await signIn(page, "Priya", "/trips/5a368685-8938-4b47-9378-e23925aa85f3");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Add a place to/ })).toHaveCount(0);
  await page.locator("section[id^=day-]").first().getByRole("button", { name: "Senso-ji" }).click();
  await expect(page.getByRole("dialog").getByText(/can view this trip but not change it/)).toBeVisible();
  await expect(page.getByRole("dialog").getByRole("button", { name: "Remove from trip" })).toHaveCount(0);
});

test("search keeps to the day's prefecture in Japan until it's told otherwise, and remembers it", async ({ page }) => {
  await signIn(page, "Maya", JAPAN);
  await page.getByRole("button", { name: /^Add a place to Day 1/ }).click();
  const box = page.getByRole("combobox", { name: /^Add a place to Day 1/ });
  const where = page.getByLabel("Search in");
  await expect(where).toHaveValue("area");
  await expect(where.locator("option")).toHaveText(["Tokyo", "Japan", "Anywhere"]);
  await box.fill("Kinkaku");
  await expect(page.getByText("Nothing found in Tokyo.")).toBeVisible();
  await page.getByRole("button", { name: "Search all of Japan" }).click();
  await expect(page.getByRole("option", { name: /Kinkaku-ji/ })).toBeVisible();
  await box.fill("Gwangjang");
  await page.getByRole("button", { name: "Search anywhere" }).click();
  await expect(page.getByRole("option", { name: /Gwangjang Market/ })).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: /^Add a place to Day 1/ }).click();
  await expect(where).toHaveValue("world");
});

test("+ adds what was typed as a stop without a pin, found or not (D134)", async ({ page }) => {
  await signIn(page, "You");
  await BUSAN_TRIP(page);
  await page.getByRole("button", { name: "Add a place to Day 1" }).click();
  const box = page.getByRole("combobox", { name: "Add a place to Day 1" });
  const plus = page.getByRole("button", { name: "Add this name without a pin" });
  await expect(plus).toBeDisabled();
  await box.fill("Grandma's noodle stall");
  await plus.click();
  await expect(box).toHaveValue("");
  await box.fill("Zzyzx rooftop");
  await expect(page.getByText(/^Nothing found/)).toBeVisible();
  await box.press("Enter");
  const day1 = page.locator("section[id^=day-]").first();
  for (const name of ["Grandma's noodle stall", "Zzyzx rooftop"]) await expect(day1.getByRole("button", { name, exact: true })).toBeVisible();
  await expect(page.locator("[data-map-pin]")).toHaveCount(0);
  await page.reload();
  await day1.getByRole("button", { name: "Zzyzx rooftop", exact: true }).click();
  await expect(page.getByRole("dialog").getByRole("textbox", { name: "Name" })).toHaveValue("Zzyzx rooftop");
  await page.keyboard.press("Escape");
  // a phone: the button stays beside the box
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Add a place to Day 1" }).click();
  await expect(plus).toBeInViewport();
});
