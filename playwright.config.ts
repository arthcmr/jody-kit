import { defineConfig, devices } from '@playwright/test';

// End-to-end, visual and scenario tests against the BUILT Storybook (6207) and playground (6211).
// Build first: npm run build:storybook && npm run build:play.
// Tags: `@visual` (screenshot baselines, npm run test:visual), `@scenario` (npm run test:scenarios); untagged = e2e.
// Visual baselines are LOCAL (macOS, platform-suffixed) for now; the Docker baseline runner (docs/06 section 4) is a later step.
export const STORYBOOK = 'http://localhost:6207';
export const PLAYGROUND = 'http://localhost:6211';

export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.01, animations: 'disabled' } },
  fullyParallel: true,
  reporter: process.env.CI ? 'line' : [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  outputDir: 'test-results',
  use: {
    baseURL: STORYBOOK,
    timezoneId: 'America/Los_Angeles',
    locale: 'en-US',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    {
      name: 'tablet',
      use: { ...devices['Desktop Chrome'], viewport: { width: 834, height: 1194 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 },
    },
    {
      name: 'phone',
      use: { ...devices['Desktop Chrome'], viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3 },
    },
  ],
  webServer: [
    { command: 'node scripts/serve.mjs storybook-static 6207', url: STORYBOOK, reuseExistingServer: !process.env.CI },
    { command: 'node scripts/serve.mjs playground-dist 6211', url: PLAYGROUND, reuseExistingServer: !process.env.CI },
  ],
});
