import { expect, test } from '@playwright/test'

// Guards the time zone matrix itself: every project must really run in the zone it
// declares, otherwise the value and form suites would silently repeat Europe/Rome.
// Engines may report a legacy alias (Chromium returns Asia/Calcutta for Asia/Kolkata),
// so the check compares UTC offsets in winter and summer instead of zone names.
test('the browser runs in the time zone declared by the project', async ({ page }, testInfo) => {
  await page.goto('/tests/browser/fixtures/distribution.html')
  const expected = testInfo.project.use.timezoneId
  expect(expected).toBeTruthy()
  const offsets = await page.evaluate(timeZone => ['2026-01-15T12:00:00Z', '2026-07-15T12:00:00Z'].map(instant => {
    const offset = zone => new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'longOffset' })
      .formatToParts(new Date(instant)).find(part => part.type === 'timeZoneName').value
    return { local: offset(undefined), expected: offset(timeZone) }
  }), expected)
  for (const { local, expected: declared } of offsets) expect(local).toBe(declared)
})
