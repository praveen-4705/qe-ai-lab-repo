import { defineConfig, devices } from '@playwright/test';

const ciReporters: Parameters<typeof defineConfig>[0]['reporter'] = [
  ['list'],
  ['blob', { outputDir: 'blob-report' }],
];

const localReporters: Parameters<typeof defineConfig>[0]['reporter'] = [
  ['list'],
  ['html', { open: 'never' }],
  ['json', { outputFile: 'test-result.json' }],
];

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? ciReporters : localReporters,
  use: {
    baseURL: 'http://localhost:3000',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'] },
    },
    {
      name: 'webkit',
      use: { ...devices['Desktop Safari'] },
    },
  ],
});