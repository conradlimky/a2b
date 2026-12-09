import { defineConfig, devices } from "@playwright/test";

// Opt-in: the collaboration flow against the local Supabase stack (`npx supabase start` first).
const PORT = 3200;
export default defineConfig({
  testDir: "e2e-supabase",
  reporter: "list",
  workers: 1,
  use: { ...devices["Desktop Chrome"], baseURL: `http://localhost:${PORT}` },
  webServer: {
    command: `npm run build && npx next start -p ${PORT}`,
    port: PORT,
    reuseExistingServer: true,
    timeout: 300_000,
    env: { NEXT_PUBLIC_DATA_SOURCE: "supabase" },
  },
});
