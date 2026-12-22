import { defineConfig } from '@playwright/test'

// Browser time zones covered in addition to the default Europe/Rome. The picker must
// show and submit the same value in every zone (see the decisions in
// docs/ai-project-context.md), so the suites that exercise values, forms and sessions
// also run here. Chromium is enough for this matrix; the three engines run in Europe/Rome.
export const timeZoneProjects = [
  { name: 'chromium-utc', timezoneId: 'UTC' },
  { name: 'chromium-new-york', timezoneId: 'America/New_York' },
  { name: 'chromium-kolkata', timezoneId: 'Asia/Kolkata' }
]

const timeZoneSuites = /(values|validity|forms|lifecycle|time-zone|time-range|range-selection|requirements\/.*)\.spec\.js$/

const reporter = process.env.CI ?
  [['list'], ['junit', { outputFile: process.env.PLAYWRIGHT_JUNIT_OUTPUT_FILE || 'test-results/junit/browser.xml' }]] :
  'list'

export default defineConfig({
  testDir: './tests/browser',
  fullyParallel: true,
  workers: 2,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  reporter,
  use: {
    baseURL: 'http://127.0.0.1:4173',
    locale: 'it-IT',
    timezoneId: 'Europe/Rome',
    viewport: { width: 1280, height: 900 },
    trace: 'retain-on-failure'
  },
  projects: [
    ...['chromium', 'firefox', 'webkit'].map(browserName => ({ name: browserName, use: { browserName } })),
    ...timeZoneProjects.map(({ name, timezoneId }) => ({
      name,
      testMatch: timeZoneSuites,
      use: { browserName: 'chromium', timezoneId }
    }))
  ],
  webServer: {
    command: 'vite --host 127.0.0.1 --port 4173 --strictPort',
    url: 'http://127.0.0.1:4173/examples/',
    reuseExistingServer: false
  }
})
