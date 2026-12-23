// The budgets of the workspace's STACK.md (Quality bar, Performance): the median of three
// runs of each page. `npm run test:perf` runs this with the mobile preset, then desktop.
// Reports stay in .lighthouseci/; nothing is uploaded.
// eslint-disable-next-line @typescript-eslint/no-require-imports -- Lighthouse CI loads this with require()
const { chromium } = require("@playwright/test");

const PORT = 3101;
const atMost = (maxNumericValue) => ["error", { maxNumericValue, aggregationMethod: "median" }];

module.exports = {
  ci: {
    collect: {
      // A page is added here with the change that makes it.
      url: [`http://127.0.0.1:${PORT}/`],
      startServerCommand: `PORT=${PORT} node scripts/start.mjs`,
      startServerReadyPattern: "Ready",
      numberOfRuns: 3,
      // Playwright's Chromium, so that a local run and CI measure with the same browser.
      chromePath: chromium.executablePath(),
      settings: {
        ...(process.env.LH_PRESET ? { preset: process.env.LH_PRESET } : {}),
        // The browser only ever opens this application, on this address.
        chromeFlags: "--headless=new --no-sandbox",
      },
    },
    assert: {
      assertions: {
        "categories:performance": ["error", { minScore: 0.9, aggregationMethod: "median" }],
        "largest-contentful-paint": atMost(2500),
        "cumulative-layout-shift": atMost(0.1),
        "total-blocking-time": atMost(200),
      },
    },
  },
};
