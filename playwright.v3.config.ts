import { existsSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";

/**
 * v3 end-to-end suite (master prompt §13): the critical paths with EVERY v3
 * feature flag on, as the owner will run them, against a DEMO_MODE production
 * build. Desktop and mobile, light and dark.
 *
 *   V3 build:  pnpm build:v3   (sets the flags below at build time)
 *   Run:       pnpm test:e2e:v3
 *
 * The flags are build-time (NEXT_PUBLIC_*), so the build and the server must
 * use the same set: V3_FLAGS is the single list.
 */
export const V3_FLAGS: Record<string, string> = {
  DEMO_MODE: "1",
  NEXT_PUBLIC_FLAG_TRUST_V3: "1",
  NEXT_PUBLIC_FLAG_DATA_V3: "1",
  NEXT_PUBLIC_FLAG_CONTENT_V3: "1",
  NEXT_PUBLIC_FLAG_ANALYSIS_V3: "1",
  NEXT_PUBLIC_FLAG_VIDEO_V3: "1",
  NEXT_PUBLIC_FLAG_UX_V3: "1",
  NEXT_PUBLIC_FLAG_LAYOUT_V3: "1",
  NEXT_PUBLIC_FLAG_HOME_V3: "1",
  NEXT_PUBLIC_FLAG_SEO_V3: "1",
  NEXT_PUBLIC_FLAG_DIST_V3: "1",
};

const PORT = 3212;
// The pre-installed Chromium in Claude's sandbox; CI installs its own.
const SANDBOX_CHROMIUM = "/opt/pw-browsers/chromium";
const launchOptions = existsSync(SANDBOX_CHROMIUM)
  ? { executablePath: SANDBOX_CHROMIUM }
  : {};

const themes = ["light", "dark"] as const;
const forms = [
  { name: "desktop", device: devices["Desktop Chrome"] },
  { name: "mobile", device: devices["Pixel 7"] },
];

export default defineConfig({
  testDir: "./e2e/v3",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["line"], ["html", { open: "never" }]] : "line",
  use: { baseURL: `http://localhost:${PORT}`, trace: "off" },
  projects: forms.flatMap((f) =>
    themes.map((theme) => ({
      name: `${f.name}-${theme}`,
      use: { ...f.device, colorScheme: theme, launchOptions },
    })),
  ),
  webServer: {
    command: `pnpm start -p ${PORT}`,
    env: V3_FLAGS,
    port: PORT,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
