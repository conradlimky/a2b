import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;
// Point at a running server (e.g. E2E_BASE_URL=http://localhost:3000) to skip the build.
const BASE = process.env.E2E_BASE_URL;
/** Chromium on the Mac's own graphics chip, as people see it (CI has none). */
const GPU = { ...devices["Desktop Chrome"], channel: "chromium", launchOptions: { args: ["--enable-gpu", "--ignore-gpu-blocklist", ...(process.platform === "darwin" ? ["--use-angle=metal"] : [])] } };

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  // the service worker would answer requests that page.route() should see; offline specs allow it
  use: { baseURL: BASE ?? `http://localhost:${PORT}`, trace: "on-first-retry", serviceWorkers: "block" },
  projects: [
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"] },
      testIgnore: /phone\.spec|collab\.spec|perf\.spec|3d\.spec/,
    },
    // Two people in two tabs, timed (< 1 s): runs after the rest, alone, so CPU contention from
    // other browsers doesn't count against the realtime budget.
    {
      name: "collab",
      use: process.env.CI ? { ...devices["Desktop Chrome"] } : GPU, // drawing the city on the processor freezes both tabs
      testMatch: /collab\.spec/,
      dependencies: process.env.CI ? ["desktop"] : ["3d"],
    },
    // Frame rate on the 300-stop trip: last of all, alone, for the same reason.
    {
      name: "perf",
      use: process.env.CI ? { ...devices["Desktop Chrome"] } : GPU,
      testMatch: /perf\.spec/,
      dependencies: ["collab"],
    },
    // The 3D scenes need a graphics chip: Chromium with the Mac's own (skipped on CI, which has none).
    ...(process.env.CI
      ? []
      : [
          {
            name: "3d",
            use: GPU,
            testMatch: /3d\.spec/,
            dependencies: ["desktop"],
          },
        ]),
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
        // always the in-browser demo backend and mock providers, whatever .env.local says
        env: { NEXT_PUBLIC_DATA_SOURCE: "fixture", NEXT_PUBLIC_PROVIDER_SET: "mock", A2B_SAMPLE_TRIP: "1" },
      },
});
