import { execSync } from "node:child_process";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

/**
 * Web push against the local Supabase stack (M21): subscriptions, the claim-once dispatch and the
 * test send, through /api/push. The server runs with PUSH_PROVIDER=mock (see the config): browsers'
 * push services aren't reachable from a headless test, so "sent" means handed to the sender.
 */
const env = Object.fromEntries(
  execSync("npx supabase status -o env", { encoding: "utf8" })
    .split("\n")
    .map((l) => /^(\w+)="?([^"]*)"?$/.exec(l))
    .filter((m): m is RegExpExecArray => !!m)
    .map((m) => [m[1], m[2]]),
);
const URL = env.API_URL;
const signIn = async (email: string) => {
  const c = createClient(URL, env.PUBLISHABLE_KEY || env.ANON_KEY, { auth: { persistSession: false } });
  const { data, error } = await c.auth.signInWithPassword({ email, password: "a2b-demo-pass" });
  if (error) throw error;
  return { c, token: data.session!.access_token, id: data.user!.id };
};

test("supabase: a notification is pushed once to its person's device; test push; settings show the switch", async ({ request, page }) => {
  const maya = await signIn("maya@a2b.test");
  const ken = await signIn("ken@a2b.test");
  const endpoint = `https://push.example/e2e-${Date.now()}`;
  expect((await maya.c.rpc("save_push_subscription", { p_endpoint: endpoint, p_p256dh: "p".repeat(40), p_auth: "a".repeat(16) })).error).toBeNull();

  // a mention for Maya, as the comment trigger would make it
  const admin = createClient(URL, env.SECRET_KEY || env.SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  expect((await admin.from("notifications").insert({ user_id: maya.id, kind: "mention", payload: { actor: "Ken", trip: "Japan", body: "push test" } })).error).toBeNull();

  const push = (token: string, body: object = {}) => request.post("/api/push", { headers: { authorization: `Bearer ${token}` }, data: body });
  expect((await request.post("/api/push", { data: {} })).status()).toBe(401);
  const first = await (await push(ken.token)).json();
  expect(first.sent).toBeGreaterThanOrEqual(1);
  expect((await push(ken.token)).ok()).toBe(true);
  expect((await (await push(ken.token)).json()).sent).toBe(0); // claimed once
  expect(await (await push(maya.token, { test: true })).json()).toMatchObject({ sent: 1 });
  expect(await (await push(ken.token, { test: true })).json()).toMatchObject({ sent: 0 });
  await maya.c.from("push_subscriptions").delete().eq("endpoint", endpoint);

  // the settings switch: a production build with keys offers to turn push on
  // (headless Chromium blocks notifications unless granted, which the switch reports as "blocked")
  await page.context().grantPermissions(["notifications"]);
  await page.goto("/sign-in?next=/settings");
  await page.getByLabel("Email").fill("maya@a2b.test");
  await page.getByLabel("Password").fill("a2b-demo-pass");
  await page.locator("form button[type=submit]").click();
  await expect(page.locator("[data-push-device]")).toHaveAttribute("data-push-device", "off", { timeout: 15000 });
  await expect(page.getByRole("button", { name: "Turn on push" })).toBeVisible();
});
