import { existsSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";

/**
 * Mizaan 2.0 acceptance suite (master prompt §4 and §11): today's production
 * settings (sample data) plus the Mizaan 2.0 flags, so each workstream's fixes
 * are checked as they would ship. One list of flags; build and server share it.
 *
 *   Build:  pnpm build:m2
 *   Run:    pnpm test:e2e:m2
 */
export const M2_FLAGS: Record<string, string> = {
  DEMO_MODE: "1",
  NEXT_PUBLIC_FLAG_M2_WS1: "1",
  NEXT_PUBLIC_FLAG_M2_WS2: "1",
  NEXT_PUBLIC_FLAG_M2_WS3: "1",
  NEXT_PUBLIC_FLAG_M2_WS4: "1",
  NEXT_PUBLIC_FLAG_M2_WS5: "1",
  NEXT_PUBLIC_FLAG_M2_WS6: "1",
  NEXT_PUBLIC_FLAG_M2_ASK: "1",
  NEXT_PUBLIC_FLAG_M2_WS7: "1",
  NEXT_PUBLIC_FLAG_M2_ACCOUNTS: "1",
  NEXT_PUBLIC_FLAG_M2_PAYMENTS: "1",
  NEXT_PUBLIC_FLAG_M2_WS8: "1",
  // Test-only webhook secret (e2e/m2/payments.spec.ts signs events with it);
  // not a Stripe credential. No Stripe API key is set, so no checkout opens.
  STRIPE_WEBHOOK_SECRET: "whsec_e2e_test_only_not_a_real_secret",
  NEXT_PUBLIC_ADS_MODE: "placeholder",
};

const PORT = 3214;
const SANDBOX_CHROMIUM = "/opt/pw-browsers/chromium";
const launchOptions = existsSync(SANDBOX_CHROMIUM)
  ? { executablePath: SANDBOX_CHROMIUM }
  : {};

export default defineConfig({
  testDir: "./e2e/m2",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["line"], ["html", { open: "never" }]] : "line",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "off",
    // The consent banner (WS7) is answered "no" so it never covers a control;
    // e2e/m2/ws7.spec.ts tests the banner in a fresh context.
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
    env: M2_FLAGS,
    port: PORT,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
