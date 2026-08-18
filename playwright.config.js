const { defineConfig, devices } = require('@playwright/test');

module.exports = defineConfig({
  testDir: './tests',
  fullyParallel: true,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://127.0.0.1:3000',
    trace: 'retain-on-failure',
    video: 'retain-on-failure'
  },
  webServer: {
    command: 'npm run dev',
    url: 'http://127.0.0.1:3000',
    reuseExistingServer: !process.env.CI,
    timeout: 30000
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    // For watching a run with your own eyes: slowed down, recorded, one at a
    // time. Use via `npm run test:watch`, never in CI.
    {
      name: 'watch',
      use: {
        ...devices['Desktop Chrome'],
        headless: false,
        video: 'on',
        trace: 'on',
        launchOptions: { slowMo: 700 }
      }
    }
  ]
});
