import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;
const chrome = devices["Desktop Chrome"];

export default defineConfig({
  testDir: "tests",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [["github"], ["list"]] : "list",
  use: { baseURL: `http://127.0.0.1:${PORT}`, trace: "retain-on-failure" },
  projects: [
    // Every test at the three sizes of the Quality bar (workspace STACK.md).
    { name: "laptop", use: { ...chrome, viewport: { width: 1440, height: 900 } } },
    {
      name: "tablet",
      use: { ...chrome, viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true },
      // The drawing tests set their own screen: once in each engine is enough.
      testIgnore: "**/drawing/**",
    },
    {
      name: "phone",
      use: { ...chrome, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
      testIgnore: "**/drawing/**",
    },
    // Page drawing is also compared in the other engines, and what is kept in the database, the
    // photos, and the sky are tried in them (docs/ARCHITECTURE.md, Testing Strategy).
    { name: "firefox", testMatch: ["**/drawing/**", "**/storage.spec.ts", "**/sky.spec.ts", "**/photos.spec.ts"], use: devices["Desktop Firefox"] },
    { name: "webkit", testMatch: ["**/drawing/**", "**/storage.spec.ts", "**/sky.spec.ts", "**/photos.spec.ts"], use: devices["Desktop Safari"] },
  ],
  webServer: {
    command: "node scripts/start.mjs",
    url: `http://127.0.0.1:${PORT}`,
    // The drawing test's own page exists only when asked for.
    env: { PORT: String(PORT), ASTERISM_LAB: "1" },
    reuseExistingServer: false,
  },
});
