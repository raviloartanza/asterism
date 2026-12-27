// The walk of the main flow (tests/e2e/walk.spec.ts) in the two other engines, which run only
// in CI, each in a job of its own: `npm run test:e2e` leaves them out.
import { defineConfig, devices } from "@playwright/test";
import base from "./playwright.config";

export default defineConfig({
  ...base,
  // Both draw in software there, and are slow at it.
  expect: { timeout: 30_000 },
  projects: [
    // Headless and with no graphics card, Firefox gives no WebGL unless told to: asked, so that
    // the walk may see the 3D book there too. What it got is in the job's log.
    {
      name: "firefox",
      testMatch: "**/walk.spec.ts",
      use: { ...devices["Desktop Firefox"], launchOptions: { firefoxUserPrefs: { "webgl.force-enabled": true } } },
    },
    { name: "webkit", testMatch: "**/walk.spec.ts", use: devices["Desktop Safari"] },
  ],
});
