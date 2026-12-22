import { expect, test } from '@playwright/test'

// The documentation site built from the repository: every page opens without errors and
// its links resolve, the demos create every component, show the values their forms
// submit, follow the light and dark mode of the site and leave nothing behind when the
// page is left.
const PAGES = ['/', '/demos', '/docs/usage', '/docs/component-contract', '/docs/value-contract',
  '/docs/interaction-contract', '/docs/lifecycle-contract', '/docs/style-contract', '/docs/distribution-contract',
  '/CHANGELOG']

const watchErrors = page => {
  const errors = []
  page.on('pageerror', error => errors.push(`${page.url()}: ${error.message}`))
  // Only the errors of the site: the badges of the README come from other hosts.
  page.on('console', message => message.type() === 'error' && !/^https?:\/\/(?!127\.0\.0\.1)/.test(message.location().url) && errors.push(message.text()))
  return errors
}
const output = (page, id) => page.locator(`output[for="${id}"]`)

test('every page opens without errors and its links to the site resolve', async ({ page, request }) => {
  // Ten pages and every link of them: longer than the default timeout in Firefox.
  test.setTimeout(120_000)
  const errors = watchErrors(page)
  const links = new Set()
  for (const path of PAGES) {
    const response = await page.goto(path)
    expect(response.status(), path).toBe(200)
    // VitePress prefetches the pages linked from this one: leaving before they arrive
    // makes Firefox abort them and report it as an error of the page.
    await page.waitForLoadState('networkidle')
    await expect(page.locator('h1'), path).toHaveCount(1)
    for (const href of await page.locator('a[href^="/"]').evaluateAll(anchors => anchors.map(anchor => anchor.getAttribute('href')))) {
      links.add(href.split('#')[0])
    }
  }
  for (const link of links) {
    expect((await request.get(link)).status(), link).toBe(200)
  }
  // The Markdown links to tests, examples and internal documents point to GitHub.
  await page.goto('/docs/interaction-contract')
  const tests = await page.locator('a[href*="/tests/"]').evaluateAll(anchors => anchors.map(anchor => anchor.href))
  expect(tests.length).toBeGreaterThan(0)
  expect(tests.every(href => href.startsWith('https://github.com/shellrent/tick-tock-picker/blob/main/tests/'))).toBe(true)
  expect(errors).toEqual([])
})

test('the home page shows the cover instead of the README logo', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('img.site-cover')).toBeVisible()
  await expect(page.locator('.readme-logo')).toBeHidden()
})

test('the demos create every component and show the values their forms submit', async ({ page }) => {
  const errors = watchErrors(page)
  await page.goto('/demos')
  await expect(output(page, 'demo-arrival')).toHaveText('arrival=12/24/2026')
  await expect(output(page, 'demo-appointment')).toHaveText('appointment=12/18/2026 09:30 AM')
  await expect(output(page, 'demo-week')).toHaveText('week=2026-W51\nfrom_quarter=2026-Q1\nto_quarter=2026-Q2')
  await expect(output(page, 'demo-time')).toHaveText('meeting=09:30\nalarm=07:15 AM')
  await expect(output(page, 'demo-hours')).toHaveText('shift_from=22:00\nshift_to=06:00\nopens=09:00\ncloses=13:00')

  // The accessible names of the days are short Intl dates; some engines pad the day.
  // A day picked in the calendar of the popup is what the form submits; Reset restores
  // the value written in the HTML.
  await page.locator('#demo-arrival').click()
  await page.getByRole('dialog').getByRole('gridcell', { name: /^12\/30\/2026$/ }).click()
  await expect(page.locator('#demo-arrival')).toHaveValue('12/30/2026')
  await expect(output(page, 'demo-arrival')).toHaveText('arrival=12/30/2026')
  await page.getByRole('form', { name: 'Date from HTML' }).getByRole('button', { name: 'Reset' }).click()
  await expect(page.locator('#demo-arrival')).toHaveValue('12/24/2026')
  await expect(output(page, 'demo-arrival')).toHaveText('arrival=12/24/2026')

  // The calendar has no field: the demo shows its event.
  const calendar = page.locator('#demo-calendar')
  await calendar.scrollIntoViewIfNeeded()
  await calendar.getByRole('gridcell', { name: /^12\/0?9\/2026$/ }).click()
  await expect(output(page, 'demo-calendar')).toHaveText('startDateChange: 2026-12-09')
  expect(errors).toEqual([])
})

test('the demos follow the dark mode and are disposed when the page is left', async ({ page }) => {
  const errors = watchErrors(page)
  await page.goto('/demos')
  await expect(output(page, 'demo-arrival')).toHaveText('arrival=12/24/2026')
  await expect(page.locator('html')).toHaveAttribute('data-tick-tock-theme', 'light')
  await page.locator('.VPNavBarAppearance .VPSwitchAppearance').click()
  await expect(page.locator('html')).toHaveAttribute('data-tick-tock-theme', 'dark')

  await page.locator('#demo-arrival').click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.locator('.VPNavBar').getByRole('link', { name: 'Guide' }).click()
  await expect(page).toHaveURL(/\/docs\/usage$/)
  // The router changes the address before it loads the page: wait for the new page.
  await expect(page.getByRole('heading', { level: 1, name: 'Usage guide' })).toBeVisible()
  expect(await page.evaluate(() => ({
    pickers: document.querySelectorAll('[class*="tick-tock-"]').length,
    dialogs: document.querySelectorAll('[role="dialog"]').length
  }))).toEqual({ pickers: 0, dialogs: 0 })
  expect(errors).toEqual([])
})
