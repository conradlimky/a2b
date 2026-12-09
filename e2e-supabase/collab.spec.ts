import { expect, test, type Browser, type Page } from "@playwright/test";
const J = "5a368685-8938-4b47-9378-e23925aa85f3";
async function as(browser: Browser, email: string): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
  const p = await ctx.newPage();
  await p.goto(`/sign-in?next=/trips/${J}`);
  await p.getByLabel("Email").fill(email);
  await p.getByLabel("Password").fill("a2b-demo-pass");
  await p.locator("form button[type=submit]").click();
  await expect(p).toHaveURL(new RegExp(`/trips/${J}$`), { timeout: 15000 });
  await expect(p.getByRole("heading", { level: 1 })).toContainText("Japan", { timeout: 15000 });
  return p;
}
const day = (p: Page, n: number) => p.locator("section[id^=day-]").nth(n - 1);
/**
 * Collaboration against the local Supabase stack: separate browsers, real sessions, Realtime,
 * RLS. Run with `npm run e2e:supabase` (needs `npx supabase start`). It leaves a day note and a comment behind: `npx supabase db reset` clears them.
 */
test("supabase: realtime, presence, notes, comments, share", async ({ browser }) => {
  test.setTimeout(120_000);
  const maya = await as(browser, "maya@a2b.test");
  const ken = await as(browser, "ken@a2b.test");
  await expect(maya.getByLabel("Ken is looking at this trip")).toBeVisible({ timeout: 10000 });
  await expect(ken.getByLabel("Maya is looking at this trip")).toBeVisible();

  const first = await day(ken, 1).locator("li[data-item] button[aria-haspopup=dialog]").first().innerText();
  await day(ken, 1).getByRole("button", { name: first, exact: true }).click();
  await expect(maya.locator('li[data-editing="Ken"]')).toContainText(first);
  const name = ken.getByRole("dialog").getByLabel("Name", { exact: true });
  const t0 = Date.now();
  await name.fill(first + " (SB)");
  await name.press("Tab");
  await expect(day(maya, 1).getByRole("button", { name: first + " (SB)", exact: true })).toBeVisible();
  console.log(`rename reached Maya ${Date.now() - t0} ms after Ken pressed Tab (includes his save)`);
  // put it back
  await name.fill(first);
  await name.press("Tab");
  await ken.keyboard.press("Escape");

  // notes, both typing
  const open = day(maya, 3).getByRole("button", { name: "Notes for day 3" });
  if (await open.count()) await open.click();
  const mine = day(maya, 3).getByRole("textbox", { name: "Notes for day 3" });
  await mine.click();
  await mine.press("ControlOrMeta+End");
  await mine.pressSequentially(" [maya-sb]");
  const his = day(ken, 3).getByRole("textbox", { name: "Notes for day 3" });
  await expect(his).toHaveValue(/\[maya-sb\]/);
  await his.click();
  await his.press("ControlOrMeta+Home");
  await mine.press("ControlOrMeta+End");
  await Promise.all([mine.pressSequentially(" M2", { delay: 25 }), his.pressSequentially("K2 ", { delay: 25 })]);
  for (const p of [mine, his]) { await expect(p).toHaveValue(/ M2/); await expect(p).toHaveValue(/K2 /); }
  await maya.waitForTimeout(1500); // save
  // comment from Ken mentioning Maya
  await day(ken, 1).getByRole("button", { name: first, exact: true }).click();
  const box = ken.getByRole("combobox", { name: "New comment" });
  await box.pressSequentially("SB @M");
  await ken.getByRole("option", { name: "@Maya" }).click();
  await box.pressSequentially("check this");
  await ken.getByRole("button", { name: "Post" }).click();
  await expect(ken.locator("[data-comment]").last()).toContainText("SB @Maya check this");
  await day(maya, 1).getByRole("button", { name: first, exact: true }).click();
  await expect(maya.locator("[data-comment]").last()).toContainText("mentioned you");
  await maya.keyboard.press("Escape");
  // share link
  await maya.getByRole("tab", { name: "Overview" }).click();
  await maya.getByLabel("Anyone with the link can view").check();
  const url = await maya.getByRole("textbox", { name: "Share link" }).inputValue();
  const anon = await (await browser.newContext()).newPage();
  await anon.goto(url);
  await expect(anon.getByText("Shared view · read-only")).toBeVisible({ timeout: 15000 });
  await expect(anon.getByRole("heading", { level: 1 })).toContainText("Japan");
  await expect(maya.getByRole("list", { name: "Activity" })).toContainText("Ken");
  await maya.getByLabel("Anyone with the link can view").uncheck();
  await anon.reload();
  await expect(anon.getByText("This link is off or doesn't exist.")).toBeVisible({ timeout: 15000 });
});
