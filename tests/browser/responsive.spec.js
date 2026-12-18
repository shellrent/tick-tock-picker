import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => page.goto('/tests/browser/fixtures/distribution.html'))

async function create(page, config = {}) {
  await page.evaluate(async config => {
    const { DateRangePicker } = await import('/js/index.esm.js')
    document.getElementById('app').innerHTML = '<div id="picker"></div><button id="after">After</button>'
    window.picker = new DateRangePicker('#picker', { locale: 'en-GB', calendarDate: '2026-10-01',
      startDate: '2026-10-23 09:30:00', endDate: '2026-10-30 11:00:00',
      format: 'Y-m-d H:i', footer: true, ...config })
    window.picker.show()
  }, config)
}

for (const container of [false, true]) {
  test(`resize preserves the focused date, endpoint time controls, and cancellation snapshot, container=${container}`, async ({ page }) => {
    await create(page, { container })
    const cellName = /^(7, )?0?7\/11\/2026$/
    await page.getByRole('gridcell', { name: cellName, exact: true }).locator('visible=true').last().focus()
    await page.setViewportSize({ width: 360, height: 640 })
    await expect(page.getByRole('grid')).toHaveCount(1)
    await expect(page.getByRole('gridcell', { name: cellName, exact: true }).last()).toBeFocused()
    await expect(page.getByRole('combobox', { name: 'Hours', exact: true })).toHaveCount(2)
    await page.setViewportSize({ width: 1024, height: 768 })
    await expect(page.getByRole('grid')).toHaveCount(2)
    await expect(page.getByRole('gridcell', { name: cellName, exact: true }).first()).toBeFocused()
    await page.keyboard.press('Enter')
    await page.keyboard.press('Escape')
    expect(await page.evaluate(() => [window.picker._startDate.day, window.picker._endDate.day])).toEqual([23, 30])
    await expect(page.getByRole('dialog')).toBeHidden()
  })
}

test('resize keeps the same input, its pending text, timer, and native invalid state', async ({ page }) => {
  await create(page, { inputOnChangeDelay: 250 })
  const input = page.locator('#picker input').first()
  // en-GB uses the default format Y-m-d with H:i (#10).
  await input.fill('2026-02-31 09:30')
  await page.evaluate(() => { window.originalInput = window.picker._startInput })
  await page.setViewportSize({ width: 360, height: 640 })
  await expect(page.getByRole('grid')).toHaveCount(1)
  await expect(input).toHaveValue('2026-02-31 09:30')
  await expect(input).toHaveAttribute('aria-invalid', 'true')
  await expect(input).toBeFocused()
  expect(await page.evaluate(() => window.originalInput === window.picker._startInput)).toBe(true)
  await input.fill('2026-10-24 09:30')
  await page.setViewportSize({ width: 1024, height: 768 })
  await expect(page.getByRole('grid')).toHaveCount(2)
  await expect.poll(() => page.evaluate(() => window.picker._startDate.day)).toBe(24)
  await input.press('Escape')
  await expect(input).toHaveValue('2026-10-23 09:30')
})

test.describe('touch and narrow screens', () => {
  test.use({ hasTouch: true, viewport: { width: 320, height: 568 } })
  for (const container of [false, true]) {
    test(`calendar, presets, footer, and range fields fit a narrow touch viewport, container=${container}`, async ({ page }) => {
      await create(page, { container, showWeekNumber: true, ranges: { 'A preset with a deliberately long descriptive label': ['2026-10-23 00:00:00', '2026-10-30 00:00:00'] } })
      const menu = page.getByRole('dialog')
      await expect(page.getByRole('grid')).toHaveCount(1)
      await expect.poll(async () => {
        const box = await menu.boundingBox()
        return box.x >= -1 && box.x + box.width <= 321 && box.height <= 568
      }).toBe(true)
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= 320)).toBe(true)
      const trigger = page.getByRole('button', { name: 'Choose date range', exact: true })
      const box = await trigger.boundingBox()
      expect(box.width).toBeGreaterThanOrEqual(44)
      expect(box.height).toBeGreaterThanOrEqual(44)
      await page.getByRole('gridcell', { name: '24/10/2026', exact: true }).tap()
      await page.getByRole('button', { name: 'OK', exact: true }).tap()
      await expect(menu).toBeHidden()
    })
  }
})

test('external popup inherits local RTL for placement and keyboard without changing document direction', async ({ page }) => {
  await create(page, { container: true })
  await page.evaluate(() => { document.getElementById('picker').dir = 'rtl'; window.picker.hide(); window.picker.show() })
  await expect(page.getByRole('dialog')).toHaveCSS('direction', 'rtl')
  expect(await page.evaluate(() => document.documentElement.dir)).not.toBe('rtl')
  await page.getByRole('gridcell', { name: '23/10/2026', exact: true }).focus()
  await page.keyboard.press('ArrowLeft')
  await expect(page.getByRole('gridcell', { name: '24/10/2026', exact: true })).toBeFocused()
  await expect.poll(() => page.getByRole('dialog').getAttribute('data-popper-placement')).toBe('bottom-end')
})
