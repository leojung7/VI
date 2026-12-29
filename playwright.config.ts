import { defineConfig, devices } from '@playwright/test';

const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:4173/VI/',
    trace: 'on-first-retry',
  },
  webServer: {
    command: `${npmCmd} run preview --workspace=@vi/website -- --host 127.0.0.1 --port 4173 --strictPort`,
    url: 'http://127.0.0.1:4173/VI/',
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
  projects: [
    {
      name: 'desktop-chrome',
      use: {
        ...devices['Desktop Chrome'],
        ...(process.env.CI ? {} : { channel: 'chrome' }),
      },
    },
    {
      name: 'mobile-chrome',
      use: {
        ...devices['Pixel 7'],
        ...(process.env.CI ? {} : { channel: 'chrome' }),
      },
    },
  ],
});
