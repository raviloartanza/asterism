// The walk of the main flow (tests/e2e/walk.spec.ts) in the two other engines, which run only
// in CI, each in a job of its own: `npm run test:e2e` leaves them out.
import { defineConfig, devices } from "@playwright/test";
import base from "./playwright.config";

export default defineConfig({
  ...base,
  // Both draw in software there, and are slow at it.
  expect: { timeout: 30_000 },
  projects: [
    // Headless, Firefox gives no WebGL, and the walk would see only the drawn book: it runs with
    // a window, on the screen that xvfb-run lends it (checks.yml), and is told to use what draws
    // in software. What it got is in the job's log.
    {
      name: "firefox",
      testMatch: "**/walk.spec.ts",
      use: { ...devices["Desktop Firefox"], headless: false, launchOptions: { firefoxUserPrefs: { "webgl.force-enabled": true } } },
    },
    { name: "webkit", testMatch: "**/walk.spec.ts", use: devices["Desktop Safari"] },
  ],
});
