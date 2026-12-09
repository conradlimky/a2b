import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;
// Point at a running server (e.g. E2E_BASE_URL=http://localhost:3000) to skip the build.
const BASE = process.env.E2E_BASE_URL;

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: { baseURL: BASE ?? `http://localhost:${PORT}`, trace: "on-first-retry" },
  projects: [
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"] },
      testIgnore: /phone\.spec/,
    },
    { name: "phone", use: { ...devices["Pixel 7"] }, testMatch: /phone\.spec/ },
  ],
  // A production build, as in CI (next dev allows only one dev server per project folder).
  webServer: BASE
    ? undefined
    : {
        command: `npm run build && npx next start -p ${PORT}`,
        port: PORT,
        reuseExistingServer: !process.env.CI,
        timeout: 300_000,
        // always the in-browser demo backend, whatever .env.local says
        env: { NEXT_PUBLIC_DATA_SOURCE: "fixture" },
      },
});
