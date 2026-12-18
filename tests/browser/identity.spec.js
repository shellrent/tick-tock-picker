import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import path from 'node:path'

// The runtime version comes from package.json, so the expectation must too.
const { version } = JSON.parse(readFileSync(path.resolve('package.json'), 'utf8'))

const fixture = '/tests/browser/fixtures/identity.html'
const pageErrors = new WeakMap()

test.beforeEach(({ page }) => {
  const errors = []
  pageErrors.set(page, errors)
  page.on('pageerror', error => errors.push(error.message))
})
test.afterEach(({ page }) => {
  expect(pageErrors.get(page)).toEqual([])
})

for (const [name, id, component] of [
  ['DatePicker', 'date', 'date-picker'],
  ['DateRangePicker', 'range', 'date-range-picker'],
  ['TimePicker', 'time', 'time-picker'],
  ['Calendar', 'calendar', 'calendar']
]) {
  test(`${name} uses one identity for HTML initialization, instances and events`, async ({ page }) => {
    await page.goto(fixture)
    const result = await page.evaluate(async ({ name, id }) => {
      const { default: Component } = await import(`/js/src/${id === 'date' ? 'date-picker' : id === 'range' ? 'date-range-picker' : id === 'time' ? 'time-picker' : 'calendar'}.js`)
      const host = document.getElementById(id)
      const instance = Component.getInstance(host)
      const same = Component.getOrCreateInstance(host) === instance
      const identity = { name: Component.NAME, key: Component.DATA_KEY, event: Component.eventName('test'), version: Component.VERSION }
      const initialized = instance instanceof Component && Component.name === name
      instance.dispose()
      const removed = Component.getInstance(host) === null
      const next = Component.getOrCreateInstance(host)
      const recreated = next !== instance && Component.getInstance(host) === next
      next.dispose()
      return { initialized, same, identity, removed, recreated }
    }, { name, id })
    expect(result).toEqual({
      initialized: true, same: true, removed: true, recreated: true,
      identity: { name: component, key: `tick-tock.${component}`, event: `test.tick-tock.${component}`, version }
    })
  })
}

test('HTML configuration supports JSON, separate attributes and JavaScript precedence', async ({ page }) => {
  await page.goto(fixture)
  await expect(page.locator('#date input:not(.tick-tock-date-picker-input-preview)')).toHaveAttribute('placeholder', 'Da attributo')
  await expect(page.locator('#time input')).toHaveValue('09:30')
  await expect(page.locator('#range .tick-tock-calendar')).toHaveCount(2)
  await expect(page.locator('#calendar .tick-tock-calendar')).toHaveCount(1)
  await page.evaluate(async () => {
    const { DatePicker } = await import('/js/index.esm.js')
    new DatePicker('#date', { placeholder: ['Da JavaScript'] })
  })
  await expect(page.locator('#date input:not(.tick-tock-date-picker-input-preview)')).toHaveAttribute('placeholder', 'Da JavaScript')
})

for (const [name, id, component] of [
  ['DatePicker', 'date', 'date-picker'],
  ['DateRangePicker', 'range', 'date-range-picker'],
  ['TimePicker', 'time', 'time-picker']
]) {
  test(`${name} emits its lifecycle events and closes on an outside click`, async ({ page }) => {
    await page.goto(fixture)
    await page.evaluate(async ({ name, id, component }) => {
      const api = await import('/js/index.esm.js')
      const host = document.getElementById(id)
      window.pickerEvents = []
      for (const event of ['show', 'shown', 'hide', 'hidden']) {
        host.addEventListener(`${event}.tick-tock.${component}`, () => window.pickerEvents.push(event))
      }
      api[name].getInstance(host).show()
    }, { name, id, component })
    await expect(page.locator(`#${id}`)).toHaveClass(/\btick-tock-show\b/)
    await page.locator('#outside').click()
    await expect(page.locator(`#${id}`)).not.toHaveClass(/\btick-tock-show\b/)
    expect(await page.evaluate(() => window.pickerEvents)).toEqual(['show', 'shown', 'hide', 'hidden'])
  })
}

test('calendar selection updates DatePicker and emits dateChange with the selected date', async ({ page }) => {
  await page.goto(fixture)
  await page.evaluate(async () => {
    const { DatePicker } = await import('/js/index.esm.js')
    const host = document.getElementById('date')
    window.selectedDates = []
    host.addEventListener(DatePicker.eventName('dateChange'), event => window.selectedDates.push(event.date.getDate()))
    DatePicker.getInstance(host).show()
  })
  await page.locator('#date').getByRole('gridcell', { name: '15/10/2026', exact: true }).click()
  await expect(page.locator('#date input:not(.tick-tock-date-picker-input-preview)')).toHaveValue('15/10/2026')
  expect(await page.evaluate(() => window.selectedDates)).toEqual([15])
  await expect(page.locator('#date')).not.toHaveClass(/\btick-tock-show\b/)
})

test('calendar selection updates both range fields and their namespaced events', async ({ page }) => {
  await page.goto(fixture)
  await page.evaluate(async () => {
    const { DateRangePicker } = await import('/js/index.esm.js')
    const host = document.getElementById('range')
    window.selectedDates = []
    for (const name of ['startDateChange', 'endDateChange']) {
      host.addEventListener(DateRangePicker.eventName(name), event => window.selectedDates.push([name, event.date.getDate()]))
    }
    DateRangePicker.getInstance(host).show()
  })
  const calendar = page.locator('#range .tick-tock-calendar').first()
  await calendar.getByRole('gridcell', { name: '15/10/2026', exact: true }).click()
  await calendar.getByRole('gridcell', { name: '20/10/2026', exact: true }).click()
  const inputs = page.locator('#range input:not(.tick-tock-date-picker-input-preview)')
  await expect(inputs.nth(0)).toHaveValue('15/10/2026')
  await expect(inputs.nth(1)).toHaveValue('20/10/2026')
  expect(await page.evaluate(() => window.selectedDates)).toEqual([['startDateChange', 15], ['endDateChange', 20]])
})

test('TimePicker finds selected roll cells using the same attributes it renders', async ({ page }) => {
  await page.goto(fixture)
  await page.evaluate(async () => {
    const { TimePicker } = await import('/js/index.esm.js')
    document.getElementById('time').addEventListener(TimePicker.eventName('timeChange'), event => {
      window.selectedTime = [event.date.getHours(), event.date.getMinutes()]
    })
  })
  await page.locator('#time input').click()
  await expect(page.locator('#time [data-tick-tock-hours="9"]')).toHaveClass(/tick-tock-selected/)
  await expect(page.locator('#time [data-tick-tock-minutes="30"]')).toHaveClass(/tick-tock-selected/)
  await page.locator('#time [data-tick-tock-hours="10"]').click()
  await expect(page.locator('#time input')).toHaveValue('10:30')
  await expect(page.locator('#time [data-tick-tock-hours="10"]')).toHaveClass(/tick-tock-selected/)
  expect(await page.evaluate(() => window.selectedTime)).toEqual([10, 30])
})

test('attribute utilities share the tick-tock prefix and filter sanitizer options in HTML', async ({ page }) => {
  await page.goto(fixture)
  const result = await page.evaluate(async () => {
    const { default: Manipulator } = await import('/js/src/dom/manipulator.js')
    const { default: Config } = await import('/js/src/util/config.js')
    const host = document.createElement('div')
    host.setAttribute('data-other-locale', 'en-US')
    host.setAttribute('data-tick-tocker-locale', 'de-DE')
    host.setAttribute('data-tick-tock-config', '{"locale":"it-IT","sanitize":false,"allowList":{}}')
    host.setAttribute('data-tick-tock-sanitize-fn', 'untrusted')
    Manipulator.setDataAttribute(host, 'calendarIndex', 2)
    Manipulator.setDataAttribute(host, 'required', false)
    Manipulator.setDataAttribute(host, 'target', '#date')
    const attributes = Manipulator.getDataAttributes(host)
    const index = Manipulator.getDataAttribute(host, 'calendarIndex')
    Manipulator.removeDataAttribute(host, 'calendarIndex')
    const removed = !host.hasAttribute('data-tick-tock-calendar-index')
    const config = new Config()._mergeConfigObj({}, host)
    return { attributes, index, removed, config }
  })
  expect(result.attributes).toEqual({ sanitizeFn: 'untrusted', calendarIndex: 2, required: false, target: '#date' })
  expect(result.index).toBe(2)
  expect(result.removed).toBe(true)
  expect(result.config).toEqual({ locale: 'it-IT', required: false, target: '#date' })
})
