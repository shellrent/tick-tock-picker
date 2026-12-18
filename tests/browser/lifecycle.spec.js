import { expect, test } from '@playwright/test'

const errors = new WeakMap()
test.beforeEach(async ({ page }) => {
  const messages = []
  errors.set(page, messages)
  page.on('pageerror', error => messages.push(error.message))
  await page.goto('/tests/browser/fixtures/distribution.html')
})
test.afterEach(({ page }) => expect(errors.get(page)).toEqual([]))

async function setup(page, name, config = {}) {
  await page.evaluate(async ({ name, config }) => {
    const api = await import('/js/index.esm.js')
    const form = document.createElement('form')
    const host = document.createElement('div')
    host.id = 'picker'
    host.innerHTML = '<span id="application-child">Application content</span>'
    form.append(host)
    document.getElementById('app').append(form)
    window.picker = new api[name](host, {
      locale: 'it-IT', required: false, inputOnChangeDelay: 30, calendarDate: '2026-10-01', ...config
    })
    window.events = []
    for (const event of ['dateChange', 'startDateChange', 'endDateChange', 'timeChange', 'show', 'shown', 'hide', 'hidden', 'confirm', 'cancel']) {
      host.addEventListener(api[name].eventName(event), () => window.events.push(event))
    }
  }, { name, config })
}
const dateInput = page => page.locator('#picker .tick-tock-date-picker-input:not(.tick-tock-date-picker-input-preview)').first()

test('cancel restores an initially empty TimePicker without introducing epoch time', async ({ page }) => {
  await setup(page, 'TimePicker', { time: null, format: 'H:i' })
  await page.evaluate(() => window.picker.show())
  await page.locator('#picker [data-tick-tock-hours="9"]').click()
  await page.evaluate(() => window.picker.cancel())
  await expect(page.locator('#picker input')).toHaveValue('')
  expect(await page.evaluate(() => window.picker._time)).toBeNull()
})

test('DatePicker.reset restores the configured date', async ({ page }) => {
  await setup(page, 'DatePicker', { date: '2026-10-23' })
  await dateInput(page).fill('24/10/2026')
  await expect.poll(() => page.evaluate(() => window.picker._startDate.day)).toBe(24)
  await page.evaluate(() => window.picker.reset())
  await expect(dateInput(page)).toHaveValue('23/10/2026')
})

test('a partial time update preserves the selected value and refreshes visible options', async ({ page }) => {
  await setup(page, 'TimePicker', { time: '09:30:00' })
  await page.evaluate(() => window.picker.update({ locale: 'en-US', hours: [9, 10], placeholder: 'Updated' }))
  await expect(page.locator('#picker input')).toHaveValue('09:30 AM')
  await expect(page.locator('#picker input')).toHaveAttribute('placeholder', 'Updated')
  await expect(page.locator('#picker [data-tick-tock-hours]')).toHaveCount(2)
})

test('date updates dispose previous calendars and preserve application-owned children', async ({ page }) => {
  await setup(page, 'DateRangePicker', { startDate: '2026-10-23', endDate: '2026-10-30' })
  const result = await page.evaluate(async () => {
    const { default: Calendar } = await import('/js/src/calendar.js')
    const oldCalendar = window.picker._calendar._element
    window.picker.update({ calendars: 1 })
    return { oldDisposed: Calendar.getInstance(oldCalendar) === null }
  })
  expect(result.oldDisposed).toBe(true)
  await expect(page.locator('#application-child')).toHaveCount(1)
  await expect(dateInput(page)).toHaveValue('23/10/2026')
})

test('disposing a date picker removes its window resize listener', async ({ page }) => {
  await setup(page, 'DatePicker')
  const value = await page.evaluate(() => {
    const instance = window.picker
    instance.dispose()
    window.dispatchEvent(new Event('resize'))
    return instance._mobile
  })
  expect(value).toBeNull()
})

test('a popup in an external container remains open while selecting a time', async ({ page }) => {
  await setup(page, 'TimePicker', { time: '09:30:00', format: 'H:i', container: true })
  await page.evaluate(() => window.picker.show())
  await page.locator('.tick-tock-time-picker-dropdown [data-tick-tock-hours="10"]').click()
  await expect(page.locator('.tick-tock-time-picker-dropdown')).toBeVisible()
  await expect(page.locator('#picker input')).toHaveValue('10:30')
})

test('a throwing renderer during replacement leaves the existing instance usable', async ({ page }) => {
  await setup(page, 'DatePicker', { date: '2026-10-23' })
  const result = await page.evaluate(async () => {
    const { DatePicker } = await import('/js/index.esm.js')
    let rejected = false
    try {
      new DatePicker('#picker', { renderDayCell: () => { throw new Error('render failed') } })
    } catch {
      rejected = true
    }
    return { rejected, preserved: DatePicker.getInstance('#picker') === window.picker, active: window.picker._element !== null }
  })
  expect(result).toEqual({ rejected: true, preserved: true, active: true })
  await expect(dateInput(page)).toHaveValue('23/10/2026')
})

for (const name of ['DatePicker', 'DateRangePicker']) {
  test(`${name} cancel restores null endpoints and reports rollback once`, async ({ page }) => {
    await setup(page, name, { footer: true })
    await page.evaluate(() => window.picker.show())
    await page.locator('#picker').getByRole('gridcell', { name: '15/10/2026', exact: true }).first().click()
    await page.getByRole('button', { name: 'Annulla', exact: true }).click()
    await expect(dateInput(page)).toHaveValue('')
    expect(await page.evaluate(() => [window.picker._startDate, window.picker._endDate])).toEqual([null, null])
    const change = name === 'DatePicker' ? 'dateChange' : 'startDateChange'
    expect(await page.evaluate(() => window.events)).toEqual(['show', 'shown', change, 'hide', change, 'cancel', 'hidden'])
  })
}

for (const gesture of ['escape', 'outside']) {
  test(`footer dismissal via ${gesture} restores the opening value`, async ({ page }) => {
    await setup(page, 'TimePicker', { time: '09:30:00', format: 'H:i' })
    await page.evaluate(() => window.picker.show())
    await page.locator('#picker [data-tick-tock-hours="10"]').click()
    if (gesture === 'escape') {
      await page.locator('#picker input').press('Escape')
    } else {
      await page.mouse.click(1200, 850)
    }
    await expect(page.locator('#picker input')).toHaveValue('09:30')
    await expect(page.locator('#picker')).not.toHaveClass(/\btick-tock-show\b/)
    expect(await page.evaluate(() => window.events.filter(event => event === 'cancel'))).toHaveLength(1)
  })
}

test('OK flushes pending input and confirms once before the popup becomes hidden', async ({ page }) => {
  await setup(page, 'TimePicker', { time: '09:30:00', format: 'H:i', inputOnChangeDelay: 1000 })
  await page.evaluate(() => window.picker.show())
  await page.locator('#picker input').fill('10:45')
  await page.getByRole('button', { name: 'OK', exact: true }).click()
  await expect(page.locator('#picker input')).toHaveValue('10:45')
  expect(await page.evaluate(() => window.events)).toEqual(['show', 'shown', 'timeChange', 'hide', 'confirm', 'hidden'])
  expect(await page.evaluate(() => window.picker.confirm())).toBe(false)
})

test('invalid input prevents confirmation and preserves the last valid model', async ({ page }) => {
  await setup(page, 'DatePicker', { date: '2026-10-23', footer: true })
  await page.evaluate(() => window.picker.show())
  await dateInput(page).fill('31/02/2026')
  await page.getByRole('button', { name: 'OK', exact: true }).click()
  await expect(page.locator('#picker')).toHaveClass(/\btick-tock-show\b/)
  expect(await page.evaluate(() => [window.picker._startDate.day, window.events.includes('confirm')])).toEqual([23, false])
})

test('optional ranges can be partially selected but must be complete or empty to confirm', async ({ page }) => {
  await setup(page, 'DateRangePicker', { footer: true })
  await page.evaluate(() => window.picker.show())
  await page.locator('#picker').getByRole('gridcell', { name: '15/10/2026', exact: true }).first().click()
  expect(await page.evaluate(() => window.picker.confirm())).toBe(false)
  await expect(page.locator('#picker')).toHaveClass(/\btick-tock-show\b/)
  await page.evaluate(() => window.picker.clear())
  expect(await page.evaluate(() => window.picker.confirm())).toBe(true)
})

for (const name of ['DatePicker', 'TimePicker']) {
  test(`${name} honors canceled show and hide events`, async ({ page }) => {
    await setup(page, name)
    const result = await page.evaluate(async name => {
      const api = await import('/js/index.esm.js')
      const host = document.getElementById('picker')
      const prevent = event => event.preventDefault()
      host.addEventListener(api[name].eventName('show'), prevent)
      const showBlocked = window.picker.show() === false && !host.classList.contains('tick-tock-show')
      host.removeEventListener(api[name].eventName('show'), prevent)
      window.picker.show()
      host.addEventListener(api[name].eventName('hide'), prevent)
      const hideBlocked = window.picker.cancel() === false && host.classList.contains('tick-tock-show')
      host.removeEventListener(api[name].eventName('hide'), prevent)
      window.picker.cancel()
      return { showBlocked, hideBlocked }
    }, name)
    expect(result).toEqual({ showBlocked: true, hideBlocked: true })
  })
}

test('clear and reset cancel pending edits without emitting redundant value events', async ({ page }) => {
  await setup(page, 'DatePicker', { date: '2026-10-23', inputOnChangeDelay: 200 })
  await dateInput(page).fill('24/10/2026')
  await page.evaluate(() => { window.picker.clear(); window.picker.clear(); window.picker.reset(); window.picker.reset() })
  await expect(dateInput(page)).toHaveValue('23/10/2026')
  await page.waitForTimeout(250)
  await expect(dateInput(page)).toHaveValue('23/10/2026')
  expect(await page.evaluate(() => window.events)).toEqual(['dateChange', 'dateChange'])
})

test('updates preserve live values while explicit values replace the reset baseline', async ({ page }) => {
  await setup(page, 'TimePicker', { time: '09:30:00', format: 'H:i' })
  await page.locator('#picker input').fill('10:45')
  await expect.poll(() => page.evaluate(() => window.picker._time.hour)).toBe(10)
  await page.evaluate(() => { window.picker.update({ placeholder: 'Keep value' }); window.picker.reset() })
  await expect(page.locator('#picker input')).toHaveValue('09:30')
  await page.evaluate(() => window.picker.update({ time: '11:15:00' }))
  await page.locator('#picker input').fill('12:30')
  await expect.poll(() => page.evaluate(() => window.picker._time.hour)).toBe(12)
  await page.evaluate(() => window.picker.reset())
  await expect(page.locator('#picker input')).toHaveValue('11:15')
})

test('failed constraint and rendering updates preserve the instance, DOM, and selection', async ({ page }) => {
  await setup(page, 'DatePicker', { date: '2026-10-23' })
  const result = await page.evaluate(() => {
    const input = window.picker._startInput
    let rejected = 0
    for (const patch of [{ minDate: '2026-11-01' }, { renderDayCell: () => { throw new Error('render failed') } }]) {
      try { window.picker.update(patch) } catch { rejected++ }
    }
    return { rejected, sameInput: input === window.picker._startInput, date: window.picker._startDate.day }
  })
  expect(result).toEqual({ rejected: 2, sameInput: true, date: 23 })
  await expect(dateInput(page)).toHaveValue('23/10/2026')
})

test('old inputs and roll cells stop reacting after update and disposal', async ({ page }) => {
  await setup(page, 'TimePicker', { time: '09:30:00', format: 'H:i' })
  const result = await page.evaluate(() => {
    const input = window.picker._input
    const cell = document.querySelector('#picker [data-tick-tock-hours="10"]')
    window.picker.update({ time: '11:30:00' })
    input.value = '15:00'
    input.dispatchEvent(new Event('input'))
    cell.click()
    const hour = window.picker._time.hour
    const current = window.picker._input
    window.picker.dispose()
    current.dispatchEvent(new Event('input'))
    return hour
  })
  expect(result).toBe(11)
})

test('an open options update preserves visibility and the opening cancellation baseline', async ({ page }) => {
  await setup(page, 'TimePicker', { time: '09:30:00', format: 'H:i' })
  await page.evaluate(() => window.picker.show())
  await page.locator('#picker [data-tick-tock-hours="10"]').click()
  await page.evaluate(() => window.picker.update({ variant: 'select', container: true }))
  await expect(page.locator('.tick-tock-time-picker-dropdown')).toBeVisible()
  await expect(page.locator('.tick-tock-time-picker-dropdown select.tick-tock-hours')).toHaveValue('10')
  await page.locator('.tick-tock-time-picker-dropdown select.tick-tock-hours').selectOption('11')
  await page.evaluate(() => window.picker.cancel())
  await expect(page.locator('#picker input')).toHaveValue('09:30')
  expect(await page.evaluate(() => window.events.filter(event => ['show', 'shown'].includes(event)))).toEqual(['show', 'shown'])
})

test('switching to inline or disabled closes the old view and disposes its positioning', async ({ page }) => {
  await setup(page, 'TimePicker', { time: '00:00:00', format: 'H:i', container: true })
  const result = await page.evaluate(() => {
    window.picker.show()
    const popper = window.picker._popper
    let destroyed = 0
    const destroy = popper.destroy
    popper.destroy = () => { destroyed++; destroy() }
    window.picker.update({ type: 'inline', variant: 'select' })
    const inline = [window.picker._popper, window.picker._input, window.picker.show()]
    window.picker.update({ type: 'dropdown', disabled: true })
    return { destroyed, inline, shown: window.picker.show(), session: window.picker._session }
  })
  expect(result).toEqual({ destroyed: 1, inline: [null, null, false], shown: false, session: null })
  await expect(page.locator('.tick-tock-time-picker-dropdown')).toHaveCount(1)
  await expect(page.locator('#picker input')).toBeDisabled()
})

test('updates and replacements restore host attributes without removing application content or listeners', async ({ page }) => {
  const result = await page.evaluate(async () => {
    const { TimePicker } = await import('/js/index.esm.js')
    const host = document.createElement('div')
    host.className = 'application tick-tock-is-valid'
    host.setAttribute('aria-expanded', 'mixed')
    host.setAttribute('data-tick-tock-toggle', 'application')
    const child = document.createElement('span')
    host.append(child)
    document.getElementById('app').append(host)
    let clicks = 0
    child.addEventListener('click', () => clicks++)
    const first = new TimePicker(host, { size: 'sm', container: true })
    first.update({ size: 'lg', invalid: true })
    host.classList.add('added-later')
    const second = new TimePicker(host, { container: true })
    const oldDisposed = first._element === null
    second.dispose()
    second.dispose()
    child.click()
    return { oldDisposed, clicks, nodes: host.childNodes.length, classes: [...host.classList].sort(),
      aria: host.getAttribute('aria-expanded'), toggle: host.getAttribute('data-tick-tock-toggle'),
      menus: document.querySelectorAll('.tick-tock-time-picker-dropdown').length, registered: TimePicker.getInstance(host) }
  })
  expect(result).toEqual({ oldDisposed: true, clicks: 1, nodes: 1, classes: ['added-later', 'application', 'tick-tock-is-valid'],
    aria: 'mixed', toggle: 'application', menus: 0, registered: null })
})

test('repeated date updates own one resize and submit listener per live instance', async ({ page }) => {
  const result = await page.evaluate(async () => {
    const { DatePicker } = await import('/js/index.esm.js')
    const callbacks = { resize: new Set(), submit: new Set() }
    const add = EventTarget.prototype.addEventListener
    const remove = EventTarget.prototype.removeEventListener
    EventTarget.prototype.addEventListener = function (type, callback, ...args) {
      if ((this === window && type === 'resize') || (this instanceof HTMLFormElement && type === 'submit')) {
        callbacks[type].add(callback)
      }
      return add.call(this, type, callback, ...args)
    }
    EventTarget.prototype.removeEventListener = function (type, callback, ...args) {
      callbacks[type]?.delete(callback)
      return remove.call(this, type, callback, ...args)
    }
    try {
      const form = document.createElement('form')
      const hosts = [document.createElement('div'), document.createElement('div')]
      form.append(...hosts)
      document.getElementById('app').append(form)
      const pickers = hosts.map(host => new DatePicker(host))
      for (const picker of pickers) {
        for (let index = 0; index < 3; index++) { picker.update({ placeholder: `Edit ${index}` }) }
      }
      const sizes = () => [callbacks.resize.size, callbacks.submit.size]
      const both = sizes()
      pickers[0].dispose()
      const one = sizes()
      window.dispatchEvent(new Event('resize'))
      form.dispatchEvent(new Event('submit'))
      pickers[1].dispose()
      return { both, one, none: sizes() }
    } finally {
      EventTarget.prototype.addEventListener = add
      EventTarget.prototype.removeEventListener = remove
    }
  })
  expect(result).toEqual({ both: [2, 2], one: [1, 1], none: [0, 0] })
})

test('a failure after child construction releases all staged child instances', async ({ page }) => {
  const result = await page.evaluate(async () => {
    const { DateRangePicker, TimePicker } = await import('/js/index.esm.js')
    const { default: Calendar } = await import('/js/src/calendar.js')
    const calendarBind = Calendar.prototype._bindView
    const timeBuild = TimePicker.prototype._buildView
    const calendars = []
    const times = []
    Calendar.prototype._bindView = function () { calendars.push(this._element); calendarBind.call(this) }
    TimePicker.prototype._buildView = function () {
      times.push(this._element)
      timeBuild.call(this)
      if (times.length === 2) { throw new Error('child build failed') }
    }
    const host = document.createElement('div')
    host.innerHTML = '<span>Original</span>'
    document.getElementById('app').append(host)
    let rejected = false
    try {
      new DateRangePicker(host, { format: 'datetime', container: true })
    } catch {
      rejected = true
    } finally {
      Calendar.prototype._bindView = calendarBind
      TimePicker.prototype._buildView = timeBuild
    }
    return { rejected, markup: host.innerHTML, root: DateRangePicker.getInstance(host),
      calendars: calendars.map(element => Calendar.getInstance(element)),
      times: times.map(element => TimePicker.getInstance(element)), menus: document.querySelectorAll('.tick-tock-date-picker-dropdown').length }
  })
  expect(result).toEqual({ rejected: true, markup: '<span>Original</span>', root: null, calendars: [null], times: [null, null], menus: 0 })
})

test('positioning failures leave closed show and open update states recoverable', async ({ page }) => {
  await setup(page, 'TimePicker', { time: '09:30:00' })
  const result = await page.evaluate(() => {
    const create = window.picker._createPopper
    window.picker._createPopper = () => { throw new Error('position failed') }
    let rejected = 0
    try { window.picker.show() } catch { rejected++ }
    const closed = !window.picker._isShown() && !window.picker._focustrap._isActive && !window.picker._session
    window.picker._createPopper = create
    window.picker.show()
    const input = window.picker._input
    const popper = window.picker._popper
    window.picker._createPopper = () => { throw new Error('position failed') }
    try { window.picker.update({ placeholder: 'Fail' }) } catch { rejected++ }
    window.picker._createPopper = create
    return { rejected, closed, preserved: input === window.picker._input && popper === window.picker._popper && window.picker._isShown() }
  })
  expect(result).toEqual({ rejected: 2, closed: true, preserved: true })
})

for (const event of ['show', 'hide', 'timeChange', 'confirm', 'cancel']) {
  test(`disposal inside ${event} leaves no active session or resources`, async ({ page }) => {
    await setup(page, 'TimePicker', { time: '09:30:00', inputOnChangeDelay: 1000 })
    await page.evaluate(event => {
      const picker = window.picker
      picker._element.addEventListener(`${event}.tick-tock.time-picker`, () => picker.dispose())
      if (event === 'show') {
        picker.show()
      } else {
        picker.show()
        if (event === 'timeChange') {
          picker._input.value = '10:30'
          picker.confirm()
        } else if (event === 'cancel') {
          picker.cancel()
        } else {
          picker.confirm()
        }
      }
    }, event)
    expect(await page.evaluate(() => [window.picker._element, window.picker._scope, window.picker._popper])).toEqual([null, null, null])
    await expect(page.locator('#picker .tick-tock-time-picker-input-group')).toHaveCount(0)
  })
}

test('pending timers cannot write after update or disposal', async ({ page }) => {
  // The debounce must outlast the time between typing and update()/dispose() even on a
  // slow CI runner: with 100 ms the timer could fire first and legitimately adopt the text.
  await setup(page, 'TimePicker', { time: '09:30:00', format: 'H:i', inputOnChangeDelay: 1000 })
  await page.locator('#picker input').fill('10:30')
  await page.evaluate(() => window.picker.update({ placeholder: 'Updated' }))
  await page.waitForTimeout(1100)
  await expect(page.locator('#picker input')).toHaveValue('09:30')
  await page.locator('#picker input').fill('11:30')
  await page.evaluate(() => window.picker.dispose())
  await page.waitForTimeout(1100)
  expect(await page.evaluate(() => window.events)).toEqual([])
})

test('range rollback and reset preserve date-time values, copies, and an explicit new reset baseline', async ({ page }) => {
  // With a time the state is a PlainDateTime (#15); the events emit new Date copies.
  await setup(page, 'DateRangePicker', { format: 'd/m/Y H:i:s', startDate: '2026-10-23 09:30:45', endDate: '2026-10-24 11:15:30' })
  const result = await page.evaluate(() => {
    const picker = window.picker
    const values = () => [String(picker._startDate), String(picker._endDate)]
    const original = values()
    picker.show()
    picker.clear()
    picker._element.addEventListener('cancel.tick-tock.date-range-picker', event => {
      event.startDate.setFullYear(1900)
      event.endDate.setFullYear(1900)
    })
    picker.cancel()
    const rollback = values()
    picker.update({ startDate: '2026-10-25 10:00:15', endDate: '2026-10-26 12:00:30' })
    const configured = values()
    picker.clear()
    picker.reset()
    return { original, rollback, configured, reset: values() }
  })
  expect(result.original).toEqual(['2026-10-23 09:30:45', '2026-10-24 11:15:30'])
  expect(result.rollback).toEqual(result.original)
  expect(result.configured).toEqual(['2026-10-25 10:00:15', '2026-10-26 12:00:30'])
  expect(result.reset).toEqual(result.configured)
})

test('single-date presets never adopt an unused end value or emit its event', async ({ page }) => {
  await setup(page, 'DatePicker', { format: 'datetime', calendars: 2, ranges: { Preset: ['2026-10-23 09:30:00', '2026-10-24 09:30:00'] } })
  await page.evaluate(() => window.picker.show())
  await page.getByRole('button', { name: 'Preset', exact: true }).click()
  expect(await page.evaluate(() => [window.picker._endDate, window.picker._ownTimePickers.length, window.events.filter(event => event.endsWith('DateChange'))])).toEqual([null, 1, []])
  await expect(dateInput(page)).toHaveValue('23/10/2026 09:30')
})

test('period cancel and reset keep canonical payloads', async ({ page }) => {
  await setup(page, 'DatePicker', { selectionType: 'month', date: '2026-10', footer: true })
  await page.evaluate(() => {
    window.payloads = []
    document.getElementById('picker').addEventListener('cancel.tick-tock.date-picker', event => window.payloads.push(event.date))
    window.picker.show()
  })
  await dateInput(page).fill('2026-11')
  await expect(dateInput(page)).toHaveValue('2026-11')
  await page.evaluate(() => window.picker.cancel())
  await expect(dateInput(page)).toHaveValue('2026-10')
  expect(await page.evaluate(() => window.payloads)).toEqual(['2026-10'])
  await page.evaluate(() => { window.picker.update({ date: '2026-12' }); window.picker.clear(); window.picker.reset() })
  await expect(dateInput(page)).toHaveValue('2026-12')
})

test('direct hide keeps edits, while a completed calendar selection confirms without a footer', async ({ page }) => {
  await setup(page, 'DatePicker', { date: '2026-10-23' })
  await page.evaluate(() => window.picker.show())
  await dateInput(page).fill('24/10/2026')
  await page.evaluate(() => window.picker.hide())
  await expect(dateInput(page)).toHaveValue('24/10/2026')
  expect(await page.evaluate(() => window.events)).toEqual(['show', 'shown', 'dateChange', 'hide', 'hidden'])
  await page.evaluate(() => { window.events = []; window.picker.show() })
  await page.getByRole('gridcell', { name: '25/10/2026', exact: true }).click()
  await expect(page.locator('#picker')).not.toHaveClass(/\btick-tock-show\b/)
  expect(await page.evaluate(() => window.events)).toEqual(['show', 'shown', 'dateChange', 'hide', 'confirm', 'hidden'])
})

test('only changed endpoints emit when resetting a range, and callbacks see the restored pair', async ({ page }) => {
  await setup(page, 'DateRangePicker', { startDate: '2026-10-23', endDate: '2026-10-24' })
  const result = await page.evaluate(() => {
    const picker = window.picker
    picker.clear()
    const pairs = []
    for (const event of ['startDateChange', 'endDateChange']) {
      picker._element.addEventListener(`${event}.tick-tock.date-range-picker`, () => pairs.push([picker._startDate.day, picker._endDate.day]))
    }
    picker.reset()
    picker.reset()
    return pairs
  })
  expect(result).toEqual([[23, 24], [23, 24]])
})

test('time constraints reject an incompatible update and a now-incompatible reset without changing the instance', async ({ page }) => {
  await setup(page, 'TimePicker', { time: '09:30:00', format: 'H:i' })
  const result = await page.evaluate(() => {
    const picker = window.picker
    const input = picker._input
    let rejected = 0
    try { picker.update({ hours: [10] }) } catch { rejected++ }
    const untouched = input === picker._input && picker._config.hours === null
    picker._input.value = '10:30'
    picker._flushInput(false)
    picker.update({ hours: [10] })
    try { picker.reset() } catch { rejected++ }
    return { rejected, untouched, hour: picker._time.hour, text: picker._input.value }
  })
  expect(result).toEqual({ rejected: 2, untouched: true, hour: 10, text: '10:30' })
})

test('updates replace the open snapshot only for explicit values or incompatible new constraints', async ({ page }) => {
  await setup(page, 'TimePicker', { time: '09:30:00', format: 'H:i' })
  const result = await page.evaluate(() => {
    const picker = window.picker
    picker.show()
    picker._input.value = '10:30'
    picker._flushInput(false)
    picker.update({ hours: [10, 11] })
    picker._input.value = '11:30'
    picker._flushInput(false)
    picker.cancel()
    const constrained = picker._time.hour
    picker.show()
    picker.update({ time: '11:45:00' })
    picker.clear()
    picker.cancel()
    return { constrained, explicit: picker._input.value }
  })
  expect(result).toEqual({ constrained: 10, explicit: '11:45' })
})

test('programmatic opening and open roll updates scroll to the selected value', async ({ page }) => {
  await setup(page, 'TimePicker', { time: '23:45:00', format: 'H:i', container: true })
  await page.evaluate(() => window.picker.show())
  await expect(page.locator('.tick-tock-time-picker-dropdown [data-tick-tock-hours="23"]')).toBeInViewport()
  await page.evaluate(() => window.picker.update({ time: '20:30:00' }))
  await expect(page.locator('.tick-tock-time-picker-dropdown [data-tick-tock-hours="20"]')).toHaveAttribute('aria-selected', 'true')
  await expect(page.locator('.tick-tock-time-picker-dropdown [data-tick-tock-hours="20"]')).toBeInViewport()
})

for (const operation of ['clear', 'cancel', 'selection']) {
  test(`DatePicker can be disposed during the value event of ${operation}`, async ({ page }) => {
    await setup(page, 'DatePicker', { date: '2026-10-23', footer: true })
    await page.evaluate(operation => {
      const picker = window.picker
      picker.show()
      if (operation === 'cancel') { picker.clear() }
      picker._element.addEventListener('dateChange.tick-tock.date-picker', () => picker.dispose())
      if (operation !== 'selection') { picker[operation]() }
    }, operation)
    if (operation === 'selection') {
      await page.getByRole('gridcell', { name: '24/10/2026', exact: true }).click()
    }
    expect(await page.evaluate(() => window.picker._element)).toBeNull()
  })
}

test('Calendar refresh and partial updates preserve live selection, navigation, and its parent listeners', async ({ page }) => {
  await page.evaluate(async () => {
    const { default: Calendar } = await import('/js/src/calendar.js')
    const host = document.createElement('div')
    host.id = 'calendar'
    document.getElementById('app').append(host)
    window.calendar = new Calendar(host, { locale: 'it-IT', calendarDate: '2026-10-01', range: false })
    window.selections = 0
    host.addEventListener(Calendar.eventName('startDateChange'), () => window.selections++)
  })
  await page.getByRole('gridcell', { name: '24/10/2026', exact: true }).click()
  await page.evaluate(() => { window.calendar.refresh(); window.calendar.update({ showWeekNumber: true }) })
  expect(await page.evaluate(() => [window.calendar._startDate.day, window.calendar._calendarDate.month, window.selections])).toEqual([24, 10, 1])
  await expect(page.getByRole('gridcell', { name: '24/10/2026', exact: true })).toHaveAttribute('aria-selected', 'true')
  await page.getByRole('gridcell', { name: '25/10/2026', exact: true }).click()
  expect(await page.evaluate(() => window.selections)).toBe(2)
})

test('opening from an input tolerates disposal inside show', async ({ page }) => {
  await setup(page, 'TimePicker')
  await page.evaluate(() => {
    window.picker._element.addEventListener('show.tick-tock.time-picker', () => window.picker.dispose())
  })
  await page.locator('#picker input').click()
  expect(await page.evaluate(() => window.picker._element)).toBeNull()
})

test('clear and reset remove stale hover previews from the visible date fields', async ({ page }) => {
  await setup(page, 'DatePicker', { date: '2026-10-23', footer: true, previewDateOnHover: true })
  await page.evaluate(() => window.picker.show())
  await page.getByRole('gridcell', { name: '24/10/2026', exact: true }).hover()
  await expect(page.locator('#picker .tick-tock-date-picker-input-preview')).toBeVisible()
  expect(await page.evaluate(() => {
    window.picker.clear()
    return window.picker._startPreviewInput.style.display
  })).toBe('none')
  await expect(dateInput(page)).toHaveValue('')
  await page.getByRole('gridcell', { name: '25/10/2026', exact: true }).hover()
  await expect(page.locator('#picker .tick-tock-date-picker-input-preview')).toBeVisible()
  expect(await page.evaluate(() => {
    window.picker.reset()
    return window.picker._startPreviewInput.style.display
  })).toBe('none')
  // A new cell under the stationary pointer may legitimately start a new preview.
  await page.mouse.move(1200, 850)
  await expect(page.locator('#picker .tick-tock-date-picker-input-preview')).toBeHidden()
  await expect(dateInput(page)).toHaveValue('23/10/2026')
})
