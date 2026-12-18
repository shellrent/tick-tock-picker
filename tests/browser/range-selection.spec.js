import { expect, test } from '@playwright/test'

// Range selection rules (#21): the active segment, disabled days inside a range,
// maxRange, presets computed from today, and no selection emptied silently.
const errors = new WeakMap()
test.beforeEach(async ({ page }) => {
  const messages = []
  errors.set(page, messages)
  page.on('pageerror', error => messages.push(error.message))
  await page.goto('/tests/browser/fixtures/distribution.html')
})
test.afterEach(({ page }) => expect(errors.get(page)).toEqual([]))

const create = (page, config = {}, name = 'DateRangePicker') => page.evaluate(async ({ name, config }) => {
  const api = await import('/js/index.esm.js')
  document.getElementById('app').innerHTML = '<form id="form" class="tick-tock-was-validated"><div id="picker"></div></form>'
  document.getElementById('form').addEventListener('submit', event => event.preventDefault())
  window.picker = new api[name](document.getElementById('picker'), {
    locale: 'it-IT', required: false, inputOnChangeDelay: 30, calendars: 1, ...config
  })
}, { name, config })

const inputs = page => page.locator('#picker input:not(.tick-tock-date-picker-input-preview)')
const values = page => page.evaluate(() => [window.picker._startDate?.toString() ?? null, window.picker._endDate?.toString() ?? null])
// A cell of the month on view by its technical date (the attribute is the same in every engine).
const day = (page, date) => page.locator(`#picker td.tick-tock-current[data-tick-tock-date="${date}"]`)
const period = (page, date) => page.locator(`#picker td[data-tick-tock-date="${date}"]`)
const week = (page, monday) => page.locator('#picker tr.tick-tock-calendar-row', { has: page.locator(`td[data-tick-tock-date="${monday}"]`) })
// The icon from the keyboard: on hover a field with a value shows the cleaner instead.
const open = async page => {
  const indicator = page.locator('#picker .tick-tock-date-picker-indicator')
  await indicator.focus()
  await indicator.press('Enter')
}

test.describe('selection rules', () => {
  test('the icon opens on "from", or on "to" when only "from" is set; a clicked segment stays active', async ({ page }) => {
    await create(page, { calendarDate: '2026-11-01' })
    await open(page)
    await day(page, '2026-11-05').click()
    expect(await page.evaluate(() => window.picker._selectEndDate)).toBe(true)
    await open(page)
    await open(page)
    expect(await page.evaluate(() => window.picker._selectEndDate)).toBe(true)
    await day(page, '2026-11-09').click()
    expect(await values(page)).toEqual(['2026-11-05', '2026-11-09'])
    await open(page)
    await open(page)
    expect(await page.evaluate(() => window.picker._selectEndDate)).toBe(false)
    await inputs(page).nth(1).click()
    expect(await page.evaluate(() => window.picker._selectEndDate)).toBe(true)
  })

  test('"from" sets the start and moves to "to"; a start after the end empties the end', async ({ page }) => {
    await create(page, { startDate: '2026-11-05', endDate: '2026-11-09' })
    await inputs(page).nth(0).click()
    await day(page, '2026-11-03').click()
    expect(await values(page)).toEqual(['2026-11-03', '2026-11-09'])
    expect(await page.evaluate(() => window.picker._selectEndDate)).toBe(true)
    await inputs(page).nth(0).click()
    await day(page, '2026-11-12').click()
    expect(await values(page)).toEqual(['2026-11-12', null])
    await expect(inputs(page).nth(1)).toHaveValue('')
    expect(await page.evaluate(() => window.picker._selectEndDate)).toBe(true)
  })

  test('"to" sets an end on or after the start; an earlier day becomes the new start and "to" is still to choose', async ({ page }) => {
    await create(page, { startDate: '2026-11-05', endDate: '2026-11-09' })
    await inputs(page).nth(1).click()
    await day(page, '2026-11-02').click()
    expect(await values(page)).toEqual(['2026-11-02', null])
    expect(await page.evaluate(() => window.picker._selectEndDate)).toBe(true)
    await day(page, '2026-11-02').click()
    expect(await values(page)).toEqual(['2026-11-02', '2026-11-02'])
    await expect(inputs(page).nth(0)).toHaveValue('02/11/2026')
    await expect(inputs(page).nth(1)).toHaveValue('02/11/2026')
  })

  test('the hover preview shows the resulting range and the endpoint it would set', async ({ page }) => {
    await create(page, { startDate: '2026-11-05' })
    await inputs(page).nth(1).click()
    await day(page, '2026-11-08').hover()
    await expect(day(page, '2026-11-07')).toHaveClass(/tick-tock-range-hover/)
    await expect(page.locator('#picker .tick-tock-date-picker-input-preview').nth(1)).toHaveText('08/11/2026')
    await day(page, '2026-11-03').hover()
    await expect(page.locator('#picker .tick-tock-date-picker-input-preview').nth(0)).toHaveText('03/11/2026')
    await expect(page.locator('#picker .tick-tock-date-picker-input-preview').nth(1)).toBeHidden()
    await expect(page.locator('#picker .tick-tock-range-hover')).toHaveCount(0)
  })
})

test.describe('disabled days inside a range', () => {
  test('without allowDisabledInRange the end stops before the first disabled day after the start', async ({ page }) => {
    await create(page, { calendarDate: '2026-11-01', disabledDates: ['2026-11-10'] })
    await open(page)
    await day(page, '2026-11-02').click()
    await expect(day(page, '2026-11-09')).toHaveAttribute('aria-disabled', 'false')
    for (const date of ['2026-11-10', '2026-11-11', '2026-11-30']) {
      await expect(day(page, date)).toHaveAttribute('aria-disabled', 'true')
    }
    // Days before the start stay selectable: they become the new start.
    await expect(day(page, '2026-11-01')).toHaveAttribute('aria-disabled', 'false')
    await day(page, '2026-11-11').click({ force: true })
    expect(await values(page)).toEqual(['2026-11-02', null])
    await day(page, '2026-11-09').click()
    expect(await values(page)).toEqual(['2026-11-02', '2026-11-09'])
    await inputs(page).nth(1).fill('15/11/2026')
    await expect(inputs(page).nth(1)).toHaveJSProperty('validationMessage', 'La data o l’intervallo non è disponibile.')
  })

  test('with allowDisabledInRange the range may contain disabled days but not end on one', async ({ page }) => {
    await create(page, { calendarDate: '2026-11-01', disabledDates: ['2026-11-10'], allowDisabledInRange: true })
    await open(page)
    await day(page, '2026-11-02').click()
    await expect(day(page, '2026-11-10')).toHaveAttribute('aria-disabled', 'true')
    await expect(day(page, '2026-11-15')).toHaveAttribute('aria-disabled', 'false')
    await day(page, '2026-11-10').click({ force: true })
    expect(await values(page)).toEqual(['2026-11-02', null])
    await day(page, '2026-11-15').click()
    expect(await values(page)).toEqual(['2026-11-02', '2026-11-15'])
  })

  test('a new start that would contain a disabled day empties only the end', async ({ page }) => {
    await create(page, { startDate: '2026-11-12', endDate: '2026-11-14', disabledDates: ['2026-11-10'] })
    await inputs(page).nth(0).click()
    await day(page, '2026-11-08').click()
    expect(await values(page)).toEqual(['2026-11-08', null])
    expect(await page.evaluate(() => window.picker._selectEndDate)).toBe(true)
  })
})

test.describe('maxRange', () => {
  test('days: after "from" 1 December the 8th and later are disabled, and a typed 01/12–08/12 is too long', async ({ page }) => {
    await create(page, { calendarDate: '2026-12-01', maxRange: 7 })
    await open(page)
    await day(page, '2026-12-01').click()
    await expect(day(page, '2026-12-07')).toHaveAttribute('aria-disabled', 'false')
    await expect(day(page, '2026-12-08')).toHaveAttribute('aria-disabled', 'true')
    await expect(day(page, '2026-12-20')).toHaveAttribute('aria-disabled', 'true')
    await day(page, '2026-12-07').click()
    expect(await values(page)).toEqual(['2026-12-01', '2026-12-07'])
    await inputs(page).nth(1).fill('08/12/2026')
    await expect(inputs(page).nth(1)).toHaveJSProperty('validationMessage', 'L’intervallo può durare al massimo 7 giorni.')
    await expect(page.locator('#picker')).toHaveClass(/tick-tock-is-invalid/)
    expect(await page.evaluate(() => window.picker.confirm())).toBe(false)
  })

  test('the message is localized and follows the unit of the selection', async ({ page }) => {
    await create(page, { locale: 'en-US', selectionType: 'quarter', maxRange: 2, startDate: '2026-Q1' })
    await inputs(page).nth(1).fill('2026-Q3')
    await expect(inputs(page).nth(1)).toHaveJSProperty('validationMessage', 'The range can last at most 6 months.')
  })

  test('months: with maxRange 3, 2026-01–2026-03 is accepted and 2026-01–2026-04 is not', async ({ page }) => {
    await create(page, { selectionType: 'month', maxRange: 3, calendarDate: '2026-01-01' })
    await open(page)
    await period(page, '2026-01-01').click()
    await expect(period(page, '2026-03-01')).toHaveAttribute('aria-disabled', 'false')
    await expect(period(page, '2026-04-01')).toHaveAttribute('aria-disabled', 'true')
    await period(page, '2026-03-01').click()
    expect(await values(page)).toEqual(['2026-01-01', '2026-03-01'])
    await expect(inputs(page)).toHaveCount(2)
    await inputs(page).nth(1).fill('2026-04')
    await expect(inputs(page).nth(1)).toHaveJSProperty('validationMessage', 'L’intervallo può durare al massimo 3 mesi.')
  })

  test('weeks, quarters and years count their own periods', async ({ page }) => {
    await create(page, { selectionType: 'week', maxRange: 2, calendarDate: '2026-11-01' })
    await open(page)
    await week(page, '2026-11-09').click()
    await expect(week(page, '2026-11-16')).toHaveAttribute('aria-disabled', 'false')
    await expect(week(page, '2026-11-23')).toHaveAttribute('aria-disabled', 'true')
    await create(page, { selectionType: 'quarter', maxRange: 2, calendarDate: '2026-01-01' })
    await open(page)
    await period(page, '2026-01-01').click()
    await expect(period(page, '2026-04-01')).toHaveAttribute('aria-disabled', 'false')
    await expect(period(page, '2026-07-01')).toHaveAttribute('aria-disabled', 'true')
    await create(page, { selectionType: 'year', maxRange: 2, calendarDate: '2026-01-01' })
    await open(page)
    await period(page, '2026-01-01').click()
    await expect(period(page, '2027-01-01')).toHaveAttribute('aria-disabled', 'false')
    await expect(period(page, '2028-01-01')).toHaveAttribute('aria-disabled', 'true')
  })

  test('date and time: maxRange 1 counts only the days', async ({ page }) => {
    await create(page, { format: 'datetime', maxRange: 1, startDate: '2026-12-01 08:00:00' })
    await inputs(page).nth(1).fill('01/12/2026 23:00')
    await expect(inputs(page).nth(1)).toHaveJSProperty('validationMessage', '')
    await inputs(page).nth(1).fill('02/12/2026 07:00')
    await expect(inputs(page).nth(1)).toHaveJSProperty('validationMessage', 'L’intervallo può durare al massimo 1 giorno.')
  })

  test('without maxRange there is no limit', async ({ page }) => {
    await create(page, { startDate: '2026-01-01' })
    await inputs(page).nth(1).fill('31/12/2030')
    await expect(inputs(page).nth(1)).toHaveJSProperty('validationMessage', '')
    await expect.poll(() => values(page)).toEqual(['2026-01-01', '2030-12-31'])
  })

  test('an invalid maxRange is a TypeError', async ({ page }) => {
    const errors = await page.evaluate(async () => {
      const { DateRangePicker, TimeRangePicker } = await import('/js/index.esm.js')
      const attempt = (Component, maxRange) => {
        try {
          new Component(document.createElement('div'), { maxRange })
          return null
        } catch (error) {
          return error.name
        }
      }
      return [0, -1, 1.5].map(value => attempt(DateRangePicker, value))
        .concat(['00:00:00', '8:00', 'otto'].map(value => attempt(TimeRangePicker, value)))
    })
    expect(errors).toEqual(Array(6).fill('TypeError'))
  })
})

test.describe('time ranges', () => {
  const field = page => page.locator('#picker input.tick-tock-time-picker-input')

  test('maxRange 08:00:00: 09:00–17:00 is accepted, 09:00–17:30 is not, and the "To" clock stops at 17', async ({ page }) => {
    await create(page, { format: 'H:i', maxRange: '08:00:00', startTime: '09:00:00' }, 'TimeRangePicker')
    await field(page).nth(1).fill('17:00')
    await expect(field(page).nth(1)).toHaveJSProperty('validationMessage', '')
    await field(page).nth(1).fill('17:30')
    await expect(field(page).nth(1)).toHaveJSProperty('validationMessage', 'L’intervallo può durare al massimo 8 ore.')
    await page.evaluate(() => window.picker.show())
    const to = page.locator('#picker .tick-tock-time-range-picker-group').nth(1)
    await expect(to.locator('[data-tick-tock-hours="17"]')).toHaveAttribute('aria-disabled', 'false')
    await expect(to.locator('[data-tick-tock-hours="18"]')).toHaveAttribute('aria-disabled', 'true')
  })

  test('with allowOvernight 22:00–06:00 is accepted and 22:00–07:00 is not', async ({ page }) => {
    await create(page, { format: 'H:i', maxRange: '08:00:00', allowOvernight: true, startTime: '22:00:00' }, 'TimeRangePicker')
    await field(page).nth(1).fill('06:00')
    await expect(field(page).nth(1)).toHaveJSProperty('validationMessage', '')
    await field(page).nth(1).fill('07:00')
    await expect(field(page).nth(1)).toHaveJSProperty('validationMessage', 'L’intervallo può durare al massimo 8 ore.')
    await create(page, { locale: 'en-US', format: 'H:i', maxRange: '01:30:00', startTime: '09:00:00' }, 'TimeRangePicker')
    await field(page).nth(1).fill('11:00')
    await expect(field(page).nth(1)).toHaveJSProperty('validationMessage', 'The range can last at most 1 hour and 30 minutes.')
  })
})

test.describe('presets', () => {
  test.beforeEach(async ({ page }) => {
    // Noon UTC is 15 December in every time zone of the matrix.
    await page.clock.setFixedTime(new Date('2026-12-15T12:00:00Z'))
  })

  const presets = {
    'Oggi': 'today => [today, today]',
    'Ultimi 7 giorni': 'today => [today.add({ days: -6 }), today]',
    'Questo mese': 'today => [today.startOf("month"), today.endOf("month")]',
    'Mese scorso': 'today => [today.add({ months: -1 }).startOf("month"), today.add({ months: -1 }).endOf("month")]',
    'Ottobre': '["2026-10-01", "2026-10-31"]'
  }
  const createWithPresets = (page, config, entries = presets) => page.evaluate(async ({ presets, config }) => {
    const { DateRangePicker } = await import('/js/index.esm.js')
    document.getElementById('app').innerHTML = '<div id="picker"></div>'
    const ranges = Object.fromEntries(Object.entries(presets).map(([key, source]) => [key, (0, eval)(`(${source})`)]))
    window.picker = new DateRangePicker(document.getElementById('picker'), { locale: 'it-IT', required: false, calendars: 1, ranges, ...config })
  }, { presets: entries, config })
  const preset = (page, name) => page.locator('#picker .tick-tock-date-picker-ranges button', { hasText: name })

  test('computes the ranges from today, writes them with the format and presses the matching one', async ({ page }) => {
    await createWithPresets(page, { format: 'j M Y' })
    await open(page)
    await preset(page, 'Ultimi 7 giorni').click()
    await expect(inputs(page).nth(0)).toHaveValue('9 dic 2026')
    await expect(inputs(page).nth(1)).toHaveValue('15 dic 2026')
    await expect(preset(page, 'Ultimi 7 giorni')).toHaveAttribute('aria-pressed', 'true')
    await expect(preset(page, 'Oggi')).toHaveAttribute('aria-pressed', 'false')
    await preset(page, 'Mese scorso').click()
    expect(await values(page)).toEqual(['2026-11-01', '2026-11-30'])
    await preset(page, 'Questo mese').click()
    expect(await values(page)).toEqual(['2026-12-01', '2026-12-31'])
    await day(page, '2026-12-15').click()
    await expect(preset(page, 'Questo mese')).toHaveAttribute('aria-pressed', 'false')
  })

  test('disables the presets outside minDate/maxDate or longer than maxRange', async ({ page }) => {
    await createWithPresets(page, { minDate: '2026-11-15', maxRange: 7 })
    await open(page)
    await expect(preset(page, 'Oggi')).toBeEnabled()
    await expect(preset(page, 'Ultimi 7 giorni')).toBeEnabled()
    await expect(preset(page, 'Questo mese')).toBeDisabled()
    await expect(preset(page, 'Mese scorso')).toBeDisabled()
    await expect(preset(page, 'Ottobre')).toBeDisabled()
  })

  test('with a time a computed day spans the whole day', async ({ page }) => {
    await createWithPresets(page, { format: 'datetime', minutes: [0, 30] }, { Oggi: presets.Oggi, Ottobre: '["2026-10-01 09:00:00", "2026-10-31 18:00:00"]' })
    await open(page)
    await preset(page, 'Oggi').click()
    expect(await values(page)).toEqual(['2026-12-15 00:00:00', '2026-12-15 23:30:00'])
    await preset(page, 'Ottobre').click()
    expect(await values(page)).toEqual(['2026-10-01 09:00:00', '2026-10-31 18:00:00'])
  })
})
