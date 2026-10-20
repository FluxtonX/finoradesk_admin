import { defineConfig, devices } from "@playwright/test";
const channel =
  process.env.PLAYWRIGHT_BROWSER_CHANNEL === "chromium" ? undefined : "chrome";
export default defineConfig({
  testDir: "tests/browser",
  workers: 1,
  fullyParallel: false,
  timeout: 45000,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: "http://127.0.0.1:3201",
    channel,
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], channel } },
    {
      name: "mobile",
      use: { ...devices["iPhone 13"], defaultBrowserType: "chromium", channel },
    },
  ],
  webServer: [
    {
      command: "node tests/fixtures/server.mjs",
      url: "http://127.0.0.1:54339/health",
      reuseExistingServer: false,
    },
    {
      command: "npm run dev -- --port 3201",
      url: "http://127.0.0.1:3201",
      reuseExistingServer: false,
      timeout: 120000,
      env: {
        NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54339",
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
          "sb_publishable_isolated_admin_fixture",
        NEXT_PUBLIC_ADMIN_URL: "http://127.0.0.1:3201",
        SUPABASE_SERVICE_ROLE_KEY: "",
      },
    },
  ],
});
