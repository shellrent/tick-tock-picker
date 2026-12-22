import { expect, test } from '@playwright/test'

const errors = new WeakMap()
test.beforeEach(async ({ page }) => {
  const messages = []
  errors.set(page, messages)
  page.on('pageerror', error => messages.push(error.message))
  await page.goto('/tests/browser/fixtures/distribution.html')
})
test.afterEach(({ page }) => expect(errors.get(page)).toEqual([]))

// A calendar cell by its date "dd/mm/yyyy": the name is the Intl date of the engine, with
// or without the leading zeros (WebKit on Linux writes 9/8/2026).
const cellName = text => {
  const [day, month, year] = text.split('/').map(Number)
  return new RegExp(`(^|, )0?${day}/0?${month}/${year}$`)
}

async function createPicker(page, name, config = {}) {
  await page.evaluate(async ({ name, config }) => {
    const api = await import('/js/index.esm.js')
    const form = document.createElement('form')
    form.className = 'tick-tock-was-validated'
    form.addEventListener('submit', event => event.preventDefault())
    const host = document.createElement('div')
    host.id = 'picker'
    form.append(host)
    document.getElementById('app').append(form)
    window.picker = new api[name](host, {
      locale: 'it-IT', inputOnChangeDelay: 30, calendarDate: '2026-10-01', ...config
    })
    window.changes = []
    for (const event of ['dateChange', 'startDateChange', 'endDateChange', 'timeChange']) {
      host.addEventListener(api[name].eventName(event), selected => {
        window.changes.push({ event, value: selected.date instanceof Date ? selected.date.getTime() : selected.date })
      })
    }
  }, { name, config })
}

const dateInput = page => page.locator('#picker .tick-tock-date-picker-input:not(.tick-tock-date-picker-input-preview)').first()

test('invalid typed dates preserve the last valid value and never emit a normalized date', async ({ page }) => {
  await createPicker(page, 'DatePicker', { date: '2026-10-23' })
  await dateInput(page).fill('31/02/2026')
  await expect(dateInput(page)).toHaveJSProperty('validationMessage', 'Inserisci una data valida, per esempio 23/11/2006.')
  await expect.poll(() => page.evaluate(() => window.picker._startDate.day)).toBe(23)
  await expect(page.locator('#picker')).toHaveClass(/tick-tock-is-invalid/)
  expect(await page.evaluate(() => window.changes)).toEqual([])
  await dateInput(page).fill('29/02/2024')
  await expect(page.locator('#picker')).not.toHaveClass(/tick-tock-is-invalid/)
  await expect.poll(() => page.evaluate(() => window.changes.length)).toBe(1)
  expect(await page.evaluate(() => [window.picker._startDate.year, (window.picker._startDate.month - 1), window.picker._startDate.day])).toEqual([2024, 1, 29])
})

test('typing an inverted range preserves both endpoints until the range is valid', async ({ page }) => {
  await createPicker(page, 'DateRangePicker', { startDate: '2026-10-23', endDate: '2026-10-30' })
  const end = page.locator('#picker .tick-tock-date-picker-input:not(.tick-tock-date-picker-input-preview)').nth(1)
  await end.fill('20/10/2026')
  await expect(end).toHaveJSProperty('validationMessage', 'La data di fine non può precedere quella di inizio.')
  expect(await page.evaluate(() => [window.picker._startDate.day, window.picker._endDate.day, window.changes.length])).toEqual([23, 30, 0])
  await end.fill('25/10/2026')
  await expect.poll(() => page.evaluate(() => window.picker._endDate.day)).toBe(25)
  expect(await page.evaluate(() => window.changes.map(change => change.event))).toEqual(['endDateChange'])
})

test('typing both endpoints adopts the validated pair before notifying either event', async ({ page }) => {
  await createPicker(page, 'DateRangePicker', { startDate: '2026-10-23', endDate: '2026-10-30' })
  await page.evaluate(() => {
    window.snapshots = []
    for (const name of ['startDateChange', 'endDateChange']) {
      document.getElementById('picker').addEventListener(`${name}.tick-tock.date-range-picker`, () => {
        window.snapshots.push([(window.picker._startDate.month - 1), (window.picker._endDate.month - 1)])
      })
    }
    const inputs = document.querySelectorAll('#picker .tick-tock-date-picker-input:not(.tick-tock-date-picker-input-preview)')
    for (const [index, value] of ['20/11/2026', '25/11/2026'].entries()) {
      inputs[index].value = value
      inputs[index].dispatchEvent(new Event('input', { bubbles: true }))
    }
  })
  await expect.poll(() => page.evaluate(() => window.snapshots)).toEqual([[10, 10], [10, 10]])
})

test('typed bounds, disabled dates and disabled days inside a range use the same validation', async ({ page }) => {
  await createPicker(page, 'DateRangePicker', {
    minDate: '2026-10-01', maxDate: '2026-10-31', disabledDates: ['2026-10-24'],
    startDate: '2026-10-20', endDate: '2026-10-23'
  })
  const end = page.locator('#picker .tick-tock-date-picker-input:not(.tick-tock-date-picker-input-preview)').nth(1)
  for (const value of ['01/11/2026', '24/10/2026', '25/10/2026']) {
    await end.fill(value)
    await expect(end).toHaveJSProperty('validationMessage', 'La data o l’intervallo non è disponibile.')
    expect(await page.evaluate(() => window.picker._endDate.day)).toBe(23)
  }
  await end.fill('22/10/2026')
  await expect.poll(() => page.evaluate(() => window.picker._endDate.day)).toBe(22)
})

for (const [type, input, expected] of [
  ['week', '2026-W43', '2026-W43'], ['month', '2026-11', '2026-11'],
  ['quarter', '2026-Q4', '2026-Q4'], ['year', '2027', '2027']
]) {
  test(`typed ${type} values emit the canonical period representation (#13)`, async ({ page }) => {
    await createPicker(page, 'DatePicker', { selectionType: type, calendarDate: type === 'week' ? '2026-W43' : expected })
    await dateInput(page).fill(input)
    await expect(dateInput(page)).toHaveValue(expected)
    await expect.poll(() => page.evaluate(() => window.changes.map(change => change.value))).toEqual([expected])
  })
}

test('Italian form validation accepts a valid date without Date.parse', async ({ page }) => {
  await createPicker(page, 'DatePicker', { date: '2026-10-31', required: true })
  await page.locator('form').evaluate(form => form.dispatchEvent(new Event('submit', { cancelable: true })))
  await expect(page.locator('#picker')).toHaveClass(/tick-tock-is-valid/)
  expect(await dateInput(page).evaluate(input => input.checkValidity())).toBe(true)
})

test('event listeners cannot mutate a DatePicker value or its configuration', async ({ page }) => {
  await createPicker(page, 'DatePicker', { date: '2026-10-23' })
  await page.evaluate(() => {
    document.getElementById('picker').addEventListener('dateChange.tick-tock.date-picker', event => event.date.setFullYear(1900))
    window.picker.show()
  })
  await page.locator('#picker').getByRole('gridcell', { name: '24/10/2026', exact: true }).click()
  await expect(dateInput(page)).toHaveValue('24/10/2026')
  // The values are immutable PlainDate (#29); the events emit new Date copies.
  expect(await page.evaluate(() => [String(window.picker._startDate), String(window.picker._config.date)])).toEqual(['2026-10-24', '2026-10-23'])
})

test('configuration accepts only the technical formats, a Date or a plain value (#9)', async ({ page }) => {
  const result = await page.evaluate(async () => {
    const { DatePicker, DateRangePicker } = await import('/js/index.esm.js')
    const { PlainDate } = await import('/js/src/util/plain-date.js')
    const attempt = (Component, config) => {
      const host = document.createElement('div')
      document.getElementById('app').append(host)
      try {
        const picker = new Component(host, { locale: 'it-IT', required: false, ...config })
        const value = host.querySelector('input').value
        picker.dispose()
        return value
      } catch (error) {
        return error.constructor.name
      }
    }
    return {
      technical: attempt(DatePicker, { date: '2026-10-23' }),
      technicalTime: attempt(DatePicker, { date: '2026-10-23 09:30:00', format: 'datetime' }),
      dateObject: attempt(DatePicker, { date: new Date(2026, 9, 23) }),
      plain: attempt(DatePicker, { date: PlainDate.from('2026-10-23') }),
      timestamp: attempt(DatePicker, { date: 0 }),
      invalidDay: attempt(DatePicker, { date: '2026-02-31' }),
      invalidMonth: attempt(DatePicker, { date: '2026-13-01' }),
      text: attempt(DatePicker, { date: 'abc' }),
      localized: attempt(DatePicker, { date: '23/10/2026' }),
      isoT: attempt(DatePicker, { date: '2026-10-23T09:30', format: 'datetime' }),
      isoZ: attempt(DatePicker, { date: '2026-10-23T01:30:00Z', format: 'datetime' }),
      dateOnlyWithTime: attempt(DateRangePicker, { maxDate: '2026-12-31', format: 'datetime' })
    }
  })
  expect(result).toEqual({
    technical: '23/10/2026', technicalTime: '23/10/2026 09:30', dateObject: '23/10/2026', plain: '23/10/2026',
    timestamp: 'TypeError', invalidDay: 'RangeError', invalidMonth: 'RangeError', text: 'RangeError', localized: 'RangeError',
    isoT: 'RangeError', isoZ: 'RangeError', dateOnlyWithTime: 'RangeError'
  })
})

test('invalid times preserve the model and a valid midnight is accepted', async ({ page }) => {
  await createPicker(page, 'TimePicker', { time: '09:30:00', format: 'H:i' })
  const input = page.locator('#picker input')
  await input.fill('24:00')
  await expect(input).toHaveJSProperty('validationMessage', 'Inserisci un orario valido, per esempio 17:45.')
  expect(await page.evaluate(() => [window.picker._time.hour, window.changes.length])).toEqual([9, 0])
  await input.fill('00:00')
  await expect.poll(() => page.evaluate(() => window.changes.length)).toBe(1)
  expect(await page.evaluate(() => [window.picker._time.hour, window.picker._time.minute])).toEqual([0, 0])
})

test('typed time restrictions match the offered roll options', async ({ page }) => {
  await createPicker(page, 'TimePicker', { time: '09:30:00', format: 'H:i', hours: [8, 9], minutes: [0, 15, 30, 45] })
  const input = page.locator('#picker input')
  for (const value of ['10:30', '09:17']) {
    await input.fill(value)
    await expect(input).toHaveJSProperty('validationMessage', 'L’orario o l’intervallo non è disponibile.')
    expect(await page.evaluate(() => window.changes.length)).toBe(0)
  }
  await input.fill('08:45')
  await expect.poll(() => page.evaluate(() => window.changes.length)).toBe(1)
})

test('datetime calendar selection respects the boundary time and prevents an invalid embedded time', async ({ page }) => {
  await createPicker(page, 'DatePicker', {
    format: 'datetime', minDate: '2026-10-23 14:30:00', maxDate: '2026-10-24 15:00:00'
  })
  await page.evaluate(() => window.picker.show())
  await page.locator('#picker').getByRole('gridcell', { name: '23/10/2026', exact: true }).click()
  await expect(dateInput(page)).toHaveValue(/14:30/)
  const hours = page.locator('#picker .tick-tock-time-picker select.tick-tock-hours')
  await expect(hours.locator('option[value="13"]')).toBeDisabled()
  await hours.evaluate(element => { element.value = '13'; element.dispatchEvent(new Event('change', { bubbles: true })) })
  await expect(hours).toHaveValue('14')
  expect(await page.evaluate(() => window.changes.length)).toBe(1)
  await hours.selectOption('15')
  await expect(dateInput(page)).toHaveValue(/15:30/)
  expect(await page.evaluate(() => window.changes.length)).toBe(2)
})

test('datetime input validates time order within the same calendar day', async ({ page }) => {
  await createPicker(page, 'DateRangePicker', {
    format: 'datetime', startDate: '2026-10-23 10:00:00', endDate: '2026-10-23 12:00:00'
  })
  const end = page.locator('#picker .tick-tock-date-picker-input:not(.tick-tock-date-picker-input-preview)').nth(1)
  await end.fill('23/10/2026 09:00')
  await expect(end).toHaveJSProperty('validationMessage', 'L’orario di fine non può precedere quello di inizio.')
  expect(await page.evaluate(() => window.picker._endDate.hour)).toBe(12)
  await end.fill('23/10/2026 14:00')
  await expect.poll(() => page.evaluate(() => window.picker._endDate.hour)).toBe(14)
})

test('invalid configured values fail before replacing an existing instance', async ({ page }) => {
  await createPicker(page, 'DatePicker', { date: '2026-10-23' })
  const result = await page.evaluate(async () => {
    const { DatePicker } = await import('/js/index.esm.js')
    let rejected = false
    try {
      new DatePicker('#picker', { locale: 'it-IT', date: '31/02/2026' })
    } catch (error) {
      rejected = error instanceof RangeError
    }
    return { rejected, preserved: DatePicker.getInstance('#picker') === window.picker }
  })
  expect(result).toEqual({ rejected: true, preserved: true })
  await expect(dateInput(page)).toHaveValue('23/10/2026')
})

test('explicit clearing uses null and keeps required validity separate from parsing', async ({ page }) => {
  await createPicker(page, 'DatePicker', { date: '2026-10-23', required: true })
  await dateInput(page).fill('')
  await expect.poll(() => page.evaluate(() => window.picker._startDate)).toBeNull()
  expect(await page.evaluate(() => window.changes.map(change => change.value))).toEqual([null])
  expect(await dateInput(page).evaluate(input => input.validity.valueMissing)).toBe(true)
})

for (const [type, label, value, disabled] of [
  ['month', 'nov', '2026-11', '2026-11-01'],
  ['quarter', 'Q4', '2026-Q4', '2026-10-01'],
  ['year', '2026', '2026', '2026-01-01']
]) {
  test(`${type} availability is consistent when only its first day is disabled`, async ({ page }) => {
    await createPicker(page, 'DatePicker', {
      selectionType: type, calendarDate: value, minDate: value, maxDate: value, disabledDates: [disabled]
    })
    await page.evaluate(() => window.picker.show())
    await page.locator('#picker .tick-tock-calendar-cell').filter({ hasText: new RegExp(`^\\s*${label}\\s*$`) }).click()
    await expect(dateInput(page)).toHaveValue(value)
    expect(await page.evaluate(() => window.changes.map(change => change.value))).toEqual([value])
  })
}

test('years below 100 retain their literal year in parsing, rendering and selection', async ({ page }) => {
  await createPicker(page, 'DatePicker', { date: '0026-10-23', calendarDate: '0026-10-01' })
  await expect(dateInput(page)).toHaveValue('23/10/0026')
  await page.evaluate(() => window.picker.show())
  const cell = page.locator('#picker .tick-tock-calendar-cell').filter({ hasText: /^\s*24\s*$/ })
  await cell.click()
  await expect(dateInput(page)).toHaveValue('24/10/0026')
  expect(await page.evaluate(() => [window.picker._startDate.year, window.picker._describeDate(true).technicalValue, window.picker._selectionPayload().date.getFullYear()])).toEqual([26, '0026-10-24', 26])
  await expect(page.locator('#picker .tick-tock-button-year')).toHaveText('26')
})

// The state of the pickers and of the calendar has no Date (#29): only the events build one.
test('day, period and calendar state are PlainDate values', async ({ page }) => {
  const result = await page.evaluate(async () => {
    const { DatePicker, DateRangePicker } = await import('/js/index.esm.js')
    const { PlainDate } = await import('/js/src/util/plain-date.js')
    const host = () => document.getElementById('app').appendChild(document.createElement('div'))
    const day = new DatePicker(host(), { date: new Date(2026, 9, 23, 15, 45), minDate: '2026-01-01', disabledDates: [new Date(2026, 9, 25)] })
    const weeks = new DateRangePicker(host(), { selectionType: 'week', startDate: '2026-W43', endDate: '2026-W45', maxDate: '2026-W50' })
    day.show()
    const values = [day._startDate, day._config.minDate, day._config.disabledDates[0], day._calendar._calendarDate, day._calendar._startDate,
      weeks._startDate, weeks._endDate, weeks._config.maxDate]
    return { plain: values.every(value => value instanceof PlainDate), text: values.map(String) }
  })
  expect(result).toEqual({ plain: true, text: ['2026-10-23', '2026-01-01', '2026-10-25', '2026-10-23', '2026-10-23', '2026-10-19', '2026-11-02', '2026-12-13'] })
})

// Days that the browser time zone cannot represent at midnight stay selectable (#29).
for (const [timezoneId, calendarDate, cell, text, technical] of [
  // Chile skips 00:00–01:00 on 2026-09-06.
  ['America/Santiago', '2026-09-01', '06/09/2026', '06/09/2026', '2026-09-06'],
  // Samoa skipped the whole 2011-12-30.
  ['Pacific/Apia', '2011-12-01', '30/12/2011', '30/12/2011', '2011-12-30']
]) {
  test(`a day skipped by the time zone ${timezoneId} is shown and selectable`, async ({ browser }) => {
    const context = await browser.newContext({ timezoneId, locale: 'it-IT' })
    try {
      const page = await context.newPage()
      const messages = []
      page.on('pageerror', error => messages.push(error.message))
      await page.goto('http://127.0.0.1:4173/tests/browser/fixtures/distribution.html')
      await createPicker(page, 'DatePicker', { calendarDate, name: 'day' })
      await page.evaluate(() => window.picker.show())
      await page.locator('#picker').getByRole('gridcell', { name: cellName(cell) }).first().click()
      await expect(dateInput(page)).toHaveValue(text)
      expect(await page.evaluate(() => [String(window.picker._startDate), window.picker._describeDate(true).technicalValue])).toEqual([technical, technical])
      expect(messages).toEqual([])
    } finally {
      await context.close()
    }
  })
}

test('hidden seconds do not invalidate a configured datetime boundary', async ({ page }) => {
  await createPicker(page, 'DatePicker', { format: 'datetime' })
  // A Date boundary is read with its local fields; its milliseconds are dropped (#15).
  // It is built in the page, so it uses the browser time zone of the project.
  await page.evaluate(() => {
    const boundary = new Date(2026, 9, 23, 14, 30, 45, 500)
    window.picker.update({ date: boundary, minDate: boundary })
  })
  await page.locator('form').evaluate(form => form.dispatchEvent(new Event('submit', { cancelable: true })))
  expect(await dateInput(page).evaluate(input => input.checkValidity())).toBe(true)
  await dateInput(page).fill('23/10/2026 15:30')
  await expect.poll(() => page.evaluate(() => window.picker._startDate.hour)).toBe(15)
  expect(await page.evaluate(() => String(window.picker._startDate))).toBe('2026-10-23 15:30:45')
})

test('TimePicker reads the clock of a caller Date and keeps emitted Dates independent', async ({ page }) => {
  await createPicker(page, 'TimePicker', { format: 'H:i' })
  await page.evaluate(async () => {
    const { TimePicker } = await import('/js/index.esm.js')
    window.original = new Date(2026, 9, 23, 9, 30, 45, 500)
    window.picker = new TimePicker('#picker', { locale: 'it-IT', format: 'H:i', time: window.original, inputOnChangeDelay: 30 })
    document.getElementById('picker').addEventListener('timeChange.tick-tock.time-picker', event => event.date.setHours(1))
  })
  await page.locator('#picker input').fill('10:30')
  await expect.poll(() => page.evaluate(() => window.picker._time.hour)).toBe(10)
  // The state is a PlainTime (#14): the caller's day and milliseconds are not kept, the
  // seconds hidden by H:i are.
  expect(await page.evaluate(() => [window.original.getHours(), String(window.picker._time)])).toEqual([9, '10:30:45'])
  // The H:i format hides the seconds: text with seconds is not in the format (#14).
  await page.locator('#picker input').fill('10:31:15')
  await expect(page.locator('#picker input')).toHaveAttribute('aria-invalid', 'true')
  expect(await page.evaluate(() => [window.picker._time.minute, window.picker._time.second])).toEqual([30, 45])
})

test('typed datetimes and calendar day selection share the offered hour restrictions', async ({ page }) => {
  await createPicker(page, 'DatePicker', { format: 'datetime', hours: [9], minDate: '2026-10-23 14:30:00', maxDate: '2026-10-24 15:00:00' })
  await page.evaluate(() => window.picker.show())
  await expect(page.locator('#picker').getByRole('gridcell', { name: '23/10/2026', exact: true })).toHaveClass(/tick-tock-disabled/)
  await page.locator('#picker').getByRole('gridcell', { name: '24/10/2026', exact: true }).click()
  await expect(dateInput(page)).toHaveValue(/09:00/)
  await dateInput(page).fill('24/10/2026 10:30')
  await expect(dateInput(page)).toHaveJSProperty('validationMessage', 'La data o l’intervallo non è disponibile.')
  expect(await page.evaluate(() => window.picker._startDate.hour)).toBe(9)
})

test('the format option drives the field text and accepts typing only in that format (#10)', async ({ page }) => {
  await createPicker(page, 'DatePicker', { date: '2026-10-23', format: 'd M Y' })
  await expect(dateInput(page)).toHaveValue('23 ott 2026')
  await dateInput(page).fill('24/10/2026')
  await expect(dateInput(page)).toHaveJSProperty('validationMessage', 'Inserisci una data valida, per esempio 23 nov 2006.')
  expect(await page.evaluate(() => window.picker._startDate.day)).toBe(23)
  await dateInput(page).fill('24 OTT 2026')
  await expect.poll(() => page.evaluate(() => window.picker._startDate.day)).toBe(24)
  expect(await page.evaluate(async () => {
    const { DatePicker } = await import('/js/index.esm.js')
    const errors = []
    for (const config of [{ format: 'H:i' }, { timepicker: true }, { format: 'd/m/Y T' }, { format: 'd/m/Y', selectionType: 'month' }, { inputDateFormat: () => '' }]) {
      const host = document.createElement('div')
      document.getElementById('app').append(host)
      try {
        new DatePicker(host, { locale: 'it-IT', ...config })
        errors.push('created')
      } catch (error) {
        errors.push(error.constructor.name)
      }
    }
    return errors
  // Unknown options such as the removed inputDateFormat are ignored at runtime and rejected by the types.
  })).toEqual(['RangeError', 'TypeError', 'RangeError', 'RangeError', 'created'])
})

test('preset ranges adopt both endpoints before emitting their changes', async ({ page }) => {
  await createPicker(page, 'DateRangePicker', {
    startDate: '2026-10-23', endDate: '2026-10-30', ranges: { Novembre: ['2026-11-20', '2026-11-25'] }
  })
  await page.evaluate(() => {
    window.snapshots = []
    for (const name of ['startDateChange', 'endDateChange']) {
      document.getElementById('picker').addEventListener(`${name}.tick-tock.date-range-picker`, () => {
        window.snapshots.push([(window.picker._startDate.month - 1), (window.picker._endDate.month - 1)])
      })
    }
    window.picker.show()
  })
  await page.getByRole('button', { name: 'Novembre', exact: true }).click()
  const inputs = page.locator('#picker .tick-tock-date-picker-input:not(.tick-tock-date-picker-input-preview)')
  await expect(inputs.nth(0)).toHaveValue('20/11/2026')
  await expect(inputs.nth(1)).toHaveValue('25/11/2026')
  expect(await page.evaluate(() => window.snapshots)).toEqual([[10, 10], [10, 10]])
})

test('clearing an inline TimePicker emits null without an input element', async ({ page }) => {
  await createPicker(page, 'TimePicker', { type: 'inline', variant: 'select', time: '09:30:00' })
  await page.evaluate(() => window.picker.clear())
  expect(await page.evaluate(() => [window.picker._time, window.changes.map(change => change.value)])).toEqual([null, [null]])
})

test('date-only values also keep their day in a browser west of UTC', async ({ browser }) => {
  const context = await browser.newContext({ timezoneId: 'America/Los_Angeles', locale: 'it-IT' })
  try {
    const page = await context.newPage()
    const messages = []
    page.on('pageerror', error => messages.push(error.message))
    await page.goto('http://127.0.0.1:4173/tests/browser/fixtures/distribution.html')
    await createPicker(page, 'DatePicker', { date: '2026-10-23' })
    await expect(dateInput(page)).toHaveValue('23/10/2026')
    // A technical date and time is a wall-clock value: no conversion from UTC (#9).
    await page.evaluate(async () => {
      const { DatePicker } = await import('/js/index.esm.js')
      new DatePicker('#picker', { locale: 'it-IT', date: '2026-10-23 01:30:00', format: 'datetime' })
    })
    await expect(dateInput(page)).toHaveValue(/23\/10\/2026 01:30/)
    expect(messages).toEqual([])
  } finally {
    await context.close()
  }
})

test('an ISO week row remains selectable when its Monday alone is disabled', async ({ page }) => {
  await createPicker(page, 'DatePicker', {
    selectionType: 'week', calendarDate: '2026-W43', showWeekNumber: true, disabledDates: ['2026-10-19']
  })
  await page.evaluate(() => window.picker.show())
  const row = page.locator('#picker .tick-tock-calendar-row').filter({ has: page.getByRole('gridcell', { name: '19/10/2026', exact: true }) })
  await expect(row).toHaveAttribute('aria-disabled', 'false')
  await row.focus()
  await expect(row).toHaveAttribute('tabindex', '0')
  await row.click()
  await expect(dateInput(page)).toHaveValue('2026-W43')
})

test('a datetime in the repeated autumn hour is accepted and keeps its wall-clock time', async ({ page }, testInfo) => {
  // 02:30 on 2026-10-25 happens twice in Europe/Rome. The technical format has no offset
  // (#9): the value is the wall-clock time shown in the field, whatever its occurrence.
  test.skip(testInfo.project.use.timezoneId !== 'Europe/Rome', 'Specific to the Europe/Rome DST transition')
  await createPicker(page, 'DatePicker', {
    format: 'datetime', minDate: '2026-10-25 02:15:00', date: '2026-10-25 02:30:00'
  })
  await page.locator('form').evaluate(form => form.dispatchEvent(new Event('submit', { cancelable: true })))
  expect(await dateInput(page).evaluate(input => input.checkValidity())).toBe(true)
  await expect(dateInput(page)).toHaveValue('25/10/2026 02:30')
  await page.evaluate(() => window.picker.show())
  const hours = page.locator('#picker select.tick-tock-hours')
  const minutes = page.locator('#picker select.tick-tock-minutes')
  await expect(hours.locator('option[value="2"]')).toBeEnabled()
  await expect(minutes.locator('option[value="30"]')).toBeEnabled()
  await hours.selectOption('2')
  await minutes.selectOption('30')
  await expect(dateInput(page)).toHaveValue('25/10/2026 02:30')
  expect(await page.evaluate(() => String(window.picker._startDate))).toBe('2026-10-25 02:30:00')
})

test('value events expose the field text, the technical value and the plain value (#9)', async ({ page }) => {
  const result = await page.evaluate(async () => {
    const { DatePicker, DateRangePicker, TimePicker } = await import('/js/index.esm.js')
    const host = () => {
      const element = document.createElement('div')
      document.getElementById('app').append(element)
      return element
    }
    const describe = event => ({ value: event.value, technicalValue: event.technicalValue, plain: String(event.plain), field: event.target.querySelector('input')?.value })
    const events = {}

    const day = host()
    const datePicker = new DatePicker(day, { locale: 'it-IT', required: false })
    day.addEventListener(DatePicker.eventName('dateChange'), event => { events.day = describe(event) })
    datePicker._changeStartDate('2026-10-23')

    const dateTime = host()
    const dateTimePicker = new DatePicker(dateTime, { locale: 'it-IT', required: false, format: 'datetime' })
    dateTime.addEventListener(DatePicker.eventName('dateChange'), event => { events.dateTime = describe(event) })
    dateTimePicker._changeStartDate('2026-10-23 09:30:00')

    const month = host()
    const monthPicker = new DatePicker(month, { locale: 'it-IT', required: false, selectionType: 'month' })
    month.addEventListener(DatePicker.eventName('dateChange'), event => { events.month = describe(event) })
    monthPicker._changeStartDate('2026-10')

    const range = host()
    const rangePicker = new DateRangePicker(range, { locale: 'it-IT', required: false, footer: true, startDate: '2026-10-23', endDate: '2026-10-30' })
    range.addEventListener(DateRangePicker.eventName('confirm'), event => {
      events.range = { start: event.start.technicalValue, end: event.end.technicalValue, endValue: event.end.value, startDate: event.startDate instanceof Date }
    })
    rangePicker.show()
    rangePicker.confirm()

    const time = host()
    const timePicker = new TimePicker(time, { locale: 'it-IT', required: false, format: 'H:i' })
    events.time = []
    time.addEventListener(TimePicker.eventName('timeChange'), event => { events.time.push(describe(event)) })
    timePicker.update({ time: '09:30:00' })
    timePicker.clear()

    return events
  })
  expect(result).toEqual({
    day: { value: '23/10/2026', technicalValue: '2026-10-23', plain: '2026-10-23', field: '23/10/2026' },
    dateTime: { value: '23/10/2026 09:30', technicalValue: '2026-10-23 09:30:00', plain: '2026-10-23 09:30:00', field: '23/10/2026 09:30' },
    month: { value: '2026-10', technicalValue: '2026-10', plain: '2026-10-01', field: '2026-10' },
    range: { start: '2026-10-23', end: '2026-10-30', endValue: '30/10/2026', startDate: true },
    time: [
      { value: '09:30', technicalValue: '09:30:00', plain: '09:30:00', field: '09:30' },
      { value: '', technicalValue: null, plain: 'null', field: '' }
    ]
  })
})

// Range selection and hover preview work for every period type (#13).
for (const [selectionType, calendarDate, start, end, texts] of [
  // Day cells are named with the Intl date of the engine: "3, 03/11/2026", "03/11/2026"
  // or, in WebKit on Linux, "3/11/2026".
  ['week', '2026-W45', /(^|, )0?3\/11\/2026$/, /(^|, )17\/11\/2026$/, ['2026-W45', '2026-W47']],
  ['month', '2026-01', 'feb, febbraio 2026', 'apr, aprile 2026', ['2026-02', '2026-04']],
  ['quarter', '2026-Q1', '2026-Q1', '2026-Q3', ['2026-Q1', '2026-Q3']],
  ['year', '2026', '2021', '2023', ['2021', '2023']]
]) {
  test(`a ${selectionType} range is chosen in the calendar with a preview of the end`, async ({ page }) => {
    await createPicker(page, 'DateRangePicker', { selectionType, calendarDate, startName: 'from', endName: 'to' })
    await page.evaluate(() => window.picker.show())
    const cell = name => page.locator('#picker').getByRole('gridcell', { name, exact: typeof name === 'string' }).first()
    await cell(start).click()
    await cell(end).hover()
    await expect(page.locator('#picker .tick-tock-date-picker-input-preview').nth(1)).toHaveText(texts[1])
    await cell(end).click()
    const fields = page.locator('#picker .tick-tock-date-picker-input:not(.tick-tock-date-picker-input-preview)')
    await expect(fields.nth(0)).toHaveValue(texts[0])
    await expect(fields.nth(1)).toHaveValue(texts[1])
    expect(await page.evaluate(() => [window.picker._describeDate(true).technicalValue, window.picker._describeDate(false).technicalValue])).toEqual(texts)
  })
}

// The Today button is disabled exactly when today is disabled in the calendar (#12).
for (const [name, constraint] of [
  ['allowed', () => ({})],
  ['disabled by disabledDates', today => ({ disabledDates: [today] })],
  ['before minDate', (today, tomorrow) => ({ minDate: tomorrow })],
  ['excluded by a predicate', () => ({ disabledDates: '__predicate__' })]
]) {
  test(`the Today button follows the calendar when today is ${name}`, async ({ page }) => {
    const days = await page.evaluate(() => {
      const pad = value => String(value).padStart(2, '0')
      const text = date => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
      const today = new Date()
      const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1)
      return { today: text(today), tomorrow: text(tomorrow), label: today.toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric' }) }
    })
    const config = constraint(days.today, days.tomorrow)
    await page.evaluate(async config => {
      const { DatePicker } = await import('/js/index.esm.js')
      if (config.disabledDates === '__predicate__') config.disabledDates = date => String(date) === new Date().toLocaleDateString('sv-SE')
      document.getElementById('app').innerHTML = '<div id="picker"></div>'
      window.picker = new DatePicker('#picker', { locale: 'it-IT', footer: true, ...config })
      window.picker.show()
    }, config)
    const disabled = name !== 'allowed'
    const today = page.getByRole('button', { name: 'Oggi', exact: true })
    await (disabled ? expect(today).toBeDisabled() : expect(today).toBeEnabled())
    await expect(page.locator('#picker').getByRole('gridcell', { name: cellName(days.label) }).first())
      .toHaveAttribute('aria-disabled', String(disabled))
  })
}

test('disabledDates written as an HTML attribute disable single days and ranges (#12)', async ({ page }) => {
  await page.evaluate(async () => {
    const { DatePicker } = await import('/js/index.esm.js')
    document.getElementById('app').innerHTML = `<div id="summer" data-tick-tock-disabled-dates='["2026-12-25", ["2026-08-10", "2026-08-20"]]'></div>
      <div id="winter" data-tick-tock-disabled-dates='["2026-12-25", ["2026-08-10", "2026-08-20"]]'></div>`
    new DatePicker('#summer', { locale: 'it-IT', calendarDate: '2026-08-01' }).show()
    new DatePicker('#winter', { locale: 'it-IT', calendarDate: '2026-12-01', container: false }).show()
  })
  const cell = (host, text) => page.locator(host).getByRole('gridcell', { name: cellName(text) }).first()
  for (const [text, disabled] of [['09/08/2026', 'false'], ['10/08/2026', 'true'], ['15/08/2026', 'true'], ['20/08/2026', 'true'], ['21/08/2026', 'false']]) {
    await expect(cell('#summer', text)).toHaveAttribute('aria-disabled', disabled)
  }
  await expect(cell('#winter', '25/12/2026')).toHaveAttribute('aria-disabled', 'true')
  await expect(cell('#winter', '24/12/2026')).toHaveAttribute('aria-disabled', 'false')
})
