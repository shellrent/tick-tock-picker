import { expect, test } from '@playwright/test'

// Data API (#24): init(root), initialization at DOMContentLoaded, opt-out and the shared
// document listeners.
const PAGE = '/tests/browser/fixtures/data-api.html'
const MARKUP = `
  <div id="date" data-tick-tock-toggle="date-picker" data-tick-tock-locale="it-IT"></div>
  <div id="range" data-tick-tock-toggle="date-range-picker" data-tick-tock-locale="it-IT"></div>
  <div id="time" data-tick-tock-toggle="time-picker" data-tick-tock-locale="it-IT"></div>
  <div id="time-range" data-tick-tock-toggle="time-range-picker" data-tick-tock-locale="it-IT"></div>
  <div id="calendar" data-tick-tock-toggle="calendar" data-tick-tock-locale="it-IT"></div>`
const HOSTS = { date: 'DatePicker', range: 'DateRangePicker', time: 'TimePicker', 'time-range': 'TimeRangePicker', calendar: 'Calendar' }
const ESM = '<script type="module">import * as api from "/js/index.esm.js"; window.api = api</script>'

// Serves a page made of the given head and body, from the same origin as the sources.
const open = async (page, { head = '', body = '', html = '', bodyAttributes = '' } = {}, options) => {
  await page.route(`**${PAGE}`, route => route.fulfill({
    contentType: 'text/html',
    body: `<!doctype html><html lang="it" ${html}><head><meta charset="utf-8"><title>Data API</title><link rel="icon" href="data:,">
      <link rel="stylesheet" href="/dist/css/tick-tock-picker.min.css">${head}</head><body ${bodyAttributes}>${body}</body></html>`
  }))
  await page.goto(PAGE, options)
}

const initialized = (page, hosts = Object.keys(HOSTS)) => page.evaluate(({ hosts, names }) =>
  hosts.map(id => Boolean(window.api[names[id]].getInstance(document.getElementById(id)))), { hosts, names: HOSTS })

test('init(root) initializes markup added later, root included, without duplicates', async ({ page }) => {
  await open(page, { head: ESM, body: '<main id="app"></main>' })
  await page.waitForFunction(() => window.api)
  const result = await page.evaluate(markup => {
    const app = document.getElementById('app')
    app.innerHTML = `<form id="form">${markup.replace('data-tick-tock-toggle="date-range-picker"', '$& data-tick-tock-format="datetime"')}<input type="text" id="adopted" name="giorno" value="23/10/2026"
      data-tick-tock-toggle="date-picker" data-tick-tock-locale="it-IT"></form>`
    // There is no DOM observer: the content added after the load waits for init().
    const before = window.api.DatePicker.getInstance('#date')
    window.api.init(document.getElementById('form'))
    const instances = () => [
      window.api.DatePicker.getInstance('#date'), window.api.DateRangePicker.getInstance('#range'),
      window.api.TimePicker.getInstance('#time'), window.api.TimeRangePicker.getInstance('#time-range'),
      window.api.Calendar.getInstance('#calendar'), window.api.DatePicker.getInstance('#adopted')
    ]
    const first = instances()
    const html = app.innerHTML
    window.api.init(document.getElementById('form'))
    window.api.init()
    const second = instances()
    const unchanged = app.innerHTML === html
    // The root itself is initialized when it has the attribute.
    const single = document.createElement('div')
    single.setAttribute('data-tick-tock-toggle', 'time-picker')
    app.append(single)
    window.api.init(single)
    return {
      before,
      created: first.every(Boolean),
      same: first.every((instance, index) => instance === second[index]),
      unchanged,
      adopted: document.getElementById('adopted').value,
      root: Boolean(window.api.TimePicker.getInstance(single)),
      // The time pickers inside a date picker keep their own instance.
      embedded: [...document.querySelectorAll('#range [data-tick-tock-toggle="time-picker"]')].map(element => Boolean(window.api.TimePicker.getInstance(element)))
    }
  }, MARKUP)
  expect(result).toEqual({ before: null, created: true, same: true, unchanged: true, adopted: '23/10/2026', root: true, embedded: [true, true] })
  expect(await page.evaluate(() => {
    try {
      window.api.init('#form')
    } catch (error) {
      return error instanceof TypeError
    }
    return false
  })).toBe(true)
})

test('an invalid element does not stop init() from initializing the others', async ({ page }) => {
  await open(page, { head: ESM, body: '<main id="app"></main>' })
  await page.waitForFunction(() => window.api)
  expect(await page.evaluate(() => {
    const app = document.getElementById('app')
    app.innerHTML = `<div id="bad" data-tick-tock-toggle="date-picker" data-tick-tock-calendars="tre"></div>
      <div id="worse" data-tick-tock-toggle="time-picker" data-tick-tock-format="Q"></div>
      <div id="good" data-tick-tock-toggle="date-picker"></div>`
    let error = null
    try {
      window.api.init(app)
    } catch (caught) {
      error = caught
    }
    return {
      aggregate: error instanceof AggregateError && error.errors.length === 2,
      good: Boolean(window.api.DatePicker.getInstance('#good')),
      bad: window.api.DatePicker.getInstance('#bad')
    }
  })).toEqual({ aggregate: true, good: true, bad: null })
})

test('init() reports a data-tick-tock-config that is not a JSON object and initializes the others (#30)', async ({ page }) => {
  await open(page, { head: ESM, body: '<main id="app"></main>' })
  await page.waitForFunction(() => window.api)
  expect(await page.evaluate(() => {
    const app = document.getElementById('app')
    app.innerHTML = `<div id="quotes" data-tick-tock-toggle="date-picker" data-tick-tock-config="{'locale':'it-IT'}"></div>
      <div id="array" data-tick-tock-toggle="time-picker" data-tick-tock-config="[]"></div>
      <div id="good" data-tick-tock-toggle="date-picker" data-tick-tock-config='{"locale":"it-IT","format":"d/m/Y"}'></div>`
    let error = null
    try {
      window.api.init(app)
    } catch (caught) {
      error = caught
    }
    return {
      aggregate: error instanceof AggregateError,
      messages: error.errors.map(item => `${item.name}: ${item.message.replace(/:.*$/, '')}`),
      cause: error.errors[0].cause instanceof SyntaxError,
      good: window.api.DatePicker.getInstance('#good')?._config.format,
      quotes: window.api.DatePicker.getInstance('#quotes'),
      array: window.api.TimePicker.getInstance('#array')
    }
  })).toEqual({
    aggregate: true,
    messages: [
      'TypeError: The data-tick-tock-config attribute does not contain valid JSON',
      'TypeError: The data-tick-tock-config attribute must contain a JSON object.'
    ],
    cause: true,
    good: 'd/m/Y',
    quotes: null,
    array: null
  })
})

test('an empty data-tick-tock-* attribute turns a boolean option on (#30)', async ({ page }) => {
  await open(page, { head: ESM, body: `<form id="form">
    <div id="date" data-tick-tock-toggle="date-picker" data-tick-tock-name="giorno" data-tick-tock-required data-tick-tock-footer></div></form>` })
  await page.waitForFunction(() => window.api)
  expect(await page.evaluate(() => {
    window.api.init()
    const picker = window.api.DatePicker.getInstance('#date')
    return { required: picker._config.required, footer: picker._config.footer, input: document.querySelector('#date input').required }
  })).toEqual({ required: true, footer: true, input: true })
})

for (const build of ['esm', 'umd']) {
  test(`the ${build} build initializes the markup at DOMContentLoaded, before a slow image`, async ({ page }) => {
    let release
    const image = new Promise(resolve => {
      release = resolve
    })
    await page.route('**/slow-image.png', async route => {
      await image
      await route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>' })
    })
    const script = build === 'esm' ? ESM :
      '<script src="/dist/js/tick-tock-picker.bundle.js"></script><script>window.api = window.tickTockPicker</script>'
    await open(page, {
      head: `<script>window.loaded = false; addEventListener('load', () => { window.loaded = true })</script>${build === 'umd' ? script : ''}`,
      body: `${MARKUP}<img src="/slow-image.png" alt="">${build === 'esm' ? script : ''}`
    }, { waitUntil: 'domcontentloaded' })
    await page.waitForFunction(() => window.api)
    await expect.poll(() => initialized(page)).toEqual([true, true, true, true, true])
    expect(await page.evaluate(() => window.loaded)).toBe(false)
    release()
    await page.waitForFunction(() => window.loaded)
  })
}

for (const element of ['html', 'body']) {
  test(`data-tick-tock-no-auto-init on <${element}> leaves the markup to init()`, async ({ page }) => {
    await open(page, {
      head: ESM,
      html: element === 'html' ? 'data-tick-tock-no-auto-init' : '',
      bodyAttributes: element === 'body' ? 'data-tick-tock-no-auto-init' : '',
      body: MARKUP
    })
    await page.waitForFunction(() => window.api)
    expect(await page.evaluate(selector => document.querySelector(selector).hasAttribute('data-tick-tock-no-auto-init'), element)).toBe(true)
    expect(await initialized(page)).toEqual([false, false, false, false, false])
    await page.evaluate(() => window.api.init())
    expect(await initialized(page)).toEqual([true, true, true, true, true])
  })
}

test('the document has no library click listener before the first picker and one after', async ({ page }) => {
  // Counts the listeners added to the document, before any library code runs.
  await page.addInitScript(() => {
    window.documentListeners = []
    const add = EventTarget.prototype.addEventListener
    EventTarget.prototype.addEventListener = function (type, ...rest) {
      if (this === document) window.documentListeners.push(type)
      return add.call(this, type, ...rest)
    }
  })
  await open(page, { head: ESM, body: '<main id="app"><div id="date"></div><div id="time"></div><div id="range"></div><div id="time-range"></div><div id="calendar"></div><p id="outside">Fuori</p></main>' })
  await page.waitForFunction(() => window.api)
  const count = () => page.evaluate(() => ({
    click: window.documentListeners.filter(type => type === 'click').length,
    keyup: window.documentListeners.filter(type => type === 'keyup').length
  }))
  expect(await count()).toEqual({ click: 0, keyup: 0 })
  await page.evaluate(() => new window.api.Calendar('#calendar'))
  expect(await count()).toEqual({ click: 0, keyup: 0 })
  await page.evaluate(() => { window.date = new window.api.DatePicker('#date', { locale: 'it-IT' }) })
  expect(await count()).toEqual({ click: 1, keyup: 1 })
  await page.evaluate(() => {
    window.time = new window.api.TimePicker('#time', { locale: 'it-IT' })
    new window.api.DateRangePicker('#range', { locale: 'it-IT' })
    new window.api.TimeRangePicker('#time-range', { locale: 'it-IT' })
    window.date.dispose()
    window.date = new window.api.DatePicker('#date', { locale: 'it-IT' })
  })
  expect(await count()).toEqual({ click: 1, keyup: 1 })
  // The shared listener closes the popups of every class.
  for (const name of ['date', 'time']) {
    await page.evaluate(name => window[name].show(), name)
    await expect(page.locator(`#${name}`)).toHaveClass(/tick-tock-show/)
    await page.locator('#outside').click()
    await expect(page.locator(`#${name}`)).not.toHaveClass(/tick-tock-show/)
  }
})
