import { expect, type Page } from "@playwright/test";
import { hexToRgb, JAPAN, signIn, signOut, test } from "./helpers";

/**
 * Two tabs of one browser are two people in demo mode: each tab keeps its own signed-in user,
 * and writes reach the other tab over a BroadcastChannel.
 */
const day = (page: Page, n: number) => page.locator("section[id^=day-]").nth(n - 1);
/**
 * Times, inside the watching page, from the moment the other tab's write lands (the demo store's
 * bus) to the moment `done()` holds. Excludes the writer's own speed and test-runner overhead.
 */
async function armLatency(page: Page, key: string, done: () => boolean) {
  await page.evaluate(
    ([key, src]) => {
      const w = window as unknown as Record<string, { from?: number; to?: number }>;
      const rec = (w[`lat-${key}`] = {} as { from?: number; to?: number });
      const check = new Function(`return (${src})()`) as () => boolean;
      const bus = new BroadcastChannel("a2b-fixture");
      bus.onmessage = () => (rec.from ??= performance.now());
      const obs = new MutationObserver(() => {
        if (rec.from != null && check()) {
          rec.to = performance.now();
          obs.disconnect();
          bus.close();
        }
      });
      obs.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true });
    },
    [key, done.toString()] as const,
  );
}
const latency = (page: Page, key: string) =>
  page.evaluate((key) => {
    const r = (window as unknown as Record<string, { from?: number; to?: number }>)[`lat-${key}`];
    return r.to! - r.from!;
  }, key);

test.describe("collaboration", () => {
  // one at a time, in order (see the "collab" project in playwright.config.ts)
  test.describe.configure({ mode: "default" });
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1400, height: 900 });
  });

  test("Maya and Ken see each other, the stop Ken has open, and his edits within 1 s", async ({ page, context }) => {
    await signIn(page, "Maya", JAPAN);
    const ken = await context.newPage();
    await ken.setViewportSize({ width: 1400, height: 900 });
    await signIn(ken, "Ken", JAPAN);

    await expect(page.getByLabel("Ken is looking at this trip")).toBeVisible();
    await expect(ken.getByLabel("Maya is looking at this trip")).toBeVisible();

    // editing ring on the stop Ken opened
    await day(ken, 1).getByRole("button", { name: "Narita Airport Terminal 1", exact: true }).click();
    await expect(page.locator('li[data-editing="Ken"]')).toContainText("Narita Airport Terminal 1");

    // his rename shows up for Maya within 1 s (in front: Chromium slows timers in hidden tabs)
    await page.bringToFront();
    await armLatency(page, "rename", () => document.body.innerText.includes("Narita T1"));
    const name = ken.getByRole("dialog").getByLabel("Name", { exact: true });
    await name.fill("Narita T1");
    await name.press("Tab");
    await expect(day(page, 1).getByRole("button", { name: "Narita T1", exact: true })).toBeVisible();
    expect(await latency(page, "rename")).toBeLessThan(1000);
    await ken.keyboard.press("Escape");
    await expect(page.locator("li[data-editing]")).toHaveCount(0);

    // §4.9, collaborator half: Ken recolours day 2, Maya's pins and header follow within 1 s
    await armLatency(page, "colour", () => {
      const dot = document.querySelector("[data-day-chip='2'] i");
      return !!dot && getComputedStyle(dot).backgroundColor === "rgb(225, 29, 72)";
    });
    await day(ken, 2).getByRole("button", { name: "Change day 2 colour" }).click();
    const hex = ken.getByRole("textbox", { name: "Hex" });
    await hex.fill("#E11D48");
    await hex.press("Enter");
    const red = hexToRgb("#E11D48");
    await page.bringToFront();
    await expect(day(page, 2).getByRole("button", { name: "Change day 2 colour" }).locator("i")).toHaveCSS("background-color", red);
    await expect(page.locator("[data-day-chip='2'] i")).toHaveCSS("background-color", red);
    expect(await latency(page, "colour")).toBeLessThan(1000);

    // and the activity feed names him
    await page.getByRole("tab", { name: "Overview" }).click();
    const feed = page.getByRole("list", { name: "Activity" });
    await expect(feed).toContainText("Ken edited Tokyo: Shibuya and Harajuku"); // day 2 by its title
    await expect(feed).toContainText("Ken edited Narita T1");
  });

  test("two people typing in one note both survive", async ({ page, context }) => {
    await signIn(page, "Maya", JAPAN);
    const ken = await context.newPage();
    await ken.setViewportSize({ width: 1400, height: 900 });
    await signIn(ken, "Ken", JAPAN);
    await expect(page.getByLabel("Ken is looking at this trip")).toBeVisible();

    // stop notes (D61): both open Kiyomizu-dera's details
    const notes = async (p: Page) => {
      await day(p, 3).getByRole("button", { name: "Kiyomizu-dera", exact: true }).click();
      return p.getByRole("dialog").getByRole("textbox", { name: "Notes" });
    };
    const mine = await notes(page);
    const his = await notes(ken);
    await page.bringToFront();
    await mine.pressSequentially("Maya: book the tea ceremony. ");
    await expect(his).toHaveValue("Maya: book the tea ceremony. ");
    // both type at once, at opposite ends
    await his.press("ControlOrMeta+End");
    await mine.press("ControlOrMeta+Home");
    await Promise.all([mine.pressSequentially("[M] ", { delay: 30 }), his.pressSequentially("Ken: JR pass. ", { delay: 30 })]);
    for (const p of [mine, his]) {
      await expect(p).toHaveValue(/\[M\] /);
      await expect(p).toHaveValue(/Ken: JR pass\. /);
      await expect(p).toHaveValue(/Maya: book the tea ceremony\. /);
    }
    // saved: a fresh tab loads the merged text
    const third = await context.newPage();
    await signIn(third, "Priya", JAPAN);
    await day(third, 3).getByRole("button", { name: "Kiyomizu-dera", exact: true }).click();
    const saved = third.locator("[data-notes-view]");
    await expect(saved).toContainText("Ken: JR pass.");
    await expect(saved).toContainText("[M]");
  });

  test("a viewer comments with an @mention; Ken sees it flagged", async ({ page, context }) => {
    await signIn(page, "Priya", JAPAN);
    await day(page, 1).getByRole("button", { name: "Narita Airport Terminal 1", exact: true }).click();
    const box = page.getByRole("combobox", { name: "New comment" });
    await box.pressSequentially("Can @K");
    await page.getByRole("option", { name: "@Ken" }).click();
    await box.pressSequentially("meet us at arrivals?");
    await page.getByRole("button", { name: "Post" }).click();
    await expect(page.locator("[data-comment]")).toContainText("Can @Ken meet us at arrivals?");

    const ken = await context.newPage();
    await signIn(ken, "Ken", JAPAN);
    const row = day(ken, 1).locator("li[data-item]").filter({ hasText: "Narita Airport Terminal 1" });
    await expect(row.getByLabel("1 comment")).toBeVisible();
    await day(ken, 1).getByRole("button", { name: "Narita Airport Terminal 1", exact: true }).click();
    await expect(ken.locator("[data-comment]")).toContainText("mentioned you");
    await expect(ken.getByRole("button", { name: "Delete comment by Priya" })).toHaveCount(0);
    // and the bell says so (M10)
    await ken.keyboard.press("Escape");
    await ken.getByRole("button", { name: "Notifications, 1 unread" }).click();
    const n = ken.locator("[data-notification=mention]");
    await expect(n).toContainText(/Priya mentioned you on .*Japan/);
    await expect(n).toContainText("Narita Airport Terminal 1: “Can @Ken meet us at arrivals?”");
    await ken.getByRole("button", { name: "Mark all read" }).click();
    await expect(ken.getByRole("button", { name: "Notifications", exact: true })).toBeVisible();
  });

  test("invite by link, change a role, hand over ownership", async ({ page }) => {
    await signIn(page, "Maya", JAPAN);
    await page.getByRole("tab", { name: "Overview" }).click();
    await page.getByRole("textbox", { name: "Email to invite" }).fill("nia@example.com");
    await page.getByRole("combobox", { name: "Role", exact: true }).selectOption("viewer");
    await page.getByRole("button", { name: "Invite" }).click();
    await expect(page.getByRole("button", { name: "Copy invite link for nia@example.com" })).toBeVisible();
    const token = await page.evaluate(() => {
      const s = JSON.parse(localStorage.getItem("a2b.fixture.v6")!);
      const t = s.trips.find((x: { trip: { id: string } }) => x.trip.id.startsWith("5a36"));
      return t.members.find((m: { inviteEmail: string }) => m.inviteEmail === "nia@example.com").inviteToken as string;
    });

    // Nia opens the link, makes a local account with the invited email, joins
    await signOut(page);
    await page.goto(`/invite/${token}`);
    await expect(page.getByText("Maya invited you to")).toBeVisible();
    await page.getByRole("link", { name: "Sign in to accept" }).click();
    await page.getByLabel("Your name").fill("Nia");
    await page.getByLabel("Email").last().fill("nia@example.com");
    await page.getByRole("button", { name: "Create and sign in" }).click();
    await expect(page).toHaveURL(new RegExp(`/invite/${token}$`));
    await page.getByRole("button", { name: "Join the trip" }).click();
    await expect(page).toHaveURL(new RegExp(`${JAPAN}$`));
    await page.getByRole("tab", { name: "Overview" }).click();
    await expect(page.getByText("You can view this trip.")).toBeVisible();
    await page.goto(`/invite/${token}`);
    await expect(page.getByText("This invite has been used or withdrawn.")).toBeVisible();

    // back to Maya: Nia becomes an editor, Ken becomes the owner
    await signIn(page, "Maya", JAPAN);
    await page.getByRole("tab", { name: "Overview" }).click();
    await page.getByRole("combobox", { name: "Role for Nia" }).selectOption("editor");
    await expect(page.locator('[data-member="Nia"]')).toContainText("Editor");
    await page.getByRole("button", { name: "Make Ken the owner" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Make owner" }).click();
    await expect(page.locator('[data-member="Ken"]')).toContainText("Owner");
    await expect(page.locator('[data-member="Maya"]')).toContainText("Editor");
    await expect(page.getByRole("combobox", { name: /^Role for/ })).toHaveCount(0);
    const activity = page.getByRole("list", { name: "Activity" });
    await expect(activity).toContainText("Nia joined the trip");
  });

  test("a share link opens a read-only copy without signing in", async ({ page }) => {
    await signIn(page, "Maya", JAPAN);
    await page.getByRole("tab", { name: "Overview" }).click();
    await page.getByLabel("Anyone with the link can view").check();
    const url = await page.getByRole("textbox", { name: "Share link" }).inputValue();
    expect(url).toMatch(/\/s\/[\w-]{22}$/);

    // the demo keeps data in this browser, so open the link in a signed-out tab of it
    await page.evaluate(() => sessionStorage.setItem("a2b.fixture.tab-user", ""));
    await page.goto(url);
    await expect(page.getByText("Shared view · read-only")).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Japan");
    await expect(page.getByRole("tab")).toHaveText(["Itinerary", "Trip Log"]);
    await expect(page.getByRole("button", { name: /^Drag / })).toHaveCount(0);
    await page.getByRole("tab", { name: "Trip Log" }).click();
    await expect(page.locator("[data-booking]").first()).toBeVisible();
    await expect(page.getByText("Ref. K7Q2ZP")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Add flight", exact: true })).toHaveCount(0);

    // turning it off kills the link
    await signIn(page, "Maya", JAPAN);
    await page.getByRole("tab", { name: "Overview" }).click();
    await page.getByLabel("Anyone with the link can view").uncheck();
    await page.goto(url);
    await expect(page.getByText("This link is off or doesn't exist.")).toBeVisible();
  });

  test("tabbing through the price field keeps a tripmate's newer price", async ({ page, context }) => {
    await signIn(page, "Maya", JAPAN);
    await page.getByRole("tab", { name: "Shopping" }).click();
    await page.getByLabel("Add something to buy").fill("Umbrella, 3000");
    await page.keyboard.press("Enter");
    await page.locator('[data-buy="Umbrella"]').getByRole("button", { name: "Edit Umbrella" }).click();
    const price = page.getByLabel("Your price, each");
    await expect(price).toHaveValue("3000");

    const ken = await context.newPage();
    await signIn(ken, "Ken", JAPAN);
    await ken.getByRole("tab", { name: "Shopping" }).click();
    await expect(ken.locator("[data-cart-scene=flat], [data-cart-scene=ready]")).toBeVisible();
    await ken.locator('[data-buy="Umbrella"]').getByRole("button", { name: "Edit Umbrella" }).click();
    await ken.getByLabel("Your price, each").fill("5000");
    await ken.keyboard.press("Enter");

    await page.bringToFront();
    await expect(price).toHaveValue("5000");
    await price.focus();
    await price.blur();
    await page.reload();
    await page.getByRole("tab", { name: "Shopping" }).click();
    await expect(page.locator('[data-buy="Umbrella"]')).toContainText("5,000");
  });

  test("passing through a stop's fields keeps a tripmate's newer name and time", async ({ page, context }) => {
    await signIn(page, "Maya", JAPAN);
    await day(page, 3).getByRole("button", { name: "Tokyo Station", exact: true }).click();
    const drawer = page.getByRole("dialog");
    await expect(drawer.getByLabel("Name", { exact: true })).toHaveValue("Tokyo Station");

    const ken = await context.newPage();
    await signIn(ken, "Ken", JAPAN);
    await day(ken, 3).getByRole("button", { name: "Tokyo Station", exact: true }).click();
    const his = ken.getByRole("dialog");
    for (const [label, value] of [["Start", "11:20"], ["Minutes there", "25"], ["Name", "Tokyo Station, Yaesu side"]]) {
      await his.getByLabel(label, { exact: true }).fill(value);
      await his.getByLabel(label, { exact: true }).blur();
    }

    await page.bringToFront();
    await expect(day(page, 3)).toContainText("11:20–11:45");
    for (const label of ["Start", "Minutes there", "Name"]) {
      await drawer.getByLabel(label, { exact: true }).focus();
      await drawer.getByLabel(label, { exact: true }).blur();
    }
    await expect(drawer.getByLabel("Name", { exact: true })).toHaveValue("Tokyo Station, Yaesu side");
    // an emptied name goes back to the one that's kept
    await drawer.getByLabel("Name", { exact: true }).fill("");
    await drawer.getByLabel("Name", { exact: true }).blur();
    await expect(drawer.getByLabel("Name", { exact: true })).toHaveValue("Tokyo Station, Yaesu side");
    await page.reload();
    await expect(day(page, 3)).toContainText("11:20–11:45");
    await expect(day(page, 3).getByRole("button", { name: "Tokyo Station, Yaesu side", exact: true })).toBeVisible();
  });
});
