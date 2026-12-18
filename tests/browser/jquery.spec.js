import { expect, test } from '@playwright/test'

for (const version of ['jquery', 'jquery3']) {
  test.describe(version, () => {
    test.beforeEach(async ({ page }) => {
      await page.goto('/tests/browser/fixtures/distribution.html')
      await page.addScriptTag({ url: `/node_modules/${version}/dist/jquery.js` })
      await page.evaluate(async () => {
        const $ = window.jQuery.noConflict(true)
        const api = await import('/dist/js/tick-tock-picker.esm.mjs')
        const { registerJQueryPlugins } = await import('/dist/js/tick-tock-picker.jquery.esm.mjs')
        window.integration = { $, api, registerJQueryPlugins }
      })
    })

    test('the core leaves jQuery untouched; explicit registration is idempotent, typed by Constructor and reversible', async ({ page }) => {
      expect(await page.evaluate(() => {
        const { $, api, registerJQueryPlugins } = window.integration
        const untouched = !$.fn.tickTockDatePicker && !window.jQuery
        const previous = () => 'previous'
        $.fn.tickTockDatePicker = previous
        registerJQueryPlugins($)
        const plugin = $.fn.tickTockDatePicker
        registerJQueryPlugins($)
        const stable = $.fn.tickTockDatePicker === plugin
        const constructor = plugin.Constructor === api.DatePicker
        const returned = plugin.noConflict()
        return { untouched, stable, constructor, restored: $.fn.tickTockDatePicker === previous, returned: returned === plugin, internal: 'tickTockCalendar' in $.fn }
      })).toEqual({ untouched: true, stable: true, constructor: true, restored: true, returned: true, internal: false })
    })

    test('opt-out disables registration and the event bridge', async ({ page }) => {
      expect(await page.evaluate(() => {
        const { $, api, registerJQueryPlugins } = window.integration
        document.body.setAttribute('data-tick-tock-no-jquery', '')
        registerJQueryPlugins($)
        const skipped = !$.fn.tickTockDatePicker
        document.body.removeAttribute('data-tick-tock-no-jquery')
        registerJQueryPlugins($)
        document.body.setAttribute('data-tick-tock-no-jquery', '')
        const host = document.createElement('div')
        document.body.append(host)
        let calls = 0
        $(host).on(api.DatePicker.eventName('show'), () => calls++)
        $(host).tickTockDatePicker({ required: false }).tickTockDatePicker('show')
        $(host).tickTockDatePicker('dispose')
        return { skipped, calls }
      })).toEqual({ skipped: true, calls: 0 })
    })

    for (const name of ['DatePicker', 'DateRangePicker', 'TimePicker']) {
      test(`${name} forwards update and reasons, preserves chaining, bridges values and cleans pending work`, async ({ page }) => {
        await page.evaluate(name => {
          const { $, registerJQueryPlugins } = window.integration
          registerJQueryPlugins($)
          document.querySelector('#app').innerHTML = '<form id="form"><div id="host"></div><button type="submit">Conferma</button></form>'
          const events = []
          const host = $('#host')
          const plugin = `tickTock${name}`
          const Component = window.integration.api[name]
          host.on(Component.eventName('confirm'), event => events.push({ reason: event.reason, value: name === 'TimePicker' ? event.date?.getHours() : (event.date ?? event.startDate)?.getDate() }))
          host.on(Component.eventName(name === 'TimePicker' ? 'timeChange' : name === 'DatePicker' ? 'dateChange' : 'startDateChange'), event => events.push({ changed: event.date?.getDate() ?? null }))
          const options = { locale: 'it-IT', required: false, footer: true, inputOnChangeDelay: 1000,
            ...(name === 'TimePicker' ? { time: '09:30:00' } : name === 'DatePicker' ? { date: '2026-10-01' } : { startDate: '2026-10-01', endDate: '2026-10-05' }) }
          const chained = host[plugin](options) === host
          host[plugin]('update', { labels: { confirm: 'Scegli' } })
          host[plugin]('show')
          host[plugin]('hide', 'custom-hide')
          host[plugin]('show')
          host[plugin]('confirm', 'custom-confirm')
          window.case = { name, host, plugin, events, chained }
        }, name)
        const input = page.locator('#host input').first()
        await page.evaluate(() => {
          const { host, plugin } = window.case
          host[plugin]('show')
        })
        await input.fill(name === 'TimePicker' ? '10:30' : '02/10/2026')
        await page.evaluate(() => {
          const { host, plugin } = window.case
          host[plugin]('confirm', 'pending')
          host[plugin]('show')
          host[plugin]('clear')
          host[plugin]('cancel', 'restore')
          const form = document.querySelector('#form')
          form.addEventListener('submit', event => event.preventDefault())
          host[plugin]('show')
          form.requestSubmit()
        })
        await page.evaluate(() => {
          const { host, plugin } = window.case
          host[plugin]('show')
        })
        await input.fill(name === 'TimePicker' ? '11:30' : '03/10/2026')
        await page.evaluate(() => {
          const { host, plugin, events } = window.case
          host[plugin]('dispose')
          window.case.count = events.length
        })
        await page.waitForTimeout(1100)
        const result = await page.evaluate(() => {
          const { name, host, events, chained, count } = window.case
          return { chained, pending: count === events.length, disposed: window.integration.api[name].getInstance(host[0]) === null, confirms: events.filter(event => event.reason), count: events.filter(event => 'changed' in event).length }
        })
        expect(result.chained).toBe(true)
        expect(result.pending).toBe(true)
        expect(result.disposed).toBe(true)
        expect(result.count).toBeGreaterThan(0)
        expect(result.confirms).toEqual([
          { reason: 'custom-confirm', value: name === 'TimePicker' ? 9 : 1 },
          { reason: 'pending', value: name === 'TimePicker' ? 10 : 2 },
          { reason: 'submit', value: name === 'TimePicker' ? 10 : 2 }
        ])
      })
    }

    test('jQuery and native handlers cancel lifecycle events and private methods are rejected', async ({ page }) => {
      expect(await page.evaluate(() => {
        const { $, api, registerJQueryPlugins } = window.integration
        registerJQueryPlugins($)
        const host = $('<div>').appendTo('body').tickTockDatePicker({ required: false, footer: true })
        const instance = api.DatePicker.getInstance(host[0])
        host.on(api.DatePicker.eventName('show'), event => event.preventDefault())
        const blockedShow = !instance.show()
        host.off(api.DatePicker.eventName('show'))
        instance.show()
        const listener = event => event.preventDefault()
        host[0].addEventListener(api.DatePicker.eventName('hide'), listener)
        const blockedHide = !instance.hide()
        host[0].removeEventListener(api.DatePicker.eventName('hide'), listener)
        let errors = 0
        for (const method of ['_finishSession', 'constructor', 'toString', 'missing']) {
          try { host.tickTockDatePicker(method) } catch (error) { if (error instanceof TypeError) errors++ }
        }
        host.tickTockDatePicker('dispose')
        return { blockedShow, blockedHide, errors }
      })).toEqual({ blockedShow: true, blockedHide: true, errors: 4 })
    })
  })
}

test('the standalone UMD jQuery adapter registers against its own constructors', async ({ page }) => {
  await page.goto('/tests/browser/fixtures/distribution.html')
  await page.addScriptTag({ url: '/node_modules/jquery/dist/jquery.js' })
  await page.addScriptTag({ url: '/dist/js/tick-tock-picker.jquery.bundle.min.js' })
  expect(await page.evaluate(() => {
    const api = window.tickTockPickerJQuery
    api.registerJQueryPlugins(window.jQuery)
    const host = window.jQuery('<div>').appendTo('body').tickTockTimePicker({ time: '09:30:00', required: false })
    host.tickTockTimePicker('show')
    const shown = host.hasClass('tick-tock-show')
    host.tickTockTimePicker('dispose')
    return shown && api.TimePicker.getInstance(host[0]) === null && !window.tickTockPicker
  })).toBe(true)
})

test('the core ignores jQuery even when it is in the page', async ({ page }) => {
  await page.goto('/tests/browser/fixtures/distribution.html')
  await page.addScriptTag({ url: '/node_modules/jquery/dist/jquery.js' })
  expect(await page.evaluate(async () => {
    const { DatePicker } = await import('/dist/js/tick-tock-picker.esm.mjs')
    const $ = window.jQuery
    const host = document.createElement('div')
    document.querySelector('#app').append(host)
    let jQueryCalls = 0
    let nativeCalls = 0
    $(host).on(DatePicker.eventName('show'), () => jQueryCalls++)
    host.addEventListener(DatePicker.eventName('show'), () => nativeCalls++)
    const picker = new DatePicker(host, { required: false })
    picker.show()
    picker.dispose()
    return { plugins: 'tickTockDatePicker' in $.fn, jQueryCalls, nativeCalls }
  })).toEqual({ plugins: false, jQueryCalls: 0, nativeCalls: 1 })
})

test('loading the adapter registers the plugins when jQuery is already in the page', async ({ page }) => {
  await page.goto('/tests/browser/fixtures/distribution.html')
  await page.addScriptTag({ url: '/node_modules/jquery/dist/jquery.js' })
  expect(await page.evaluate(async () => {
    await import('/dist/js/tick-tock-picker.jquery.esm.mjs')
    const $ = window.jQuery
    let calls = 0
    const host = $('<div>').appendTo('#app')
    host.on('show.tick-tock.date-picker', () => calls++)
    const shown = host.tickTockDatePicker({ required: false, container: $('#app') }).tickTockDatePicker('show').hasClass('tick-tock-show')
    host.tickTockDatePicker('dispose')
    return { shown, calls, container: $('#app')[0].querySelector('.tick-tock-date-picker-dropdown') === null }
  })).toEqual({ shown: true, calls: 1, container: true })
})

test('the adapter registers the plugins at DOMContentLoaded when jQuery is loaded after it', async ({ page }) => {
  await page.goto('/tests/browser/fixtures/jquery-late.html')
  expect(await page.evaluate(() => ({
    before: window.pluginsBeforeDOMContentLoaded,
    whenjQueryArrives: window.pluginsWhenjQueryArrives,
    afterLoad: typeof window.jQuery.fn.tickTockDatePicker
  }))).toEqual({ before: false, whenjQueryArrives: 'undefined', afterLoad: 'function' })
})

test('the opt-out attribute prevents the automatic registration', async ({ page }) => {
  await page.goto('/tests/browser/fixtures/distribution.html')
  await page.evaluate(() => document.body.setAttribute('data-tick-tock-no-jquery', ''))
  await page.addScriptTag({ url: '/node_modules/jquery/dist/jquery.js' })
  expect(await page.evaluate(async () => {
    const { DatePicker } = await import('/dist/js/tick-tock-picker.jquery.esm.mjs').then(() => import('/dist/js/tick-tock-picker.esm.mjs'))
    const host = document.createElement('div')
    document.querySelector('#app').append(host)
    const picker = new DatePicker(host, { required: false })
    picker.show()
    const shown = host.classList.contains('tick-tock-show')
    picker.dispose()
    return { plugins: 'tickTockDatePicker' in window.jQuery.fn, shown }
  })).toEqual({ plugins: false, shown: true })
})
