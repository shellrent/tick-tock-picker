import { expect, test } from '@playwright/test'

const fixture = '/tests/browser/fixtures/distribution.html'
const components = [
  ['DatePicker', 'date-picker'],
  ['DateRangePicker', 'date-range-picker'],
  ['TimePicker', 'time-picker'],
  ['Calendar', 'calendar']
]

const pageErrors = new WeakMap()
test.beforeEach(async ({ page }) => {
  const errors = []
  pageErrors.set(page, errors)
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(fixture)
})
test.afterEach(async ({ page }) => {
  expect(pageErrors.get(page)).toEqual([])
})

for (const [name, component] of components) {
  test(`${name} validates the final configuration after JavaScript overrides HTML`, async ({ page }) => {
    const result = await page.evaluate(async ({ component }) => {
      const { default: Component } = await import(`/js/src/${component}.js`)
      const host = document.createElement('div')
      host.setAttribute('data-tick-tock-config', '{"locale":false}')
      host.setAttribute('data-tick-tock-locale', '123')
      document.getElementById('app').append(host)
      const instance = new Component(host, { locale: 'it-IT', required: false })
      const locale = instance._config.locale
      const markup = host.innerHTML
      let rejected = false
      try {
        new Component(host, { locale: false })
      } catch {
        rejected = true
      }
      const preserved = Component.getInstance(host) === instance && host.innerHTML === markup
      instance.dispose()
      return { locale, rejected, preserved }
    }, { component })
    expect(result).toEqual({ locale: 'it-IT', rejected: true, preserved: true })
  })
}

for (const [name, component] of components.slice(0, 3)) {
  for (const original of [null, '', 'application-owned']) {
    test(`${name} restores the original toggle value ${JSON.stringify(original)}`, async ({ page }) => {
      const result = await page.evaluate(async ({ component, original }) => {
        const { default: Component } = await import(`/js/src/${component}.js`)
        const host = document.createElement('div')
        document.getElementById('app').append(host)
        if (original !== null) {
          host.setAttribute('data-tick-tock-toggle', original)
        }
        const instance = new Component(host, { locale: 'it-IT', required: false })
        const activeToggle = host.getAttribute('data-tick-tock-toggle')
        instance.dispose()
        return { activeToggle, restored: host.getAttribute('data-tick-tock-toggle') }
      }, { component, original })
      expect(result).toEqual({ activeToggle: component, restored: original })
    })
  }
}

for (const [name, component, range] of [
  ['DatePicker', 'date-picker', true],
  ['DateRangePicker', 'date-range-picker', false]
]) {
  test(`${name} keeps its own identity when the range option changes`, async ({ page }) => {
    const result = await page.evaluate(async ({ component, range }) => {
      const { default: Component } = await import(`/js/src/${component}.js`)
      const host = document.createElement('div')
      document.getElementById('app').append(host)
      const instance = new Component(host, { locale: 'it-IT', required: false, range })
      const toggle = host.getAttribute('data-tick-tock-toggle')
      instance.show()
      document.body.click()
      const open = host.classList.contains('tick-tock-show')
      instance.dispose()
      return { toggle, open }
    }, { component, range })
    expect(result).toEqual({ toggle: component, open: false })
  })
}

test('different component classes cannot create unregistered instances on the same host', async ({ page }) => {
  const result = await page.evaluate(async () => {
    const { DatePicker, TimePicker } = await import('/js/index.esm.js')
    const host = document.createElement('div')
    document.getElementById('app').append(host)
    const date = new DatePicker(host, { locale: 'it-IT', required: false })
    const markup = host.innerHTML
    let error = null
    try {
      new TimePicker(host, { locale: 'it-IT', required: false })
    } catch (caught) {
      error = caught.message
    }
    const result = {
      error,
      dateRegistered: DatePicker.getInstance(host) === date,
      timeRegistered: TimePicker.getInstance(host) !== null,
      markupPreserved: host.innerHTML === markup,
      toggle: host.getAttribute('data-tick-tock-toggle')
    }
    date.dispose()
    return result
  })
  expect(result).toEqual({
    error: 'Tick Tock Picker allows only one component per element. Bound instance: tick-tock.date-picker.',
    dateRegistered: true, timeRegistered: false, markupPreserved: true, toggle: 'date-picker'
  })
})

test('disposing TimePicker removes every internal host listener', async ({ page }) => {
  await page.evaluate(async () => {
    const { TimePicker } = await import('/js/index.esm.js')
    const host = document.createElement('div')
    document.getElementById('app').append(host)
    const instance = new TimePicker(host, { locale: 'it-IT', required: false, time: '09:30:00' })
    instance.dispose()
    host.dispatchEvent(new Event('onCancelClick.tick-tock.picker'))
    host.dispatchEvent(new Event(TimePicker.eventName('timeChange')))
    host.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
  })
})

for (const [selectionType, label, expected] of [
  ['month', 'nov', '2026-11-01'],
  ['quarter', 'Q2', '2026-04-01'],
  ['year', '2027', '2027-01-01']
]) {
  test(`Calendar emits the ${selectionType} selection through its renamed cell attributes`, async ({ page }) => {
    await page.evaluate(async selectionType => {
      const { default: Calendar } = await import('/js/src/calendar.js')
      const host = document.createElement('div')
      host.id = 'calendar'
      document.getElementById('app').append(host)
      new Calendar(host, { locale: 'it-IT', calendarDate: new Date(2026, 9, 1), selectionType, range: false })
      window.selections = []
      // The internal calendar emits the PlainDate of the first day of the period (#29).
      host.addEventListener(Calendar.eventName('startDateChange'), event => window.selections.push(String(event.date)))
    }, selectionType)
    await page.locator('#calendar .tick-tock-calendar-cell[data-tick-tock-date]').filter({ hasText: new RegExp(`^\\s*${label}\\s*$`) }).click()
    expect(await page.evaluate(() => window.selections)).toEqual([expected])
  })
}

test('the second calendar panel retains its index when selecting and navigating', async ({ page }) => {
  await page.evaluate(async () => {
    const { DateRangePicker } = await import('/js/index.esm.js')
    const host = document.createElement('div')
    host.id = 'range'
    document.getElementById('app').append(host)
    new DateRangePicker(host, { locale: 'it-IT', calendarDate: new Date(2026, 9, 1), required: false }).show()
  })
  const panels = page.locator('#range [data-tick-tock-calendar-index]')
  await expect(panels.nth(1)).toHaveAttribute('data-tick-tock-calendar-index', '1')
  await panels.nth(1).getByRole('gridcell', { name: '15/11/2026', exact: true }).click()
  await expect(page.locator('#range input:not(.tick-tock-date-picker-input-preview)').first()).toHaveValue('15/11/2026')
  await panels.nth(0).getByRole('button', { name: 'Mese successivo', exact: true }).click()
  await expect(panels.nth(0).locator('.tick-tock-button-month')).toHaveText('novembre')
  await expect(panels.nth(1).locator('.tick-tock-button-month')).toHaveText('dicembre')
})

for (const [name, calendars, mobile] of [
  ['DatePicker', 1, false],
  ['DateRangePicker', 1, false],
  ['DateRangePicker', 2, false],
  ['DateRangePicker', 2, true]
]) {
  test(`${name} receives embedded time events with ${calendars} calendars and mobile=${mobile}`, async ({ page }) => {
    if (mobile) {
      await page.setViewportSize({ width: 600, height: 900 })
    }
    await page.evaluate(async ({ name, calendars }) => {
      const api = await import('/js/index.esm.js')
      const host = document.createElement('div')
      host.id = 'date-time'
      document.getElementById('app').append(host)
      const picker = new api[name](host, {
        locale: 'it-IT', required: false, format: 'datetime', calendars,
        date: name === 'DatePicker' ? new Date(2026, 9, 23, 9, 30) : null,
        startDate: new Date(2026, 9, 23, 9, 30), endDate: new Date(2026, 9, 30, 14, 45)
      })
      window.timeUpdates = []
      for (const event of name === 'DatePicker' ? ['dateChange'] : ['startDateChange', 'endDateChange']) {
        host.addEventListener(api[name].eventName(event), selected => window.timeUpdates.push([event, selected.date.getHours()]))
      }
      picker.show()
    }, { name, calendars })
    const times = page.locator('#date-time [data-tick-tock-toggle="time-picker"]')
    await times.nth(0).locator('select.tick-tock-hours').selectOption('11')
    const inputs = page.locator('#date-time .tick-tock-date-picker-input:not(.tick-tock-date-picker-input-preview)')
    await expect(inputs.nth(0)).toHaveValue(/11:30/)
    if (name === 'DateRangePicker') {
      await times.nth(1).locator('select.tick-tock-hours').selectOption('15')
      await expect(inputs.nth(1)).toHaveValue(/15:45/)
    }
    expect(await page.evaluate(() => window.timeUpdates)).toEqual(name === 'DatePicker'
      ? [['dateChange', 11]] : [['startDateChange', 11], ['endDateChange', 15]])
  })
}

test('TimePicker keeps seconds and meridiem attributes connected to timeChange', async ({ page }) => {
  await page.evaluate(async () => {
    const { TimePicker } = await import('/js/index.esm.js')
    const host = document.createElement('div')
    host.id = 'time'
    document.getElementById('app').append(host)
    new TimePicker(host, { locale: 'en-US', format: 'h:i:s A', required: false, time: new Date(2026, 9, 23, 9, 30, 5) })
    host.addEventListener(TimePicker.eventName('timeChange'), event => {
      window.parts = [event.date.getHours(), event.date.getMinutes(), event.date.getSeconds()]
    })
  })
  await page.locator('#time input').click()
  await expect(page.locator('#time [data-tick-tock-meridiem="am"]')).toHaveAttribute('aria-selected', 'true')
  await expect(page.locator('#time [data-tick-tock-seconds="5"]')).toHaveAttribute('aria-selected', 'true')
  await page.locator('#time [data-tick-tock-meridiem="pm"]').click()
  await page.locator('#time [data-tick-tock-seconds="10"]').click()
  await expect(page.locator('#time [data-tick-tock-meridiem="pm"]')).toHaveAttribute('aria-selected', 'true')
  expect(await page.evaluate(() => window.parts)).toEqual([21, 30, 10])
})
