import { expect, test } from '@playwright/test'

// Functional requirements agreed with the maintainer after task 7 (tasks #4 and #9–#16,
// tracked before the move to GitHub). Every scenario started as `test.fixme`, reported as
// pending until the task named in its annotation implemented it, replacing `test.fixme`
// with `test` and keeping the title. Formats use PHP-style tokens.
// The suite runs in every time zone project (see playwright.config.mjs), so each
// scenario also proves that nothing shifts with the browser time zone.

// The annotation names the task (`#n`) that implemented the requirement.
const issue = (...numbers) => ({
  annotation: numbers.map(number => ({ type: 'issue', description: `#${number}` }))
})

// "Round trip" covers the four behaviours required for every format: the value is shown
// in the field, a server-side prefill is shown unchanged and selected, typed text is
// accepted only in this format, and FormData contains exactly the visible text.
const ROUND_TRIP = 'shows, prefills, accepts only this format when typed and submits the visible text'

// Creates a picker inside a form whose submit is prevented, with a short debounce.
const createPicker = (page, component, config) => page.evaluate(async ({ component, config }) => {
  const api = await import('/js/index.esm.js')
  const form = document.createElement('form')
  form.addEventListener('submit', event => event.preventDefault())
  const host = document.createElement('div')
  host.id = 'picker'
  form.append(host)
  document.getElementById('app').replaceChildren(form)
  window.picker = new api[component](host, { required: false, inputOnChangeDelay: 30, ...config })
}, { component, config })

const fields = page => page.locator('#picker input:not(.tick-tock-date-picker-input-preview)')
const formData = page => page.evaluate(() => [...new FormData(document.querySelector('form')).values()])
const technical = (page, property) => page.evaluate(property => {
  const date = window.picker[property]
  return date ? String(date.toPlainDate?.() ?? date) : null
}, property)

// A calendar cell by its date "dd/mm/yyyy", whatever the zero padding of the engine.
const cellName = text => {
  const [day, month, year] = text.split('/').map(Number)
  return new RegExp(`(^|, )0?${day}/0?${month}/${year}$`)
}

test.beforeEach(async ({ page }) => page.goto('/tests/browser/fixtures/distribution.html'))

// Every example pair is 2026-12-31 and 2026-12-01; `other` is the same day in another format.
const DATE_FORMATS = [
  { format: 'Y-m-d', locale: 'it-IT', examples: ['2026-12-31', '2026-12-01'], other: '31/12/2026' },
  { format: 'd/m/Y', locale: 'it-IT', examples: ['31/12/2026', '01/12/2026'], other: '2026-12-31' },
  { format: 'm/d/Y', locale: 'en-US', examples: ['12/31/2026', '12/01/2026'], other: '31/12/2026' },
  { format: 'M d Y', locale: 'en-US', examples: ['Dec 31 2026', 'Dec 01 2026'], other: '12/31/2026' },
  { format: 'd M Y', locale: 'it-IT', examples: ['31 dic 2026', '01 dic 2026'], other: '31/12/2026' }
]

const TIME_FORMATS = [
  { format: 'H:i:s', example: '08:24:59' },
  { format: 'H.i.s', example: '08.24.59' },
  { format: 'H:i', example: '08:24' },
  { format: 'H.i', example: '08.24' }
]

// `previous` is the period before `example`; `technical` are their technical values.
const PERIOD_FORMATS = [
  { selectionType: 'month', format: 'm/Y', locale: 'it-IT', example: '12/2026', previous: '11/2026', technical: ['2026-12', '2026-11'] },
  { selectionType: 'month', format: 'Y-m', locale: 'it-IT', example: '2026-12', previous: '2026-11', technical: ['2026-12', '2026-11'] },
  { selectionType: 'month', format: 'M Y', locale: 'en-US', example: 'Dec 2026', previous: 'Nov 2026', technical: ['2026-12', '2026-11'] },
  { selectionType: 'month', format: 'M Y', locale: 'it-IT', example: 'dic 2026', previous: 'nov 2026', technical: ['2026-12', '2026-11'] },
  { selectionType: 'year', format: 'Y', locale: 'it-IT', example: '2026', previous: '2025', technical: ['2026', '2025'] },
  { selectionType: 'week', format: 'o-\\WW', locale: 'it-IT', example: '2026-W45', previous: '2026-W44', technical: ['2026-W45', '2026-W44'] },
  { selectionType: 'week', format: '\\WW o', locale: 'it-IT', example: 'W45 2026', previous: 'W44 2026', technical: ['2026-W45', '2026-W44'] },
  { selectionType: 'quarter', format: 'Y-\\Qq', locale: 'it-IT', example: '2026-Q4', previous: '2026-Q3', technical: ['2026-Q4', '2026-Q3'] },
  { selectionType: 'quarter', format: '\\Qq Y', locale: 'it-IT', example: 'Q4 2026', previous: 'Q3 2026', technical: ['2026-Q4', '2026-Q3'] }
]

const DATE_COMPONENTS = ['DatePicker', 'DateRangePicker']

test.describe('date formats', () => {
  for (const component of DATE_COMPONENTS) {
    for (const { format, locale, examples, other } of DATE_FORMATS) {
      test(`${component} format "${format}" (${locale}, ${examples.join(', ')}) ${ROUND_TRIP}`, issue(10), async ({ page }) => {
        const range = component === 'DateRangePicker'
        // Prefill from the configuration; prefill from existing inputs is covered by #11.
        await createPicker(page, component, range ?
          { locale, format, startDate: '2026-12-01', endDate: '2026-12-31', startName: 'from', endName: 'to' } :
          { locale, format, date: '2026-12-31', name: 'day' })
        const expected = range ? [examples[1], examples[0]] : [examples[0]]
        await expect(fields(page)).toHaveCount(expected.length)
        for (const [index, text] of expected.entries()) {
          await expect(fields(page).nth(index)).toHaveValue(text)
        }
        expect(await technical(page, '_startDate')).toBe(range ? '2026-12-01' : '2026-12-31')
        await page.evaluate(() => window.picker.show())
        await expect(page.locator('#picker [aria-selected="true"]').first()).toBeVisible()
        await page.evaluate(() => window.picker.hide())

        const target = fields(page).first()
        await target.fill(other)
        await expect(target).toHaveJSProperty('validity.valid', false)
        expect(await technical(page, '_startDate')).toBe(range ? '2026-12-01' : '2026-12-31')
        // The single date moves from Dec 31 to Dec 1; the range start from Dec 1 to Dec 31.
        const typed = range ? examples[0] : examples[1]
        await target.fill(typed)
        await expect.poll(() => technical(page, '_startDate')).toBe(range ? '2026-12-31' : '2026-12-01')
        await expect(target).toHaveJSProperty('validity.valid', true)
        await expect(target).toHaveValue(typed)
        expect(await formData(page)).toEqual(range ? [examples[0], examples[0]] : [examples[1]])
      })
    }
  }
})

test.describe('datetime formats', () => {
  for (const component of DATE_COMPONENTS) {
    for (const date of DATE_FORMATS) {
      for (const time of TIME_FORMATS) {
        const format = `${date.format} ${time.format}`
        const example = `${date.examples[0]} ${time.example}`
        test(`${component} datetime format "${format}" (${date.locale}, ${example}) ${ROUND_TRIP}`, issue(15), async ({ page }) => {
          const range = component === 'DateRangePicker'
          const seconds = time.format.endsWith('s')
          const separator = time.format[1]
          const clock = (hour, minute, second) => [hour, minute, ...(seconds ? [second] : [])].join(separator)
          const text = (day, hour, minute, second) => `${date.examples[day === 31 ? 0 : 1]} ${clock(hour, minute, second)}`
          // The time tokens of the format turn on the time selection (#15).
          await createPicker(page, component, range ?
            { locale: date.locale, format, startDate: '2026-12-01 08:24:59', endDate: '2026-12-31 08:24:59', startName: 'from', endName: 'to' } :
            { locale: date.locale, format, date: '2026-12-31 08:24:59', name: 'day' })
          const expected = range ? [text(1, '08', '24', '59'), text(31, '08', '24', '59')] : [text(31, '08', '24', '59')]
          for (const [index, value] of expected.entries()) {
            await expect(fields(page).nth(index)).toHaveValue(value)
          }
          expect(await formData(page)).toEqual(expected)
          await page.evaluate(() => window.picker.show())
          await expect(page.locator('#picker select.tick-tock-hours')).toHaveCount(range ? 2 : 1)
          await expect(page.locator('#picker select.tick-tock-hours').first()).toHaveValue('8')
          await expect(page.locator('#picker select.tick-tock-minutes').first()).toHaveValue('24')
          await expect(page.locator('#picker select.tick-tock-seconds')).toHaveCount(seconds ? (range ? 2 : 1) : 0)
          await page.evaluate(() => window.picker.hide())

          const target = fields(page).first()
          for (const rejected of [`${date.other} ${clock('08', '24', '59')}`, `${expected[0].split(' ').slice(0, -1).join(' ')} ${clock('08', '24', '59').replaceAll(separator, separator === ':' ? '.' : ':')}`, expected[0].split(' ').slice(0, -1).join(' ')]) {
            await target.fill(rejected)
            await expect(target).toHaveJSProperty('validity.valid', false)
          }
          await page.waitForTimeout(60)
          expect(await page.evaluate(() => String(window.picker._startDate))).toBe(range ? '2026-12-01 08:24:59' : '2026-12-31 08:24:59')
          // The single date moves to Dec 1, the range start to Dec 31; hidden seconds stay.
          const typed = range ? text(31, '07', '15', '30') : text(1, '07', '15', '30')
          await target.fill(typed)
          await expect.poll(() => page.evaluate(() => String(window.picker._startDate)))
            .toBe(`${range ? '2026-12-31' : '2026-12-01'} 07:15:${seconds ? '30' : '59'}`)
          await expect(target).toHaveJSProperty('validity.valid', true)
          expect(await formData(page)).toEqual(range ? [typed, expected[1]] : [typed])
        })
      }
    }
  }
})

test.describe('time formats', () => {
  for (const { format, example } of TIME_FORMATS) {
    test(`TimePicker format "${format}" (${example}) ${ROUND_TRIP}`, issue(14), async ({ page }) => {
      const seconds = format.endsWith('s')
      const separator = format[1]
      const clock = page => page.evaluate(() => [window.picker._time.hour, window.picker._time.minute, window.picker._time.second])
      await createPicker(page, 'TimePicker', { locale: 'it-IT', format, time: '08:24:59', name: 'time' })
      const field = fields(page).first()
      await expect(field).toHaveValue(example)
      expect(await formData(page)).toEqual([example])
      // The format decides the columns: hours and minutes always, seconds only with "s".
      await page.evaluate(() => window.picker.show())
      await expect(page.locator('#picker [data-tick-tock-hours][aria-selected="true"]')).toHaveText('08')
      await expect(page.locator('#picker [data-tick-tock-minutes][aria-selected="true"]')).toHaveText('24')
      await expect(page.locator('#picker [data-tick-tock-seconds]')).toHaveCount(seconds ? 60 : 0)
      await page.evaluate(() => window.picker.hide())

      // The other separator is not this format: the field is invalid and the clock stays.
      await field.fill(example.replaceAll(separator, separator === ':' ? '.' : ':'))
      await expect(field).toHaveJSProperty('validity.valid', false)
      await page.waitForTimeout(60)
      expect(await clock(page)).toEqual([8, 24, 59])

      const typed = seconds ? `09${separator}15${separator}30` : `09${separator}15`
      await field.fill(typed)
      await expect.poll(() => clock(page)).toEqual([9, 15, seconds ? 30 : 59])
      await expect(field).toHaveJSProperty('validity.valid', true)
      await expect(field).toHaveValue(typed)
      expect(await formData(page)).toEqual([typed])
    })
    for (const allowOvernight of [false, true]) {
      test(`TimeRangePicker format "${format}" (${example}), allowOvernight=${allowOvernight}, ${ROUND_TRIP}`, issue(16), async ({ page }) => {
        const seconds = format.endsWith('s')
        const separator = format[1]
        const text = (hour, minute, second) => [hour, minute, ...(seconds ? [second] : [])].join(separator)
        const values = () => page.evaluate(() => [String(window.picker._startTime), String(window.picker._endTime), window.picker._selectionPayload().overnight])
        await createPicker(page, 'TimeRangePicker', { locale: 'it-IT', format, allowOvernight, startTime: '08:24:59', endTime: '18:05:10', startName: 'from', endName: 'to' })
        await expect(fields(page).nth(0)).toHaveValue(example)
        await expect(fields(page).nth(1)).toHaveValue(text('18', '05', '10'))
        expect(await formData(page)).toEqual([example, text('18', '05', '10')])
        await page.evaluate(() => window.picker.show())
        await expect(page.locator('#picker [data-tick-tock-hours="8"][aria-selected="true"]')).toHaveCount(1)
        await expect(page.locator('#picker [data-tick-tock-seconds]')).toHaveCount(seconds ? 120 : 0)
        await page.evaluate(() => window.picker.hide())

        // Another separator is not this format; an end before the start depends on allowOvernight.
        await fields(page).nth(1).fill(text('07', '15', '30').replaceAll(separator, separator === ':' ? '.' : ':'))
        await expect(fields(page).nth(1)).toHaveJSProperty('validity.valid', false)
        await fields(page).nth(1).fill(text('07', '15', '30'))
        if (allowOvernight) {
          await expect.poll(values).toEqual(['08:24:59', `07:15:${seconds ? '30' : '10'}`, true])
          await expect(fields(page).nth(1)).toHaveJSProperty('validity.valid', true)
        } else {
          await expect(fields(page).nth(1)).toHaveJSProperty('validity.valid', false)
          await page.waitForTimeout(60)
          expect(await values()).toEqual(['08:24:59', '18:05:10', false])
        }
        await fields(page).nth(1).fill(text('19', '15', '30'))
        await expect.poll(values).toEqual(['08:24:59', `19:15:${seconds ? '30' : '10'}`, false])
        expect(await formData(page)).toEqual([example, text('19', '15', '30')])
      })
    }
  }
})

test.describe('time columns from the format', () => {
  test('"h:i A" shows the AM/PM column also in it-IT and "H:i" hides it also in en-US', issue(14), async ({ page }) => {
    await createPicker(page, 'TimePicker', { locale: 'it-IT', format: 'h:i A', time: '20:05:00', type: 'inline' })
    await expect(page.locator('#picker [data-tick-tock-meridiem]')).toHaveText(['AM', 'PM'])
    await expect(page.locator('#picker [data-tick-tock-meridiem][aria-selected="true"]')).toHaveText('PM')
    await expect(page.locator('#picker [data-tick-tock-hours]')).toHaveCount(12)
    await createPicker(page, 'TimePicker', { locale: 'en-US', format: 'H:i', time: '20:05:00', name: 'time' })
    await expect(fields(page).first()).toHaveValue('20:05')
    await page.evaluate(() => window.picker.show())
    await expect(page.locator('#picker [data-tick-tock-hours]')).toHaveCount(24)
    await expect(page.locator('#picker [data-tick-tock-meridiem]')).toHaveCount(0)
    await expect(page.locator('#picker [data-tick-tock-seconds]')).toHaveCount(0)
  })

  test('an empty TimePicker gives 00:30 when the minutes are chosen first, in every time zone', issue(14), async ({ page }) => {
    await createPicker(page, 'TimePicker', { locale: 'it-IT', format: 'H:i', name: 'time' })
    await page.evaluate(() => window.picker.show())
    await page.locator('#picker [data-tick-tock-minutes="30"]').click()
    await expect(fields(page).first()).toHaveValue('00:30')
    expect(await page.evaluate(() => window.picker._time.toString())).toBe('00:30:00')
  })

  test('minutes [0, 15, 30, 45] offers only those minutes and rejects a typed 08:20', issue(14), async ({ page }) => {
    await createPicker(page, 'TimePicker', { locale: 'it-IT', format: 'H:i', time: '08:15:00', minutes: [0, 15, 30, 45], name: 'time' })
    await page.evaluate(() => window.picker.show())
    await expect(page.locator('#picker [data-tick-tock-minutes]')).toHaveText(['00', '15', '30', '45'])
    await page.evaluate(() => window.picker.hide())
    await fields(page).first().fill('08:20')
    await expect(fields(page).first()).toHaveJSProperty('validity.valid', false)
    await page.waitForTimeout(60)
    expect(await page.evaluate(() => window.picker._time.toString())).toBe('08:15:00')
    await fields(page).first().fill('08:45')
    await expect.poll(() => page.evaluate(() => window.picker._time.toString())).toBe('08:45:00')
    expect(await formData(page)).toEqual(['08:45'])
  })
})

test.describe('period formats', () => {
  for (const component of DATE_COMPONENTS) {
    for (const { selectionType, format, locale, example, previous, technical } of PERIOD_FORMATS) {
      test(`${component} ${selectionType} format "${format}" (${locale}, ${example}) ${ROUND_TRIP}`, issue(13), async ({ page }) => {
        const range = component === 'DateRangePicker'
        const describe = index => page.evaluate(index => window.picker._describeDate(index === 0).technicalValue, index)
        await createPicker(page, component, range ?
          { locale, format, selectionType, startDate: technical[1], endDate: technical[0], startName: 'from', endName: 'to' } :
          { locale, format, selectionType, date: technical[0], name: 'period' })
        const expected = range ? [previous, example] : [example]
        for (const [index, text] of expected.entries()) {
          await expect(fields(page).nth(index)).toHaveValue(text)
        }
        expect(await formData(page)).toEqual(expected)
        await page.evaluate(() => window.picker.show())
        await expect(page.locator('#picker .tick-tock-calendar [aria-selected="true"]').first()).toBeVisible()
        await page.evaluate(() => window.picker.hide())

        // A date or a technical form of another format is not this format.
        const target = fields(page).first()
        for (const rejected of ['31/12/2026', format === 'Y' ? '26' : example === technical[0] ? example.replace('-', '/') : technical[0]]) {
          await target.fill(rejected)
          await expect(target).toHaveJSProperty('validity.valid', false)
        }
        await page.waitForTimeout(60)
        expect(await describe(0)).toBe(range ? technical[1] : technical[0])
        // The single value moves to the previous period, the range start to the end period.
        const typed = range ? example : previous
        await target.fill(typed)
        await expect.poll(() => describe(0)).toBe(range ? technical[0] : technical[1])
        await expect(target).toHaveJSProperty('validity.valid', true)
        expect(await formData(page)).toEqual(range ? [example, example] : [previous])
      })
    }
  }
})

test.describe('weeks and quarters', () => {
  test('firstDayOfWeek 0 starts day rows on Sunday; the week selection keeps Monday rows without errors', issue(13), async ({ page }) => {
    const firstColumn = () => page.locator('#picker .tick-tock-calendar thead th').first().getAttribute('abbr')
    await createPicker(page, 'DatePicker', { locale: 'it-IT', firstDayOfWeek: 0, calendarDate: '2026-11-01' })
    await page.evaluate(() => window.picker.show())
    expect(await firstColumn()).toBe('domenica')
    await createPicker(page, 'DatePicker', { locale: 'it-IT', firstDayOfWeek: 0, selectionType: 'week', date: '2026-W45' })
    await page.evaluate(() => window.picker.show())
    expect(await firstColumn()).toBe('lunedì')
    await expect(fields(page).first()).toHaveValue('2026-W45')
  })

  test('weeks across the year: 29/12/2025 is 2026-W01, 01/01/2027 is 2026-W53 and 2025-W53 is rejected', issue(13), async ({ page }) => {
    await createPicker(page, 'DatePicker', { locale: 'it-IT', selectionType: 'week', calendarDate: '2025-12-01' })
    await page.evaluate(() => window.picker.show())
    await page.locator('#picker').getByRole('gridcell', { name: cellName('29/12/2025') }).first().click()
    await expect(fields(page).first()).toHaveValue('2026-W01')
    // calendarDate positions the view on its week: 2027-01-11 opens January 2027.
    await createPicker(page, 'DatePicker', { locale: 'it-IT', selectionType: 'week', calendarDate: '2027-01-11' })
    await page.evaluate(() => window.picker.show())
    await page.locator('#picker').getByRole('gridcell', { name: cellName('01/01/2027') }).first().click()
    await expect(fields(page).first()).toHaveValue('2026-W53')
    await fields(page).first().fill('2025-W53')
    await expect(fields(page).first()).toHaveJSProperty('validity.valid', false)
  })

  test('2026-Q0 and 2026-Q5 are rejected and format "d/m/Y" with month is a RangeError', issue(13), async ({ page }) => {
    await createPicker(page, 'DatePicker', { locale: 'it-IT', selectionType: 'quarter', date: '2026-Q4' })
    for (const text of ['2026-Q0', '2026-Q5']) {
      await fields(page).first().fill(text)
      await expect(fields(page).first()).toHaveJSProperty('validity.valid', false)
    }
    expect(await page.evaluate(async () => {
      const { DatePicker } = await import('/js/index.esm.js')
      const errors = []
      for (const config of [{ selectionType: 'month', format: 'd/m/Y' }, { selectionType: 'quarter', date: '2026-Q5' }, { selectionType: 'week', date: '2026W45' }]) {
        try { new DatePicker(document.createElement('div'), config) } catch (error) { errors.push(error.constructor.name) }
      }
      return errors
    })).toEqual(['RangeError', 'RangeError', 'RangeError'])
  })
})

test.describe('strict manual input', () => {
  for (const rejected of ['2026-12-31', '31/12/26', '31-12-2026', '31/02/2026']) {
    test(`DatePicker with "d/m/Y" rejects typed "${rejected}", keeps the selection and marks the field invalid`, issue(10), async ({ page }) => {
      await createPicker(page, 'DatePicker', { locale: 'it-IT', format: 'd/m/Y', date: '2026-12-01' })
      await fields(page).first().fill(rejected)
      await expect(fields(page).first()).toHaveJSProperty('validity.valid', false)
      await expect(page.locator('#picker')).toHaveClass(/tick-tock-is-invalid/)
      await page.waitForTimeout(60)
      expect(await technical(page, '_startDate')).toBe('2026-12-01')
    })
  }
})

test.describe('default formats', () => {
  test('without "format", it-IT shows 25/12/2026 and en-US shows 12/25/2026 identically in every engine', issue(10), async ({ page }) => {
    await createPicker(page, 'DatePicker', { locale: 'it-IT', date: '2026-12-25' })
    await expect(fields(page).first()).toHaveValue('25/12/2026')
    await createPicker(page, 'DatePicker', { locale: 'en-US', date: '2026-12-25' })
    await expect(fields(page).first()).toHaveValue('12/25/2026')
    await createPicker(page, 'DatePicker', { locale: 'en-US', date: '2026-12-25 21:05:00', format: 'datetime' })
    await expect(fields(page).first()).toHaveValue('12/25/2026 09:05 PM')
  })
  test('without "format", other locales use Y-m-d and H:i:s', issue(10), async ({ page }) => {
    await createPicker(page, 'DatePicker', { locale: 'de-DE', date: '2026-12-25' })
    await expect(fields(page).first()).toHaveValue('2026-12-25')
    await createPicker(page, 'DatePicker', { locale: 'de-DE', date: '2026-12-25 09:30:15', format: 'datetime' })
    await expect(fields(page).first()).toHaveValue('2026-12-25 09:30:15')
  })
})

// Existing inputs written by the server (#11): the picker adopts them, shows their value,
// submits the visible text, resets to the server value and gives them back on dispose.
const PREFILL = {
  DatePicker: { api: 'DatePicker', format: 'd/m/Y', values: ['31/12/2026'], other: ['15/12/2026'], cell: '15/12/2026' },
  DateRangePicker: { api: 'DateRangePicker', format: 'd/m/Y', values: ['01/12/2026', '31/12/2026'], other: ['15/12/2026', '31/12/2026'], cell: '15/12/2026' },
  'DatePicker (datetime)': { api: 'DatePicker', format: 'd/m/Y H:i', values: ['31/12/2026 08:30'], other: ['15/12/2026 08:30'], cell: '15/12/2026' },
  'DateRangePicker (datetime)': { api: 'DateRangePicker', format: 'd/m/Y H:i', values: ['01/12/2026 08:30', '31/12/2026 18:00'], other: ['15/12/2026 08:30', '31/12/2026 18:00'], cell: '15/12/2026' },
  TimePicker: { api: 'TimePicker', format: 'H:i', values: ['08:30'], other: ['09:30'] },
  TimeRangePicker: { api: 'TimeRangePicker', format: 'H:i', values: ['08:30', '17:45'], other: ['09:30', '17:45'] }
}

test.describe('server prefill on existing inputs', () => {
  for (const component of ['DatePicker', 'DateRangePicker', 'DatePicker (datetime)', 'DateRangePicker (datetime)', 'TimePicker', 'TimeRangePicker']) {
    test(`${component} enhances existing inputs, shows their server value unchanged and resets to it`, issue(...(component === 'TimeRangePicker' ? [11, 16] : [11])), async ({ page }) => {
      const { api, format, values, other, cell } = PREFILL[component]
      const range = values.length === 2
      const names = range ? ['dal', 'al'] : ['valore']
      const initial = await page.evaluate(async ({ api, format, values, names, range }) => {
        const tickTock = await import('/js/index.esm.js')
        const inputs = values.map((value, index) =>
          `<label for="field-${index}">Campo ${index}</label><input type="text" id="field-${index}" name="${names[index]}" value="${value}" class="app-field" data-app="kept" required>`)
        document.getElementById('app').innerHTML = range ?
          `<form id="form"><div id="host">${inputs.join('')}</div></form>` :
          `<form id="form">${inputs.join('')}</form>`
        window.originals = [...document.querySelectorAll('.app-field')]
        const html = document.getElementById('form').innerHTML
        const target = range ? document.getElementById('host') : window.originals[0]
        window.picker = new tickTock[api](target, { locale: 'it-IT', format, inputOnChangeDelay: 30 })
        return html
      }, { api, format, values, names, range })

      // The same nodes, with their attributes, label and server value.
      const fields = page.locator('.app-field')
      await expect(fields).toHaveCount(values.length)
      for (const [index, value] of values.entries()) {
        await expect(fields.nth(index)).toHaveValue(value)
        await expect(fields.nth(index)).toHaveAttribute('data-app', 'kept')
        await expect(fields.nth(index)).toHaveAttribute('name', names[index])
        await expect(page.getByRole('combobox', { name: `Campo ${index}` })).toHaveCount(1)
      }
      expect(await page.evaluate(() => window.picker._inputs().every((input, index) => input === window.originals[index]))).toBe(true)
      expect(await formData(page)).toEqual(values)
      await page.evaluate(() => window.picker.show())
      if (cell) {
        await expect(page.locator('#form [aria-selected="true"]').first()).toBeVisible()
        await page.locator('#form').getByRole('gridcell', { name: cellName(cell) }).first().click()
      } else {
        await page.locator('#form [data-tick-tock-hours="9"]').first().click()
      }
      await expect(fields.first()).toHaveValue(other[0])
      expect(await formData(page)).toEqual(other)

      // The native reset goes back to the value written by the server.
      // The picker applies the reset in a task queued by the reset event; waiting for a later
      // task keeps the next typing from racing with it.
      await page.evaluate(() => {
        document.getElementById('form').reset()
        return new Promise(resolve => setTimeout(resolve, 0))
      })
      await expect(fields.first()).toHaveValue(values[0])
      await expect.poll(() => formData(page)).toEqual(values)

      // dispose() gives back the same DOM, with the current text.
      await fields.first().fill(other[0])
      await page.waitForTimeout(60)
      const after = await page.evaluate(() => {
        window.picker.dispose()
        return { html: document.getElementById('form').innerHTML, values: window.originals.map(input => input.value), same: window.originals.every(input => input.isConnected) }
      })
      expect(after).toEqual({ html: initial, values: other, same: true })
    })
  }
})

test.describe('daylight saving time days', () => {
  for (const component of ['DatePicker', 'DateRangePicker']) {
    for (const value of ['2026-03-29 02:30:00', '2026-10-25 02:30:00']) {
      test(`${component} datetime keeps ${value} (Europe/Rome DST day) in the field, in FormData and in technicalValue`, issue(15), async ({ page }) => {
        // The value is a wall-clock time without time zone: in Europe/Rome 02:30 does not
        // exist on 2026-03-29 and happens twice on 2026-10-25, elsewhere it is ordinary.
        const range = component === 'DateRangePicker'
        const [day, time] = value.split(' ')
        const text = `${day.split('-').reverse().join('/')} ${time.slice(0, 5)}`
        await createPicker(page, component, { locale: 'it-IT', format: 'd/m/Y H:i', name: 'day', startName: 'from', endName: 'to' })
        await page.evaluate(() => {
          window.technical = []
          window.picker._element.addEventListener(window.picker.constructor.eventName(window.picker.constructor.NAME === 'date-picker' ? 'dateChange' : 'startDateChange'), event => window.technical.push(event.technicalValue))
        })
        await fields(page).first().fill(text)
        await expect.poll(() => page.evaluate(() => window.technical)).toEqual([value])
        await expect(fields(page).first()).toHaveValue(text)
        expect((await formData(page))[0]).toBe(text)
        expect(await page.evaluate(() => String(window.picker._startDate))).toBe(value)

        // The embedded time picker offers 02 on that day and the prefill keeps it too.
        await createPicker(page, component, range ?
          { locale: 'it-IT', format: 'd/m/Y H:i', startDate: value, endDate: `${day} 23:00:00`, startName: 'from', endName: 'to' } :
          { locale: 'it-IT', format: 'd/m/Y H:i', date: value, name: 'day' })
        await expect(fields(page).first()).toHaveValue(text)
        await page.evaluate(() => window.picker.show())
        const hours = page.locator('#picker select.tick-tock-hours').first()
        await expect(hours).toHaveValue('2')
        await hours.selectOption('3')
        await hours.selectOption('2')
        await expect(fields(page).first()).toHaveValue(text)
        expect(await page.evaluate(() => [String(window.picker._startDate), window.picker._describeDate(true).technicalValue])).toEqual([value, value])
      })
    }
  }
})

test.describe('date and time selection', () => {
  test('time tokens in the format turn the time on; "datetime" uses the default of the locale', issue(15), async ({ page }) => {
    await createPicker(page, 'DatePicker', { locale: 'it-IT', format: 'd/m/Y', date: '2026-12-31' })
    await page.evaluate(() => window.picker.show())
    await expect(page.locator('#picker .tick-tock-time-picker')).toHaveCount(0)
    await createPicker(page, 'DateRangePicker', { locale: 'it-IT', format: 'datetime', startDate: '2026-12-01 08:24:59', endDate: '2026-12-31 18:00:00' })
    await expect(fields(page).nth(0)).toHaveValue('01/12/2026 08:24')
    await expect(fields(page).nth(1)).toHaveValue('31/12/2026 18:00')
    await page.evaluate(() => window.picker.show())
    await expect(page.locator('#picker .tick-tock-time-picker')).toHaveCount(2)
  })

  test('a day chosen without a time gets defaultTime and a new day keeps the chosen time', issue(15), async ({ page }) => {
    await createPicker(page, 'DateRangePicker', { locale: 'it-IT', format: 'd/m/Y H:i', defaultTime: '09:30:00', calendarDate: '2026-12-01', startName: 'from', endName: 'to' })
    await page.evaluate(() => window.picker.show())
    // The cell name is the Intl date of the engine: "1, 01/12/2026" or "1/12/2026" (WebKit
    // on Linux writes days and months without the leading zero).
    const day = name => page.locator('#picker').getByRole('gridcell', { name: cellName(name) }).first()
    await day('01/12/2026').click()
    await expect(fields(page).nth(0)).toHaveValue('01/12/2026 09:30')
    await page.locator('#picker select.tick-tock-hours').first().selectOption('14')
    await day('03/12/2026').click()
    // The end takes the time of the start when it has none.
    await expect(fields(page).nth(1)).toHaveValue('03/12/2026 14:30')
    await day('02/12/2026').click()
    await expect(fields(page).nth(0)).toHaveValue('02/12/2026 14:30')
    expect(await formData(page)).toEqual(['02/12/2026 14:30', '03/12/2026 14:30'])
  })

  test('the Today button keeps the chosen time or uses defaultTime', issue(15), async ({ page }) => {
    await createPicker(page, 'DatePicker', { locale: 'it-IT', format: 'd/m/Y H:i', defaultTime: '09:30:00', name: 'day' })
    const today = await page.evaluate(() => new Date().toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric' }))
    await page.evaluate(() => window.picker.show())
    await page.getByRole('button', { name: 'Oggi', exact: true }).click()
    await expect(fields(page).first()).toHaveValue(`${today} 09:30`)
    await fields(page).first().fill('01/12/2026 18:45')
    await expect.poll(() => page.evaluate(() => String(window.picker._startDate))).toBe('2026-12-01 18:45:00')
    await page.getByRole('button', { name: 'Oggi', exact: true }).click()
    await expect(fields(page).first()).toHaveValue(`${today} 18:45`)
  })
})
