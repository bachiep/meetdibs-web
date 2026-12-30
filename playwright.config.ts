import { defineConfig } from '@playwright/test';
import { env } from 'node:process';

// Runs against the whole system with sample data; see README. Tests change the roles of the same
// sample accounts, so they run one at a time.
export default defineConfig({
  testDir: 'e2e',
  outputDir: 'node_modules/.cache/playwright',
  workers: 1,
  timeout: 15_000,
  expect: { timeout: 4_000 },
  forbidOnly: !!env.CI,
  use: {
    baseURL: env.E2E_URL ?? 'http://localhost:8080',
    screenshot: 'only-on-failure',
    locale: 'vi-VN',
  },
  projects: [
    { name: 'phone', use: { viewport: { width: 360, height: 740 }, hasTouch: true } },
    { name: 'desktop', use: { viewport: { width: 1280, height: 800 } } },
  ],
});
