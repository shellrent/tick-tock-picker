import { expect, test } from '@playwright/test'
import { axeViolations } from './support/axe.js'

test.beforeEach(async ({ page }) => page.goto('/tests/browser/fixtures/distribution.html'))

async function create(page, name = 'DatePicker', config = {}) {
  await page.evaluate(async ({ name, config }) => {
    const api = await import('/js/index.esm.js')
    const host = document.createElement('div')
    host.id = 'picker'
    document.getElementById('app').append(host)
    window.picker = new api[name](host, { locale: 'en-US', calendarDate: '2026-10-01', required: false, ...config })
  }, { name, config })
}

test('calendar grids expose one tab stop, named cells, and full weekday headers', async ({ page }) => {
  await create(page, 'DatePicker', { date: '2026-10-23', footer: true, showWeekNumber: true })
  await page.evaluate(() => window.picker.show())
  const grid = page.getByRole('grid')
  await expect(grid).toHaveCount(1)
  await expect(grid.locator('[tabindex="0"]')).toHaveCount(1)
  await expect(grid.getByRole('columnheader').nth(1)).toHaveAttribute('aria-label', 'Monday')
  await expect(grid.getByRole('gridcell', { name: '10/23/2026', exact: true })).toHaveAttribute('aria-selected', 'true')
})

test('calendar keyboard preserves the day across month/year boundaries and respects RTL', async ({ page }) => {
  await create(page, 'DatePicker', { date: '2026-10-31', footer: true })
  await page.evaluate(() => window.picker.show())
  await page.getByRole('gridcell', { name: '10/31/2026', exact: true }).focus()
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('gridcell', { name: '11/1/2026', exact: true })).toBeFocused()
  await page.keyboard.press('PageDown')
  await expect(page.getByRole('gridcell', { name: '12/1/2026', exact: true })).toBeFocused()
  await page.keyboard.press('Shift+PageDown')
  await expect(page.getByRole('gridcell', { name: '12/1/2027', exact: true })).toBeFocused()
  await page.evaluate(() => document.getElementById('picker').dir = 'rtl')
  await page.keyboard.press('ArrowLeft')
  await expect(page.getByRole('gridcell', { name: '12/2/2027', exact: true })).toBeFocused()
})

for (const name of ['DatePicker', 'DateRangePicker', 'TimePicker']) {
  for (const container of [false, true]) {
    test(`${name} exposes named native controls and an accessible popup, container=${container}`, async ({ page }) => {
      await create(page, name, { footer: true, container, date: '2026-10-23', time: '09:30:00' })
      await page.evaluate(() => window.picker.show())
      await expect(page.getByRole('dialog')).toBeVisible()
      expect(await axeViolations(page, '#app', '[role="dialog"]')).toEqual([])
    })
  }
}

for (const container of [false, true]) {
  test(`Tab can enter the popup and leave it without trapping focus, container=${container}`, async ({ page }) => {
    await page.evaluate(() => {
      document.getElementById('app').innerHTML = '<button id="before">Before</button><div id="picker"></div><button id="after">After</button>'
    })
    await page.evaluate(async container => {
      const { DatePicker } = await import('/js/index.esm.js')
      window.picker = new DatePicker('#picker', { locale: 'en-US', date: '2026-10-23', calendarDate: '2026-10-01', footer: true, container })
    }, container)
    const input = page.locator('#picker input')
    await input.focus()
    await input.press('ArrowDown')
    await expect(page.getByRole('gridcell', { name: '10/23/2026', exact: true })).toBeFocused()
    await page.getByRole('button', { name: 'OK', exact: true }).focus()
    await page.keyboard.press('Tab')
    await expect(page.locator('#after')).toBeFocused()
    await expect(page.getByRole('dialog')).toBeHidden()
    await input.focus()
    await input.press('ArrowDown')
    await input.focus()
    await page.keyboard.press('Shift+Tab')
    await expect(page.locator('#before')).toBeFocused()
    await expect(page.getByRole('dialog')).toBeHidden()
  })
}

test('Escape restores focus to the actual opening button', async ({ page }) => {
  await create(page, 'DatePicker', { date: '2026-10-23', footer: true })
  const button = page.getByRole('button', { name: 'Choose date', exact: true })
  await button.focus()
  await button.press('Space')
  await expect(page.getByRole('gridcell', { name: '10/23/2026', exact: true })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(button).toBeFocused()
  await expect(button).toHaveAttribute('aria-expanded', 'false')
})

test('disabled dates remain discoverable by keyboard and cannot be selected', async ({ page }) => {
  await create(page, 'DatePicker', { date: '2026-10-23', disabledDates: ['2026-10-24'], footer: true })
  await page.locator('#picker input').press('ArrowDown')
  await page.keyboard.press('ArrowRight')
  const unavailable = page.getByRole('gridcell', { name: '10/24/2026', exact: true })
  await expect(unavailable).toBeFocused()
  await expect(unavailable).toHaveAttribute('aria-disabled', 'true')
  await page.keyboard.press('Enter')
  expect(await page.evaluate(() => window.picker._startDate.day)).toBe(23)
  await page.keyboard.press('Home')
  await expect(page.getByRole('gridcell', { name: '10/19/2026', exact: true })).toBeFocused()
  await page.keyboard.press('End')
  await expect(page.getByRole('gridcell', { name: '10/25/2026', exact: true })).toBeFocused()
})

test('keyboard focus on the end input selects the end of the range', async ({ page }) => {
  await create(page, 'DateRangePicker', { startDate: '2026-10-20', endDate: '2026-10-23', footer: true })
  await page.getByRole('combobox', { name: 'End date', exact: true }).press('ArrowDown')
  await expect(page.getByRole('gridcell', { name: '10/23/2026', exact: true })).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Enter')
  expect(await page.evaluate(() => [window.picker._startDate.day, window.picker._endDate.day])).toEqual([20, 24])
})

test('time roll navigation is manual, skips unavailable options, and survives an open update', async ({ page }) => {
  await create(page, 'TimePicker', { locale: 'en-GB', time: '09:30:00', format: 'H:i', hours: [9, 10, 11], minutes: [15, 30], footer: true })
  await page.locator('#picker input').press('ArrowDown')
  await expect(page.locator('[data-tick-tock-hours="9"]')).toBeFocused()
  await page.keyboard.press('End')
  await expect(page.locator('[data-tick-tock-hours="11"]')).toBeFocused()
  expect(await page.evaluate(() => window.picker._time.hour)).toBe(9)
  await page.evaluate(() => window.picker.update({ ariaDialogLabel: 'Appointment time' }))
  await expect(page.locator('[data-tick-tock-hours="11"]')).toBeFocused()
  await page.keyboard.press('Space')
  expect(await page.evaluate(() => window.picker._time.hour)).toBe(11)
  await expect(page.locator('[data-tick-tock-minutes="30"]')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(page.locator('#picker input')).toHaveValue('09:30')
})

test('labels localize automatically, support overrides, and update child controls', async ({ page }) => {
  await create(page, 'DateRangePicker', { locale: 'it-IT', footer: true, format: 'datetime', labels: { endDate: 'Partenza', hours: 'Ora scelta', cancel: 'Esci', nextMonth: 'Avanti' } })
  await page.evaluate(() => window.picker.show())
  await expect(page.getByRole('combobox', { name: 'Partenza', exact: true })).toHaveCount(1)
  await expect(page.getByRole('combobox', { name: 'Ora scelta', exact: true })).toHaveCount(2)
  await expect(page.getByRole('button', { name: 'Esci', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Avanti', exact: true })).toHaveCount(2)
  await page.evaluate(() => window.picker.update({ locale: 'fr-FR', labels: {}, cancelButton: 'Fermer' }))
  await expect(page.getByRole('combobox', { name: 'End date', exact: true })).toHaveCount(1)
  await expect(page.getByRole('button', { name: 'Fermer', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Next month', exact: true })).toHaveCount(2)
})

for (const [selectionType, date, next] of [
  ['month', '2026-10', '2026-11'], ['quarter', '2026-Q3', '2026-Q4'], ['year', '2026', '2027']
]) {
  test(`${selectionType} grid supports keyboard selection across periods`, async ({ page }) => {
    await create(page, 'DatePicker', { selectionType, date, footer: true })
    await page.locator('#picker input').press('ArrowDown')
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('Enter')
    await expect(page.locator('#picker input')).toHaveValue(next)
    await page.keyboard.press('Escape')
    await expect(page.locator('#picker input')).toHaveValue(date)
  })
}

test('ISO week rows support horizontal and vertical navigation across months', async ({ page }) => {
  await create(page, 'DatePicker', { selectionType: 'week', calendarDate: '2026-W43', date: '2026-W43', footer: true, showWeekNumber: true })
  await page.locator('#picker input').press('ArrowDown')
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('row', { name: 'Week 2026-W44', exact: true })).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(page.getByRole('row', { name: 'Week 2026-W45', exact: true })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('#picker input')).toHaveValue('2026-W45')
  expect(await axeViolations(page, '#app', '[role="dialog"]')).toEqual([])
})

test('Tab leaves an external popup even when its roving grid cell is disabled', async ({ page }) => {
  await create(page, 'DatePicker', { container: true, date: '2026-10-23', disabledDates: ['2026-10-24'] })
  await page.evaluate(() => document.getElementById('picker').insertAdjacentHTML('afterend', '<button id="after">After</button>'))
  await page.locator('#picker input').press('ArrowDown')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Tab')
  await expect(page.locator('#after')).toBeFocused()
  await expect(page.getByRole('dialog')).toBeHidden()
})

for (const theme of ['', 'themes/bootstrap/']) {
  for (const dark of [false, true]) {
    test(`selected today and inline controls pass automated accessibility checks, theme=${theme}, dark=${dark}`, async ({ page }) => {
      await page.clock.setFixedTime(new Date('2026-10-23T12:00:00+02:00'))
      await page.addStyleTag({ url: `/dist/css/${theme}tick-tock-picker.min.css` })
      await page.evaluate(dark => document.body.setAttribute('data-tick-tock-theme', dark ? 'dark' : 'light'), dark)
      await create(page, 'DateRangePicker', { locale: 'it-IT', startDate: '2026-10-23 09:30:00', endDate: '2026-10-26 10:00:00', format: 'datetime', footer: true, showWeekNumber: true })
      await page.evaluate(() => window.picker.show())
      expect(await axeViolations(page, '#app')).toEqual([])
    })
  }
}

// Further scenarios checked with the explicit WCAG 2.2 AA rules (#23).
test.describe('WCAG 2.2 AA scenarios', () => {
  for (const [selectionType, date] of [['month', '2026-10'], ['quarter', '2026-Q4'], ['year', '2026']]) {
    test(`the ${selectionType} view passes axe`, async ({ page }) => {
      await create(page, 'DatePicker', { selectionType, date, footer: true })
      await page.locator('#picker input').press('ArrowDown')
      await expect(page.getByRole('grid')).toBeVisible()
      expect(await axeViolations(page, '#app', '[role="dialog"]')).toEqual([])
    })
  }

  test('a week range passes axe', async ({ page }) => {
    await create(page, 'DateRangePicker', { selectionType: 'week', calendarDate: '2026-W43', startDate: '2026-W43', endDate: '2026-W45', showWeekNumber: true })
    await page.evaluate(() => window.picker.show())
    await expect(page.locator('#picker .tick-tock-calendar-row.tick-tock-range').first()).toBeVisible()
    expect(await axeViolations(page, '#app', '[role="dialog"]')).toEqual([])
  })

  for (const name of ['DatePicker', 'DateRangePicker', 'TimePicker']) {
    test(`an invalid ${name} field with its error message passes axe`, async ({ page }) => {
      await create(page, name, { date: '2026-10-23', time: '09:30:00' })
      await page.locator('#picker input').first().fill('99/99/9999')
      await expect(page.getByRole('status')).toBeVisible()
      await expect(page.locator('#picker input').first()).toHaveAttribute('aria-invalid', 'true')
      expect(await axeViolations(page, '#app')).toEqual([])
    })
  }

  for (const variant of ['roll', 'select']) {
    for (const type of ['dropdown', 'inline']) {
      test(`a TimePicker with the ${variant} variant (${type}) passes axe`, async ({ page }) => {
        await create(page, 'TimePicker', { variant, type, time: '09:30:00', format: 'h:i:s A', footer: type === 'dropdown' })
        if (type === 'dropdown') {
          await page.evaluate(() => window.picker.show())
          await expect(page.getByRole('dialog')).toBeVisible()
        }
        expect(await axeViolations(page, '#app', '[role="dialog"]')).toEqual([])
      })
    }
  }

  for (const name of ['DatePicker', 'DateRangePicker', 'TimePicker', 'TimeRangePicker']) {
    test(`the RTL ${name} passes axe`, async ({ page }) => {
      await page.addStyleTag({ url: '/dist/css/tick-tock-picker.rtl.min.css' })
      await page.evaluate(() => { document.documentElement.dir = 'rtl'; document.documentElement.lang = 'ar' })
      await create(page, name, { locale: 'ar', date: '2026-10-23', startDate: '2026-10-20', endDate: '2026-10-23', time: '09:30:00', startTime: '09:00:00', endTime: '10:00:00', footer: true })
      await page.evaluate(() => window.picker.show())
      await expect(page.getByRole('dialog')).toBeVisible()
      await expect(page.getByRole('dialog')).toHaveCSS('direction', 'rtl')
      expect(await axeViolations(page, '#app', '[role="dialog"]')).toEqual([])
    })
  }
})
