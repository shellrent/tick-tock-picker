import { expect, test } from '@playwright/test'

// getValidity() and validityChange (GH-15): an application that never submits a form knows
// when the visible text is not the value, and why.
const errors = new WeakMap()
test.beforeEach(async ({ page }) => {
  const messages = []
  errors.set(page, messages)
  page.on('pageerror', error => messages.push(error.message))
  await page.goto('/tests/browser/fixtures/distribution.html')
})
test.afterEach(({ page }) => expect(errors.get(page)).toEqual([]))

async function create(page, name, config = {}, html = '<div id="picker"></div>') {
  await page.evaluate(async ({ name, config, html }) => {
    const api = await import('/js/index.esm.js')
    window.api = api
    document.getElementById('app').innerHTML = `<form id="form">${html}</form>`
    window.log = []
    const host = document.getElementById('picker')
    for (const type of ['dateChange', 'startDateChange', 'endDateChange', 'timeChange', 'startTimeChange', 'endTimeChange']) {
      host.addEventListener(api[name].eventName(type), event => window.log.push([type, event.technicalValue]))
    }
    host.addEventListener(api[name].eventName('validityChange'), event => window.log.push(['validity',
      ...(event.start ? [event.start.reason, event.end.reason] : [event.reason])]))
    window.picker = new api[name](host, { locale: 'it-IT', inputOnChangeDelay: 30, calendarDate: '2026-10-01', ...config })
  }, { name, config: name.startsWith('Time') ? { ...config, calendarDate: undefined } : config, html })
}
const fields = page => page.locator('#form input:not(.tick-tock-date-picker-input-preview)')
const log = page => page.evaluate(() => window.log.splice(0))
const reason = page => page.evaluate(() => window.picker.getValidity().reason)
const settled = page => expect.poll(() => page.evaluate(() => window.picker.getValidity().pending)).toBe(false)

test('the reversed range of the issue is notified and the last valid value stays', async ({ page }) => {
  await create(page, 'DateRangePicker', { format: 'd/m/Y', inputOnChangeDelay: 0 })
  await fields(page).nth(0).fill('20/12/2026')
  await settled(page)
  await fields(page).nth(1).fill('10/12/2026')
  await expect.poll(() => reason(page)).toBe('reversed')
  expect(await log(page)).toEqual([['validity', null, 'incomplete'], ['startDateChange', '2026-12-20'], ['validity', 'reversed', 'reversed']])
  expect(await page.evaluate(() => [String(window.picker._startDate), window.picker._endDate])).toEqual(['2026-12-20', null])
  expect(await page.evaluate(() => window.picker.getValidity())).toEqual({
    valid: false, reason: 'reversed', message: 'La data di fine non può precedere quella di inizio.', pending: false,
    start: { valid: false, reason: 'reversed', message: 'La data di fine non può precedere quella di inizio.' },
    end: { valid: false, reason: 'reversed', message: 'La data di fine non può precedere quella di inizio.' }
  })
  await fields(page).nth(1).fill('24/12/2026')
  await expect.poll(() => log(page)).toEqual([['endDateChange', '2026-12-24'], ['validity', null, null]])
})

test('typing key by key notifies each change of validity once, and valid only with the value', async ({ page }) => {
  await create(page, 'DatePicker', { format: 'd/m/Y', date: '2026-10-23', inputOnChangeDelay: 200 })
  await fields(page).first().fill('')
  await settled(page)
  expect(await log(page)).toEqual([['dateChange', null]])
  await fields(page).first().pressSequentially('24/10/2026')
  expect(await page.evaluate(() => [window.log, window.picker.getValidity()])).toEqual([
    [['validity', 'unreadable']], { valid: true, reason: null, message: '', pending: true }
  ])
  await expect.poll(() => page.evaluate(() => window.log)).toEqual([['validity', 'unreadable'], ['dateChange', '2026-10-24'], ['validity', null]])
  expect(await page.evaluate(() => window.picker.getValidity().pending)).toBe(false)
})

test('a calendar click that moves the start after the end sends a single event', async ({ page }) => {
  await create(page, 'DateRangePicker', { startDate: '2026-10-10', endDate: '2026-10-15' })
  await fields(page).first().click()
  await page.locator('[data-tick-tock-date="2026-10-20"]').first().click()
  expect(await log(page)).toEqual([['endDateChange', null], ['startDateChange', '2026-10-20'], ['validity', null, 'incomplete']])
  await page.locator('[data-tick-tock-date="2026-10-22"]').first().click()
  expect(await log(page)).toEqual([['endDateChange', '2026-10-22'], ['validity', null, null]])
})

test('clear discards a wrong text also when the value was already empty', async ({ page }) => {
  await create(page, 'DateRangePicker')
  await fields(page).first().fill('abc')
  await expect.poll(() => log(page)).toEqual([['validity', 'unreadable', null]])
  await page.evaluate(() => window.picker.clear())
  await expect(fields(page).first()).toHaveValue('')
  expect(await log(page)).toEqual([['validity', null, null]])
})

test('reset, native reset and cancel notify the restored validity', async ({ page }) => {
  await create(page, 'DatePicker', { date: '2026-10-23', footer: true })
  for (const restore of [
    () => window.picker.reset(),
    () => document.getElementById('form').reset(),
    () => window.picker.show() && window.picker.cancel()
  ]) {
    await fields(page).first().fill('abc')
    await expect.poll(() => log(page)).toEqual([['validity', 'unreadable']])
    await page.evaluate(restore)
    await expect.poll(() => log(page)).toEqual([['validity', null]])
    await expect(fields(page).first()).toHaveValue('23/10/2026')
  }
})

test('update notifies a new constraint, a new language and the discarded text', async ({ page }) => {
  await create(page, 'DatePicker')
  await page.evaluate(() => window.picker.update({ required: true }))
  expect(await log(page)).toEqual([['validity', 'required']])
  await page.evaluate(() => window.picker.update({ footer: true }))
  expect(await log(page)).toEqual([])
  await page.evaluate(() => window.picker.update({ locale: 'en-GB' }))
  expect(await log(page)).toEqual([['validity', 'required']])
  expect(await page.evaluate(() => window.picker.getValidity().message)).toBe('Select a date.')
  await fields(page).first().fill('abc')
  await expect.poll(() => log(page)).toEqual([['validity', 'unreadable']])
  await page.evaluate(() => window.picker.update({ date: '2026-10-23' }))
  expect(await log(page)).toEqual([['dateChange', '2026-10-23'], ['validity', null]])
})

test('the state at creation is only readable, also with an invalid server value', async ({ page }) => {
  await create(page, 'DatePicker', { required: true })
  expect([await reason(page), await log(page)]).toEqual(['required', []])
  await page.evaluate(() => window.picker.dispose())
  await create(page, 'DatePicker', { format: 'd/m/Y' }, '<input type="text" id="picker" value="31/02/2026">')
  expect([await reason(page), await log(page)]).toEqual(['unreadable', []])
  await fields(page).first().fill('01/03/2026')
  await expect.poll(() => log(page)).toEqual([['dateChange', '2026-03-01'], ['validity', null]])
  // The reset writes the text of the server again: one event, not an empty field first.
  await page.evaluate(() => window.picker.reset())
  expect(await log(page)).toEqual([['dateChange', null], ['validity', 'unreadable']])
})

test('the invalid option is only visual', async ({ page }) => {
  await create(page, 'DatePicker', { date: '2026-10-23', invalid: true })
  await expect(page.locator('#picker')).toHaveClass(/tick-tock-is-invalid/)
  expect(await page.evaluate(() => window.picker.getValidity().valid)).toBe(true)
  await page.evaluate(() => window.picker.update({ invalid: false }))
  expect(await log(page)).toEqual([])
})

test('OK and submit on an invalid text stay blocked without repeating the event', async ({ page }) => {
  await create(page, 'DateRangePicker', { startDate: '2026-10-10', endDate: '2026-10-15', footer: true })
  await fields(page).nth(1).click()
  await fields(page).nth(1).fill('01/10/2026')
  await expect.poll(() => log(page)).toEqual([['validity', 'reversed', 'reversed']])
  expect(await page.evaluate(() => {
    const confirmed = window.picker.confirm()
    return [confirmed, document.getElementById('form').checkValidity()]
  })).toEqual([false, false])
  expect(await log(page)).toEqual([])
})

test('time pickers notify their reasons in their own namespace', async ({ page }) => {
  await create(page, 'TimePicker', { format: 'H:i', minutes: [0, 30] })
  for (const [text, expected] of [['99:99', 'unreadable'], ['09:10', 'unavailable']]) {
    await fields(page).first().fill(text)
    await expect.poll(() => log(page)).toEqual([['validity', expected]])
  }
  await fields(page).first().fill('09:30')
  await expect.poll(() => log(page)).toEqual([['timeChange', '09:30:00'], ['validity', null]])
  await page.evaluate(() => window.picker.dispose())
  await create(page, 'TimeRangePicker', { format: 'H:i', startTime: '10:00:00', endTime: '12:00:00' })
  await fields(page).nth(1).fill('09:00')
  await expect.poll(() => log(page)).toEqual([['validity', 'reversed', 'reversed']])
  await page.evaluate(() => window.picker.clear())
  expect(await log(page)).toEqual([['startTimeChange', null], ['endTimeChange', null], ['validity', null, null]])
})

test('a DatePicker does not send the event of the DateRangePicker, and dispose stops it', async ({ page }) => {
  await create(page, 'DatePicker')
  const result = await page.evaluate(async () => {
    const names = []
    const host = document.getElementById('picker')
    for (const name of ['date-picker', 'date-range-picker', 'time-picker']) {
      host.addEventListener(`validityChange.tick-tock.${name}`, () => names.push(name))
    }
    const type = text => {
      const input = host.querySelector('input:not(.tick-tock-date-picker-input-preview)')
      input.value = text
      input.dispatchEvent(new Event('input', { bubbles: true }))
    }
    type('abc')
    await Promise.resolve()
    type('')
    window.picker.dispose()
    await Promise.resolve()
    return { names, validity: window.picker.getValidity() }
  })
  expect(result).toEqual({ names: ['date-picker'], validity: null })
})
