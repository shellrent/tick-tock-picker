import config from './playwright.config.mjs'

// The built documentation site (npm run docs:build), served by vitepress preview on port 4185.
export default {
  ...config,
  testDir: './tests/site',
  outputDir: 'test-results/site',
  use: { ...config.use, baseURL: 'http://127.0.0.1:4185', locale: 'en-US', timezoneId: 'Europe/Rome' },
  webServer: {
    command: 'vitepress preview --port 4185',
    url: 'http://127.0.0.1:4185/',
    reuseExistingServer: false
  }
}
