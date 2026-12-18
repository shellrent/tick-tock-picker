import { readFileSync } from 'node:fs'
import path from 'node:path'
import { expect, test } from '@playwright/test'

// The code examples of the usage guide marked with <!-- smoke --> run in the browser
// (#26): an optional HTML block, inserted in the page and initialized as the Data API
// does, followed by an optional JavaScript block whose package imports point to the
// sources. Every example must run without errors and leave no markup uninitialized.
const guide = readFileSync(path.resolve('docs/usage.md'), 'utf8')
const MARKER = '<!-- smoke -->'

const examples = []
for (let position = guide.indexOf(MARKER); position !== -1; position = guide.indexOf(MARKER, position + 1)) {
  const heading = [...guide.slice(0, position).matchAll(/^#{2,3} (.+)$/gm)].at(-1)[1]
  const example = { heading, html: '', js: '' }
  const block = /^\s*```(\w+)\n([\s\S]*?)\n```/
  let rest = guide.slice(position + MARKER.length)
  for (let match = block.exec(rest); match && !example[match[1]]; match = block.exec(rest)) {
    example[match[1]] = match[2]
    rest = rest.slice(match[0].length)
  }
  expect(example.html || example.js, `empty example in "${heading}"`).toBeTruthy()
  examples.push(example)
}

const toBrowser = source => source
  .replace(/^import '@shellrent\/tick-tock-picker\/css.*'$/gm, '')
  .replace(/^import \$ from 'jquery'$/m, 'const $ = window.jQuery')
  .replaceAll("'@shellrent/tick-tock-picker/jquery'", "'/js/jquery.js'")
  .replaceAll("'@shellrent/tick-tock-picker'", "'/js/index.esm.js'")

test('the usage guide has runnable examples for every component', () => {
  for (const name of ['DatePicker', 'DateRangePicker', 'TimePicker', 'TimeRangePicker', 'Calendar']) {
    const own = examples.filter(example => example.heading === name)
    expect(own.some(example => !example.js && example.html.includes('data-tick-tock-toggle')), `${name} from markup`).toBe(true)
    expect(own.some(example => example.js.includes(`new ${name}(`) || example.js.includes(`${name}.eventName`)), `${name} from JavaScript`).toBe(true)
  }
})

for (const [index, { heading, html, js }] of examples.entries()) {
  test(`usage example ${index + 1} (${heading}) runs without errors`, async ({ page }) => {
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    page.on('console', message => message.type() === 'error' && errors.push(message.text()))
    await page.goto('/tests/browser/fixtures/distribution.html')
    if (js.includes("from 'jquery'")) {
      await page.addScriptTag({ url: '/node_modules/jquery/dist/jquery.js' })
    }
    await page.evaluate(async html => {
      const api = await import('/js/index.esm.js')
      window.api = api
      const app = document.getElementById('app')
      app.innerHTML = html
      api.init(app)
    }, html)
    if (js) {
      await page.addScriptTag({ type: 'module', content: `${toBrowser(js)}\nwindow.exampleDone = true` })
      await page.waitForFunction(() => window.exampleDone)
    }
    const uninitialized = await page.evaluate(() => {
      const names = { 'date-picker': 'DatePicker', 'date-range-picker': 'DateRangePicker', 'time-picker': 'TimePicker', 'time-range-picker': 'TimeRangePicker', calendar: 'Calendar' }
      return [...document.querySelectorAll('#app [data-tick-tock-toggle]')]
        .filter(element => !window.api[names[element.dataset.tickTockToggle]].getInstance(element))
        .map(element => element.outerHTML.slice(0, 80))
    })
    expect(uninitialized).toEqual([])
    expect(errors).toEqual([])
  })
}
