import { existsSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";

/**
 * Playwright smoke tests (§6). Five critical paths against the production build.
 * Uses the pre-installed Chromium (no download) and boots `next start`.
 */
const PORT = 3210;
// The pre-installed Chromium in Claude's sandbox; CI installs its own.
const SANDBOX_CHROMIUM = "/opt/pw-browsers/chromium";

export default defineConfig({
  testDir: "./e2e",
  // The v3 suite needs a build with every v3 flag on (playwright.v3.config.ts).
  testIgnore: ["v3/**", "m2/**", "m3/**"],
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: "line",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "off",
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        launchOptions: existsSync(SANDBOX_CHROMIUM)
          ? { executablePath: SANDBOX_CHROMIUM }
          : {},
      },
    },
  ],
  webServer: {
    command: `pnpm start -p ${PORT}`,
    // Smoke and visual tests run against the committed sample data.
    env: { DEMO_MODE: "1" },
    port: PORT,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
