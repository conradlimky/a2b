import { expect, type Page } from "@playwright/test";
import { addExif } from "../src/lib/exif.fixture";
import { SEOUL, signIn, test } from "./helpers";

/** A real JPEG from a canvas, with EXIF saying it was taken at Seoul Forest at 10:14 on 28 Dec. */
async function photoAtSeoulForest(page: Page): Promise<Buffer> {
  const b64 = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 1200;
    c.height = 900;
    const g = c.getContext("2d")!;
    g.fillStyle = "#3a7d44";
    g.fillRect(0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.9).split(",")[1];
  });
  const jpeg = new Uint8Array(Buffer.from(b64, "base64"));
  return Buffer.from(addExif(jpeg, { le: true, stamp: "2026:12:28 10:14:00", lat: [37, 32, 40.0, "N"], lng: [127, 2, 20.0, "E"] }));
}

test.describe("Photos on stops (M16)", () => {
  test("EXIF picks the day and stop; a caption and the stop show on the public journal; no EXIF is uploaded", async ({ page, context }) => {
    await signIn(page, "You", SEOUL);
    await page.getByRole("tab", { name: "Journal", exact: true }).click();
    // added from Day 1, but it was taken on Day 3
    await page.locator('input[type=file][id^="photos-"]').setInputFiles({ name: "forest.jpg", mimeType: "image/jpeg", buffer: await photoAtSeoulForest(page) });
    await expect(page.getByText("forest.jpg was taken on Day 3, so it's there.")).toBeVisible();

    await page.getByLabel("Day", { exact: true }).selectOption({ index: 2 });
    const photo = page.locator("[data-journal-photo]");
    await expect(photo).toHaveCount(1);
    const stop = photo.getByRole("combobox", { name: /^Stop for/ });
    await expect(stop.locator("option:checked")).toHaveText("Seoul Forest");
    const caption = photo.getByRole("textbox", { name: /^Caption for/ });
    await caption.fill("Frozen pond, nobody else around");
    await caption.blur();

    // on the wrong day: move it away, follow it, and bring it back
    await stop.selectOption({ label: "Day 5" });
    await expect(page.getByText("Moved to Day 5.")).toBeVisible();
    await expect(photo).toHaveCount(0);
    await page.getByLabel("Day", { exact: true }).selectOption({ index: 4 });
    await expect(photo.getByRole("textbox", { name: /^Caption for/ })).toHaveValue("Frozen pond, nobody else around");
    await expect(stop.locator("option:checked")).toHaveText("Not at a stop");
    await stop.selectOption({ label: "Day 3" });
    await page.getByLabel("Day", { exact: true }).selectOption({ index: 2 });
    await stop.selectOption({ label: "Seoul Forest" });

    // removing asks first
    await photo.getByRole("button", { name: /^Remove/ }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Cancel" }).click();
    await expect(photo).toHaveCount(1);

    // the uploaded copy has no EXIF (fixture keeps it as a data URL)
    const src = await photo.locator("img").getAttribute("src");
    expect(src).toMatch(/^data:image\/jpeg;base64,/);
    expect(Buffer.from(src!.split(",")[1], "base64").includes(Buffer.from("Exif"))).toBe(false);

    await page.getByRole("checkbox", { name: "Public journal link" }).check();
    const url = await page.locator("[data-journal-url]").inputValue();
    const other = await context.newPage();
    await other.goto(url);
    const fig = other.locator("[data-public-photo]");
    await expect(fig).toContainText("Frozen pond, nobody else around");
    await expect(fig).toContainText("At Seoul Forest");
  });
});
