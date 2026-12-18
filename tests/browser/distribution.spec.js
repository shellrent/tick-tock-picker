import { expect, test } from '@playwright/test'

for (const format of ['esm', 'esm.min', 'umd', 'umd.min', 'bundle', 'bundle.min']) {
  test(`the ${format} build initializes HTML with the public identity and resolves Popper`, async ({ page }) => {
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    const esm = format.startsWith('esm')
    const filename = format.startsWith('umd') ? format.replace('umd', 'tick-tock-picker') : `tick-tock-picker.${format}`
    const path = `/dist/js/${filename}.${esm ? 'mjs' : 'js'}`
    // Load the built entry point before window.load, as in a host application.
    await page.route('**/tests/browser/fixtures/distribution.html', async route => {
      const response = await route.fetch()
      const body = await response.text()
      await route.fulfill({
        response,
        body: body.replace('</body>', `
          <div id="date" data-tick-tock-toggle="date-picker" data-tick-tock-locale="it-IT" data-tick-tock-required="false" data-tick-tock-calendar-date="2026-10-01"></div>
          <div id="range" data-tick-tock-toggle="date-range-picker" data-tick-tock-locale="it-IT" data-tick-tock-required="false"></div>
          <div id="time" data-tick-tock-toggle="time-picker" data-tick-tock-locale="it-IT" data-tick-tock-time="09:30:00" data-tick-tock-required="false"></div>
          ${format.startsWith('umd') ? '<script src="/node_modules/@popperjs/core/dist/umd/popper.min.js"></script>' : ''}
          <script ${esm ? 'type="module"' : ''} src="${path}"></script>
        </body>`)
      })
    })
    await page.goto('/tests/browser/fixtures/distribution.html')
    const result = await page.evaluate(async ({ esm, path }) => {
      const api = esm ? await import(path) : window.tickTockPicker
      if (Object.keys(api).sort().join(',') !== 'Calendar,DatePicker,DateRangePicker,PlainDate,PlainDateTime,PlainTime,TimePicker,TimeRangePicker,format,init,parse' ||
          ['Calendar', 'DatePicker', 'DateRangePicker', 'TimePicker', 'TimeRangePicker', 'PlainDate', 'init'].some(name => name in window)) {
        throw new Error('Unexpected distribution globals or exports')
      }
      const values = []
      for (const [name, id] of [['DatePicker', 'date'], ['DateRangePicker', 'range'], ['TimePicker', 'time']]) {
        const host = document.getElementById(id)
        const picker = api[name].getInstance(host)
        if (!picker) {
          throw new Error(`${name} was not initialized by the HTML Data API`)
        }
        const events = []
        host.addEventListener(api[name].eventName('shown'), () => events.push('shown'))
        picker.show()
        values.push({
          name,
          key: api[name].DATA_KEY,
          inputs: host.querySelectorAll('input:not(.tick-tock-date-picker-input-preview)').length,
          open: host.classList.contains('tick-tock-show'),
          reused: api[name].getOrCreateInstance(host) === picker,
          events
        })
        picker.hide()
        picker.dispose()
        if (api[name].getInstance(host) !== null) {
          throw new Error(`${name} is still registered after dispose`)
        }
      }
      return values
    }, { esm, path })
    expect(result).toEqual([
      { name: 'DatePicker', key: 'tick-tock.date-picker', inputs: 1, open: true, reused: true, events: ['shown'] },
      { name: 'DateRangePicker', key: 'tick-tock.date-range-picker', inputs: 2, open: true, reused: true, events: ['shown'] },
      { name: 'TimePicker', key: 'tick-tock.time-picker', inputs: 1, open: true, reused: true, events: ['shown'] }
    ])
    expect(errors).toEqual([])
  })
}
