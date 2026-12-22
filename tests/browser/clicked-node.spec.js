import { expect, test } from '@playwright/test'

// The clicked element stays in the document until its click has finished (GH-16). The
// clicks are real: with a synthetic one the microtasks run only after the last listener.
const errors = new WeakMap()
test.beforeEach(async ({ page }) => {
  const messages = []
  errors.set(page, messages)
  page.on('pageerror', error => messages.push(error.message))
  await page.goto('/tests/browser/fixtures/distribution.html')
})
test.afterEach(({ page }) => expect(errors.get(page)).toEqual([]))

// A menu that closes when it does not contain the target of a click on the document.
async function create(page, name, config = {}, onChange = '') {
  await page.evaluate(async ({ name, config, onChange }) => {
    const api = await import('/js/index.esm.js')
    window.api = api
    document.getElementById('app').innerHTML = '<div id="menu"><form id="form"><div id="picker"></div></form></div><div id="outside"></div>'
    const menu = document.getElementById('menu')
    const host = document.getElementById('picker')
    window.clicks = []
    window.values = []
    document.addEventListener('click', event => {
      window.clicks.push([event.target.isConnected, (window.picker._menu ?? host).contains(event.target)])
      if (!menu.contains(event.target)) menu.hidden = true
    })
    for (const type of ['dateChange', 'startDateChange', 'endDateChange', 'timeChange', 'startTimeChange', 'endTimeChange', 'confirm', 'cancel']) {
      host.addEventListener(api[name].eventName(type), event => {
        window.values.push(type)
        new Function('event', 'picker', onChange)(event, window.picker)
      })
    }
    window.picker = new api[name](host, { locale: 'en-GB', calendarDate: '2026-10-01', ...config,
      ...(config.container && { container: document.getElementById('outside') }) })
    window.picker.show?.()
  }, { name, config: name.startsWith('Time') ? { ...config, calendarDate: undefined } : config, onChange })
}

const click = async (page, selector, index = 0) => {
  await page.locator(`${selector}:visible`).nth(index).click()
  // The target was in the document and in the popup, the menu is still open and nothing is left behind.
  expect(await page.evaluate(() => window.clicks.splice(0))).toEqual([[true, true]])
  expect(await page.evaluate(() => document.getElementById('menu').hidden)).toBe(false)
  await expect(page.locator('[data-tick-tock-leaving]')).toHaveCount(0)
}
const date = text => `[data-tick-tock-date="${text}"][data-tick-tock-focusable]`
const shown = page => page.evaluate(() => window.picker._isShown())

test('browsing months and years and choosing a day keep the container open', async ({ page }) => {
  await create(page, 'DatePicker', { format: 'd/m/Y' })
  for (const name of ['prev', 'next', 'double-prev', 'double-next']) {
    await click(page, `.tick-tock-button-${name}`)
    await expect(page.locator(`.tick-tock-button-${name}`)).toBeFocused()
  }
  await click(page, '.tick-tock-button-month')
  await click(page, date('2026-11-01'))
  await click(page, '.tick-tock-button-year')
  await click(page, date('2027-01-01'))
  await click(page, date('2027-03-01'))
  await click(page, date('2027-03-10'))
  await expect(page.locator('#picker input')).toHaveValue('10/03/2027')
  expect(await shown(page)).toBe(false)
  expect(await page.evaluate(() => window.values)).toEqual(['dateChange', 'confirm'])
})

for (const [selectionType, cell] of [
  ['week', 'tr[data-tick-tock-focusable]'], ['month', date('2026-05-01')], ['quarter', date('2026-04-01')], ['year', date('2027-01-01')]
]) {
  test(`choosing a ${selectionType} keeps the container open`, async ({ page }) => {
    await create(page, 'DatePicker', { selectionType })
    await click(page, '.tick-tock-button-double-next')
    await click(page, '.tick-tock-button-double-prev')
    await click(page, cell)
    expect(await shown(page)).toBe(false)
  })
}

test('both days of a range, the navigation of the second calendar and the presets', async ({ page }) => {
  await create(page, 'DateRangePicker', { ranges: { Week: ['2026-10-05', '2026-10-11'] } })
  await click(page, '.tick-tock-button-month', 1)
  await click(page, date('2026-11-01'))
  await click(page, date('2026-11-05'))
  expect(await shown(page)).toBe(true)
  await click(page, date('2026-11-09'))
  expect(await shown(page)).toBe(false)
  expect(await page.evaluate(() => window.values)).toEqual(['startDateChange', 'endDateChange', 'confirm'])
  await page.evaluate(() => window.picker.show())
  await click(page, '.tick-tock-date-picker-ranges button')
  expect(await page.evaluate(() => String(window.picker._startDate))).toBe('2026-10-05')
})

test('footer buttons and time controls', async ({ page }) => {
  await create(page, 'DateRangePicker', { format: 'd/m/Y H:i' })
  await click(page, date('2026-10-05'))
  await click(page, date('2026-10-09'))
  for (const name of ['Today', 'Cancel']) await click(page, `.tick-tock-date-picker-footer button:text-is("${name}")`)
  expect(await shown(page)).toBe(false)
  await page.evaluate(() => window.picker.show())
  await click(page, date('2026-10-05'))
  await click(page, date('2026-10-09'))
  await click(page, '.tick-tock-date-picker-footer button:text-is("OK")')
  expect(await shown(page)).toBe(false)
})

for (const name of ['TimePicker', 'TimeRangePicker']) {
  test(`the times of a ${name}`, async ({ page }) => {
    await create(page, name, { format: 'H:i', footer: name === 'TimePicker' ? true : undefined })
    await click(page, '[data-tick-tock-hours="1"]')
    await click(page, '[data-tick-tock-minutes="2"]')
    if (name === 'TimeRangePicker') await click(page, '[data-tick-tock-hours="3"]', 1)
    await click(page, '.tick-tock-time-picker-footer button:text-is("OK")')
    expect(await shown(page)).toBe(false)
  })
}

test('an update of the application in the value event redraws the popup during the click', async ({ page }) => {
  await create(page, 'DateRangePicker', { ranges: { Week: ['2026-10-05', '2026-10-11'] }, footer: true, startName: 'from', endName: 'to' },
    'if (event.type.startsWith("startDateChange")) { picker.update({ minDate: "2026-01-01" }); window.fields = [...new FormData(document.getElementById("form"))].length }')
  await click(page, date('2026-10-20'))
  await click(page, '.tick-tock-date-picker-ranges button')
  expect(await page.evaluate(() => window.fields)).toBe(2)
  expect(await shown(page)).toBe(true)
  await expect(page.locator('.tick-tock-date-picker-dropdown')).toHaveCount(1)
})

test('an external container keeps the target inside the popup', async ({ page }) => {
  await create(page, 'DatePicker', { container: true })
  await page.locator('#outside .tick-tock-button-month').click()
  await page.locator(`#outside ${date('2026-05-01')}`).click()
  expect(await page.evaluate(() => window.clicks)).toEqual([[true, true], [true, true]])
  await expect(page.locator('[data-tick-tock-leaving]')).toHaveCount(0)
})

test('a standalone Calendar', async ({ page }) => {
  await create(page, 'Calendar')
  await click(page, '.tick-tock-button-next')
  await click(page, '.tick-tock-button-month')
  await click(page, date('2026-05-01'))
  await click(page, date('2026-05-10'))
})

test('the clear button stays in the document and still stops its click', async ({ page }) => {
  await create(page, 'DatePicker', { date: '2026-10-23' })
  await page.evaluate(() => {
    window.picker.hide()
    document.addEventListener('click', event => { window.captured = event.target }, true)
  })
  await page.locator('#picker input').hover()
  await page.locator('.tick-tock-date-picker-cleaner').click()
  expect(await page.evaluate(() => [window.captured.isConnected, window.clicks.length, window.picker._startDate])).toEqual([true, 0, null])
})

test('dispose during the click leaves the host clean, and a detached host is not moved', async ({ page }) => {
  await create(page, 'DatePicker', {}, 'if (event.type.startsWith("dateChange")) { picker.dispose(); window.html = document.getElementById("picker").outerHTML }')
  await page.locator(date('2026-10-20')).first().click()
  expect(await page.evaluate(() => window.html)).toBe('<div id="picker"></div>')
  const detached = await page.evaluate(() => {
    const root = document.createElement('section')
    const host = root.appendChild(document.createElement('div'))
    const calendar = new window.api.Calendar(host, { calendarDate: '2026-10-01' })
    host.querySelector('.tick-tock-button-next').click()
    const result = [root.parentNode, host.parentNode === root, host.querySelectorAll('[data-tick-tock-leaving]').length]
    calendar.dispose()
    return [...result, host.innerHTML]
  })
  expect(detached).toEqual([null, true, 1, ''])
})
