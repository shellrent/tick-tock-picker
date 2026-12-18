import config from './playwright.config.mjs'

export default {
  ...config,
  testDir: './tests/integrations',
  outputDir: 'test-results/integrations',
  use: { ...config.use, baseURL: 'http://127.0.0.1:4174' },
  webServer: {
    command: 'node tests/integrations/serve.mjs',
    url: 'http://127.0.0.1:4174/vite/examples/vite/index.html',
    reuseExistingServer: false
  }
}
