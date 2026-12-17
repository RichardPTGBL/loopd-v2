import { defineConfig } from "@playwright/test";

const port = 3107;

/** Run `pnpm build` first. Update baselines with `pnpm test:e2e --update-snapshots`. */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  retries: 0,
  use: {
    baseURL: `http://localhost:${port}`,
    locale: "en-GB",
    timezoneId: "UTC",
    colorScheme: "light",
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  },
  expect: { toHaveScreenshot: { animations: "disabled", caret: "hide", maxDiffPixelRatio: 0.005 } },
  webServer: {
    command: `pnpm exec next start -p ${port}`,
    url: `http://localhost:${port}/sign-in`,
    reuseExistingServer: true,
  },
});
