import { expect, test } from '@playwright/test'
import { axeViolations } from './support/axe.js'

// TimeRangePicker (#16): "from" and "to" times in one field with two segments.
const errors = new WeakMap()
test.beforeEach(async ({ page }) => {
  const messages = []
  errors.set(page, messages)
  page.on('pageerror', error => messages.push(error.message))
  await page.goto('/tests/browser/fixtures/distribution.html')
})
test.afterEach(({ page }) => expect(errors.get(page)).toEqual([]))

const create = (page, config = {}, html = '<div id="picker"></div>') => page.evaluate(async ({ config, html }) => {
  const { TimeRangePicker } = await import('/js/index.esm.js')
  document.getElementById('app').innerHTML = `<form id="form">${html}<button type="submit" id="send">Invia</button></form>`
  document.getElementById('form').addEventListener('submit', event => event.preventDefault())
  window.events = []
  const host = document.querySelector('#form > div') ?? document.querySelector('#form input')
  for (const name of ['startTimeChange', 'endTimeChange', 'confirm', 'cancel', 'show', 'hide']) {
    host.addEventListener(`${name}.tick-tock.time-range-picker`, event => window.events.push({
      name, value: event.value, technicalValue: event.technicalValue, overnight: event.overnight,
      start: event.start?.technicalValue, end: event.end?.technicalValue, reason: event.reason
    }))
  }
  window.picker = new TimeRangePicker(document.querySelector('#form > div'), { locale: 'it-IT', required: false, inputOnChangeDelay: 30, ...config })
}, { config, html })

const fields = page => page.locator('#picker input.tick-tock-time-picker-input')
const formData = page => page.evaluate(() => [...new FormData(document.getElementById('form'))])
const state = page => page.evaluate(() => [window.picker._startTime?.toString() ?? null, window.picker._endTime?.toString() ?? null])
const column = (page, group, part, value) => page.locator('#picker .tick-tock-time-range-picker-group').nth(group).locator(`[data-tick-tock-${part}="${value}"]`)

test('shows both segments, submits "from" and "to", and offers the two clocks in labelled groups', async ({ page }) => {
  await create(page, { format: 'H:i', startTime: '08:30:00', endTime: '17:45:00', startName: 'dal', endName: 'al' })
  await expect(fields(page)).toHaveCount(2)
  await expect(fields(page).nth(0)).toHaveValue('08:30')
  await expect(fields(page).nth(1)).toHaveValue('17:45')
  expect(await formData(page)).toEqual([['dal', '08:30'], ['al', '17:45']])
  await expect(page.getByRole('combobox', { name: 'Ora iniziale' })).toHaveCount(1)
  await expect(page.getByRole('combobox', { name: 'Ora finale' })).toHaveCount(1)
  await page.evaluate(() => window.picker.show())
  await expect(page.getByRole('group', { name: 'Dal', exact: true })).toBeVisible()
  await expect(page.getByRole('group', { name: 'Al', exact: true })).toBeVisible()
  await expect(column(page, 0, 'hours', 8)).toHaveAttribute('aria-selected', 'true')
  await expect(column(page, 1, 'hours', 17)).toHaveAttribute('aria-selected', 'true')
  await expect(page.locator('#picker [data-tick-tock-seconds]')).toHaveCount(0)
  await column(page, 1, 'hours', 18).click()
  await expect(fields(page).nth(1)).toHaveValue('18:45')
  await page.getByRole('button', { name: 'OK' }).click()
  expect(await page.evaluate(() => window.events.filter(event => ['endTimeChange', 'confirm'].includes(event.name)))).toEqual([
    { name: 'endTimeChange', value: '18:45', technicalValue: '18:45:00', overnight: false },
    { name: 'confirm', start: '08:30:00', end: '18:45:00', overnight: false, reason: 'confirm' }
  ])
})

test('without allowOvernight the "To" clock disables earlier times and a typed 09:00 is rejected', async ({ page }) => {
  await create(page, { format: 'H:i', startTime: '10:00:00' })
  await page.evaluate(() => window.picker.show())
  await expect(column(page, 1, 'hours', 9)).toHaveAttribute('aria-disabled', 'true')
  await expect(column(page, 1, 'hours', 10)).toHaveAttribute('aria-disabled', 'false')
  await expect(column(page, 0, 'hours', 9)).toHaveAttribute('aria-disabled', 'false')
  await fields(page).nth(1).fill('09:00')
  await expect(fields(page).nth(1)).toHaveJSProperty('validity.valid', false)
  await page.waitForTimeout(60)
  expect(await state(page)).toEqual(['10:00:00', null])
  await fields(page).nth(1).fill('10:00')
  await expect.poll(() => state(page)).toEqual(['10:00:00', '10:00:00'])
  // A new start after the end empties the end.
  await column(page, 0, 'hours', 12).click()
  expect(await state(page)).toEqual(['12:00:00', null])
})

test('with allowOvernight 22:00–02:00 is accepted as overnight and 08:00–10:00 is not', async ({ page }) => {
  await create(page, { format: 'H:i', allowOvernight: true })
  await fields(page).nth(0).fill('22:00')
  await fields(page).nth(1).fill('02:00')
  await expect.poll(() => state(page)).toEqual(['22:00:00', '02:00:00'])
  expect(await page.evaluate(() => window.events.filter(event => event.name.endsWith('TimeChange')).at(-1))).toMatchObject({ name: 'endTimeChange', overnight: true })
  await page.evaluate(() => window.picker.show())
  await expect(column(page, 1, 'hours', 1)).toHaveAttribute('aria-disabled', 'false')
  await page.evaluate(() => window.picker.confirm())
  expect(await page.evaluate(() => window.events.find(event => event.name === 'confirm'))).toMatchObject({ start: '22:00:00', end: '02:00:00', overnight: true })
  await page.evaluate(() => window.picker.update({ startTime: '08:00:00', endTime: '10:00:00' }))
  expect(await page.evaluate(() => window.events.filter(event => event.name.endsWith('TimeChange')).at(-1))).toMatchObject({ technicalValue: '10:00:00', overnight: false })
  // Equal times are a null range, not overnight.
  await page.evaluate(() => window.picker.update({ endTime: '08:00:00' }))
  expect(await page.evaluate(() => window.picker._selectionPayload().overnight)).toBe(false)
})

test('cancel from empty leaves the field empty and OK closes only a complete or empty range', async ({ page }) => {
  await create(page, { format: 'H:i' })
  await page.evaluate(() => window.picker.show())
  await column(page, 0, 'hours', 9).click()
  await expect(fields(page).nth(0)).toHaveValue('09:00')
  await page.getByRole('button', { name: 'Annulla' }).click()
  await expect(fields(page).nth(0)).toHaveValue('')
  expect(await state(page)).toEqual([null, null])

  await page.evaluate(() => window.picker.show())
  await fields(page).nth(0).fill('09:00')
  expect(await page.evaluate(() => window.picker.confirm())).toBe(false)
  await expect(fields(page).nth(1)).toHaveJSProperty('validationMessage', 'Completa entrambi gli orari dell’intervallo.')
  await fields(page).nth(1).fill('11:00')
  expect(await page.evaluate(() => window.picker.confirm())).toBe(true)
  expect(await state(page)).toEqual(['09:00:00', '11:00:00'])
  await page.evaluate(() => window.picker.show())
  await page.evaluate(() => window.picker.clear())
  expect(await page.evaluate(() => window.picker.confirm())).toBe(true)
  // Escape cancels the session, a prevented show does not open.
  await page.evaluate(() => {
    window.picker.update({ startTime: '09:00:00', endTime: '11:00:00' })
    window.picker._element.addEventListener('show.tick-tock.time-range-picker', event => event.preventDefault(), { once: true })
  })
  expect(await page.evaluate(() => window.picker.show())).toBe(false)
  await page.evaluate(() => window.picker.show())
  await column(page, 1, 'hours', 15).click()
  await page.keyboard.press('Escape')
  expect(await state(page)).toEqual(['09:00:00', '11:00:00'])
})

test('two existing inputs are adopted, prefilled from the server, reset to it and given back', async ({ page }) => {
  const html = '<div id="picker"><label for="from">Dalle</label><input type="text" id="from" name="dalle" value="08:15"><label for="to">Alle</label><input type="text" id="to" name="alle" value="12:30"></div>'
  const initial = await page.evaluate(html => {
    const template = document.createElement('div')
    template.innerHTML = html
    return template.innerHTML
  }, html)
  await create(page, { format: 'H:i' }, html)
  expect(await state(page)).toEqual(['08:15:00', '12:30:00'])
  await expect(page.getByRole('combobox', { name: 'Dalle' })).toHaveValue('08:15')
  await fields(page).nth(1).fill('13:30')
  await expect.poll(() => state(page)).toEqual(['08:15:00', '13:30:00'])
  // Typing is accepted only in the format.
  await fields(page).nth(0).fill('08.15')
  await expect(fields(page).nth(0)).toHaveJSProperty('validity.valid', false)
  await page.evaluate(() => document.getElementById('form').reset())
  await expect.poll(() => state(page)).toEqual(['08:15:00', '12:30:00'])
  expect(await formData(page)).toEqual([['dalle', '08:15'], ['alle', '12:30']])
  const after = await page.evaluate(() => { window.picker.dispose(); return document.getElementById('picker').outerHTML })
  expect(after).toBe(`<div id="picker">${initial.slice('<div id="picker">'.length)}`)
})

for (const container of [false, true]) {
  test(`ten updates and a dispose leave no listeners, nodes or instances, container=${container}`, async ({ page }) => {
    const result = await page.evaluate(async container => {
      const { TimeRangePicker, TimePicker } = await import('/js/index.esm.js')
      // The shared document listeners are created by the first picker and stay for the page
      // (#24): a picker created before counting leaves only those of the instance under test.
      document.getElementById('app').innerHTML = '<div id="first"></div>'
      new TimePicker('#first').dispose()
      const live = new Set()
      const key = (target, type, callback, options) => [target, type, callback, Boolean(typeof options === 'object' ? options?.capture : options)]
      const find = item => [...live].find(entry => entry.every((value, index) => value === item[index]))
      const add = EventTarget.prototype.addEventListener
      const remove = EventTarget.prototype.removeEventListener
      EventTarget.prototype.addEventListener = function (type, callback, options) {
        if (!find(key(this, type, callback, options))) live.add(key(this, type, callback, options))
        return add.call(this, type, callback, options)
      }
      EventTarget.prototype.removeEventListener = function (type, callback, options) {
        const entry = find(key(this, type, callback, options))
        if (entry) live.delete(entry)
        return remove.call(this, type, callback, options)
      }
      try {
        document.getElementById('app').innerHTML = '<form><div id="picker"><span id="application">App</span></div></form>'
        const host = document.getElementById('picker')
        const picker = new TimeRangePicker(host, { locale: 'it-IT', container, format: 'H:i' })
        const children = picker._ownTimePickers.map(child => child._element)
        picker.show()
        for (let index = 0; index < 10; index++) {
          picker.update({ startTime: `0${index}:00:00`, endTime: '18:00:00' })
        }
        picker.dispose()
        return {
          listeners: live.size,
          nodes: host.innerHTML,
          menus: document.querySelectorAll('.tick-tock-time-picker-dropdown').length,
          instances: [TimeRangePicker.getInstance(host), ...children.map(child => TimePicker.getInstance(child))]
        }
      } finally {
        EventTarget.prototype.addEventListener = add
        EventTarget.prototype.removeEventListener = remove
      }
    }, container)
    expect(result).toEqual({ listeners: 0, nodes: '<span id="application">App</span>', menus: 0, instances: [null, null, null] })
  })

  test(`the popup has no axe violations, container=${container}`, async ({ page }) => {
    await create(page, { format: 'H:i', startTime: '08:30:00', endTime: '17:45:00', container })
    await page.evaluate(() => window.picker.show())
    await expect(page.getByRole('dialog')).toBeVisible()
    // The host and its popup: the page's own submit button is not part of the picker.
    expect(await axeViolations(page, '#picker', '[role="dialog"]')).toEqual([])
  })
}

test('works through the jQuery plugin as without jQuery', async ({ page }) => {
  await page.addScriptTag({ url: '/node_modules/jquery/dist/jquery.js' })
  const result = await page.evaluate(async () => {
    const $ = window.jQuery.noConflict(true)
    const { registerJQueryPlugins } = await import('/dist/js/tick-tock-picker.jquery.esm.mjs')
    registerJQueryPlugins($)
    document.getElementById('app').innerHTML = '<div id="range"></div>'
    const events = []
    const host = $('#range').on('endTimeChange.tick-tock.time-range-picker', event => events.push([event.technicalValue, event.overnight]))
    const chained = host.tickTockTimeRangePicker({ locale: 'it-IT', format: 'H:i', allowOvernight: true, startTime: '22:00:00' }) === host
    host.tickTockTimeRangePicker('update', { endTime: '01:00:00' })
    const constructor = $.fn.tickTockTimeRangePicker.Constructor.NAME
    host.tickTockTimeRangePicker('dispose')
    return { chained, events, constructor, empty: document.getElementById('range').innerHTML }
  })
  expect(result).toEqual({ chained: true, events: [['01:00:00', true]], constructor: 'time-range-picker', empty: '' })
})
