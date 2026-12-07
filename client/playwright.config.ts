import { defineConfig, devices } from '@playwright/test'

// End-to-end tests, `npm run test:e2e`, against the local network and the
// client that e2e/network.ts starts on free ports.
export default defineConfig({
  testDir: 'e2e',
  globalSetup: './e2e/network.ts',
  globalTeardown: './e2e/coverage-report.ts',
  use: { trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? 'dot' : 'list',
})
