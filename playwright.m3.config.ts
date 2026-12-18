import { existsSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";

/**
 * Front page enhancement (Phase 6 check): today's production settings
 * (sample data) with all six m3 switches on, so the brief's "done" list is
 * checked as it would ship.
 *
 *   Build:  pnpm build:m3
 *   Run:    pnpm test:e2e:m3
 */
export const M3_FLAGS: Record<string, string> = {
  DEMO_MODE: "1",
  NEXT_PUBLIC_FLAG_M3_BRAND: "1",
  NEXT_PUBLIC_FLAG_M3_CHARTS: "1",
  NEXT_PUBLIC_FLAG_M3_DESKS: "1",
  NEXT_PUBLIC_FLAG_M3_VIDEO: "1",
  NEXT_PUBLIC_FLAG_M3_FUNDS: "1",
  NEXT_PUBLIC_FLAG_M3_SHARIA: "1",
};

const PORT = 3215;
const SANDBOX_CHROMIUM = "/opt/pw-browsers/chromium";
const launchOptions = existsSync(SANDBOX_CHROMIUM)
  ? { executablePath: SANDBOX_CHROMIUM }
  : {};

export default defineConfig({
  testDir: "./e2e/m3",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["line"], ["html", { open: "never" }]] : "line",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "off",
    storageState: {
      cookies: [
        {
          name: "mi_consent",
          value: "0",
          domain: "localhost",
          path: "/",
          expires: -1,
          httpOnly: false,
          secure: false,
          sameSite: "Lax",
        },
      ],
      origins: [],
    },
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], launchOptions } },
    { name: "mobile", use: { ...devices["Pixel 7"], launchOptions } },
  ],
  webServer: {
    command: `pnpm start -p ${PORT}`,
    env: M3_FLAGS,
    port: PORT,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
