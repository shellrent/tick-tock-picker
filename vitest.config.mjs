import process from 'node:process'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/unit/**/*.test.js'],
    reporters: process.env.CI ?
      ['default', ['junit', { outputFile: 'test-results/junit/unit.xml' }]] :
      ['default'],
    coverage: {
      provider: 'v8',
      include: ['js/src/**/*.js'],
      reporter: ['text-summary', 'html', 'cobertura'],
      reportsDirectory: 'coverage',
      // Unit coverage only: the components are exercised mainly by the Playwright
      // suites, which do not contribute here. The thresholds sit just below the
      // current values to catch regressions and are raised over time. The 90% target
      // applies to the unit and browser coverage merged together (#31).
      thresholds: { statements: 40, branches: 41, functions: 45, lines: 39 }
    }
  }
})
