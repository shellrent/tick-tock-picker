import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import path from 'node:path'

// The banner carries the package name and version, so the expectation reads them too.
const metadata = JSON.parse(readFileSync(path.resolve('package.json'), 'utf8'))

const errors = new WeakMap()
test.beforeEach(async ({ page }) => {
  const messages = []
  errors.set(page, messages)
  page.on('pageerror', error => messages.push(error.message))
  await page.goto('/tests/browser/fixtures/styles.html')
})
test.afterEach(({ page }) => expect(errors.get(page)).toEqual([]))

async function createPickers(page, container = false) {
  await page.evaluate(async container => {
    const { DatePicker, DateRangePicker, TimePicker } = await import('/js/index.esm.js')
    for (const name of ['date', 'range', 'time']) {
      const host = document.createElement('div')
      host.id = name
      host.style.width = '360px'
      document.getElementById('app').append(host)
    }
    const common = { locale: 'it-IT', required: false, container, calendarDate: '2026-10-01' }
    window.pickers = {
      date: new DatePicker('#date', { ...common, date: '2026-10-23', footer: true }),
      range: new DateRangePicker('#range', { ...common, startDate: '2026-10-23 09:30:00', endDate: '2026-10-30 11:00:00', format: 'datetime' }),
      time: new TimePicker('#time', { ...common, time: '09:30:00' })
    }
  }, container)
}

for (const theme of ['', 'themes/bootstrap/']) {
  for (const rtl of [false, true]) {
    for (const minified of [false, true]) {
      const artifact = `${theme}tick-tock-picker${rtl ? '.rtl' : ''}${minified ? '.min' : ''}.css`
      test(`${artifact} styles all pickers without a framework`, async ({ page }) => {
        await page.evaluate(rtl => { document.documentElement.dir = rtl ? 'rtl' : 'ltr' }, rtl)
        await page.addStyleTag({ url: `/dist/css/${artifact}` })
        await createPickers(page)
        await page.evaluate(() => window.pickers.date.show())
        const menu = page.locator('#date .tick-tock-date-picker-dropdown')
        await expect(menu).toBeVisible()
        const selected = menu.getByRole('gridcell', { name: '23/10/2026', exact: true }).locator('.tick-tock-calendar-cell-inner')
        await expect(selected).toHaveCSS('background-color', theme ? 'rgb(13, 110, 253)' : 'rgb(88, 86, 214)')
        await expect(selected).toHaveCSS('min-height', '44px')
        await expect(menu).toHaveCSS('background-color', 'rgb(255, 255, 255)')
        await expect(page.locator('#date input').first()).toHaveCSS('box-sizing', 'border-box')
        await expect(menu.getByRole('button', { name: 'OK', exact: true })).toHaveCSS('padding-top', '4px')
        await expect(menu).toHaveCSS('direction', rtl ? 'rtl' : 'ltr')
        await menu.getByRole('gridcell', { name: '24/10/2026', exact: true }).click()
        await menu.getByRole('button', { name: 'OK', exact: true }).click()
        await expect(page.locator('#date .tick-tock-date-picker-input:not(.tick-tock-date-picker-input-preview)')).toHaveValue('24/10/2026')
        await page.evaluate(() => window.pickers.range.show())
        await expect(page.locator('#range .tick-tock-calendar')).toHaveCount(2)
        await page.locator('#range select.tick-tock-hours').first().selectOption('10')
        await expect(page.locator('#range .tick-tock-date-picker-input:not(.tick-tock-date-picker-input-preview)').first()).toHaveValue('23/10/2026 10:30')
        await page.evaluate(() => { window.pickers.range.hide(); window.pickers.time.show() })
        await page.locator('#time [data-tick-tock-hours="10"]').click()
        await expect(page.locator('#time input')).toHaveValue('10:30')
        const classes = await page.locator('#app [class]').evaluateAll(elements => elements.flatMap(element => [...element.classList]))
        expect(classes.every(name => name.startsWith('tick-tock-'))).toBe(true)
        const css = await readFile(path.resolve('dist/css', artifact), 'utf8')
        expect(css).toContain(`${metadata.name} v${metadata.version}`)
        expect(css).not.toMatch(/--bs-/)
        const map = JSON.parse(await readFile(path.resolve('dist/css', `${artifact}.map`), 'utf8'))
        expect(map.sources.length).toBeGreaterThan(0)
        expect(map.sources.every(source => !source.startsWith('file:') && !source.startsWith('/'))).toBe(true)
        expect(map.sourcesContent.every(source => typeof source === 'string')).toBe(true)
        for (const [index, source] of map.sources.entries()) {
          if (!source.endsWith('tick-tock-banner.css') && !source.endsWith('.sass.css')) {
            const sourcePath = path.resolve(path.dirname(path.resolve('dist/css', artifact)), source)
            expect(map.sourcesContent[index]).toBe(await readFile(sourcePath, 'utf8'))
          }
        }
      })
    }
  }
}

test('loading the theme leaves unrelated application elements unchanged', async ({ page }) => {
  await page.evaluate(() => {
    document.getElementById('app').innerHTML = '<h1>Application heading</h1><button class="btn">Button</button><input value="Application input"><table><tr><td>Cell</td></tr></table><div class="navbar sidebar calendar show">Application content</div>'
  })
  await page.addStyleTag({ content: 'body { margin: 19px; color: rgb(40, 50, 60); font-size: 21px; } button { padding: 17px; } .calendar { border: 3px solid orange; }' })
  const snapshot = () => page.locator('body, #app, #app *').evaluateAll(elements => elements.map(element => {
    const style = getComputedStyle(element)
    return ['display', 'boxSizing', 'fontFamily', 'fontSize', 'color', 'margin', 'padding', 'border', 'backgroundColor'].map(property => style[property])
  }))
  const before = await snapshot()
  await page.addStyleTag({ url: '/dist/css/tick-tock-picker.css' })
  expect(await snapshot()).toEqual(before)
})

test('application resets and generic framework classes do not control picker state or dimensions', async ({ page }) => {
  await page.addStyleTag({ url: '/dist/css/tick-tock-picker.min.css' })
  await page.addStyleTag({ content: '* { box-sizing: content-box; } button, input, select { font: 30px monospace; margin: 20px; } .show, .calendar, .time-picker, .btn { display: none !important; } .selected { background: red !important; }' })
  await createPickers(page)
  await page.evaluate(() => window.pickers.date.show())
  const menu = page.locator('#date .tick-tock-date-picker-dropdown')
  await expect(menu).toBeVisible()
  await expect(menu.getByRole('button', { name: 'OK', exact: true })).toHaveCSS('margin-top', '0px')
  await expect(page.locator('#date input').first()).toHaveCSS('font-size', '16px')
  await expect(page.locator('#date input').first()).toHaveCSS('box-sizing', 'border-box')
  await menu.getByRole('gridcell', { name: '24/10/2026', exact: true }).click()
  expect(await page.evaluate(() => window.pickers.date._startDate.day)).toBe(24)
})

for (const container of [false, true]) {
  test(`shared CSS tokens customize colors and dark mode with container=${container}`, async ({ page }) => {
    await page.addStyleTag({ url: '/dist/css/tick-tock-picker.css' })
    await page.addStyleTag({ content: 'body { --tick-tock-primary: #12654a; --tick-tock-body-bg: #fff4cc; } .tick-tock-calendar { --tick-tock-calendar-table-cell-size: 3rem; }' })
    await createPickers(page, container)
    await page.evaluate(() => window.pickers.date.show())
    const menu = page.locator('.tick-tock-date-picker-dropdown').first()
    await expect(menu).toBeVisible()
    await expect(menu).toHaveCSS('background-color', 'rgb(255, 244, 204)')
    const cell = menu.getByRole('gridcell', { name: '23/10/2026', exact: true }).locator('.tick-tock-calendar-cell-inner')
    await expect(cell).toHaveCSS('background-color', 'rgb(18, 101, 74)')
    await expect(cell).toHaveCSS('min-height', '48px')
    await page.evaluate(() => {
      document.body.setAttribute('data-tick-tock-theme', 'dark')
      document.body.style.setProperty('--tick-tock-body-bg', '#212631')
    })
    await expect(menu).toHaveCSS('color-scheme', 'dark')
    await expect(menu).toHaveCSS('background-color', 'rgb(33, 38, 49)')
    await page.evaluate(() => {
      document.body.style.setProperty('--tick-tock-body-bg', 'initial')
      document.body.setAttribute('data-tick-tock-theme', 'auto')
    })
    await page.emulateMedia({ colorScheme: 'dark' })
    await expect(menu).toHaveCSS('background-color', 'rgb(33, 38, 49)')
    await page.emulateMedia({ colorScheme: 'light' })
    await expect(menu).toHaveCSS('background-color', 'rgb(255, 255, 255)')
    await page.evaluate(() => { window.pickers.date.hide(); window.pickers.time.show() })
    const selectedTime = page.locator('.tick-tock-time-picker-dropdown [data-tick-tock-hours="9"]')
    await selectedTime.hover()
    const hoverColor = await page.evaluate(() => {
      const swatch = document.createElement('span')
      swatch.style.backgroundColor = 'color-mix(in srgb, #12654a 85%, #000)'
      document.body.append(swatch)
      const color = getComputedStyle(swatch).backgroundColor
      swatch.remove()
      return color
    })
    await expect(selectedTime).toHaveCSS('background-color', hoverColor)
    await page.evaluate(() => { window.pickers.date.dispose(); window.pickers.range.dispose(); window.pickers.time.dispose() })
    await expect(page.locator('.tick-tock-date-picker-dropdown, .tick-tock-time-picker-dropdown')).toHaveCount(0)
  })
}

test('direction and reduced motion are resolved inside the component', async ({ page }) => {
  await page.addStyleTag({ url: '/dist/css/tick-tock-picker.css' })
  await createPickers(page)
  await page.evaluate(() => window.pickers.date.show())
  const next = page.locator('#date .tick-tock-calendar-nav-icon-next')
  const previous = page.locator('#date .tick-tock-calendar-nav-icon-prev')
  const masks = [await next.evaluate(element => getComputedStyle(element).maskImage), await previous.evaluate(element => getComputedStyle(element).maskImage)]
  await page.evaluate(() => document.getElementById('date').setAttribute('dir', 'rtl'))
  expect(await next.evaluate(element => getComputedStyle(element).maskImage)).toBe(masks[1])
  expect(await previous.evaluate(element => getComputedStyle(element).maskImage)).toBe(masks[0])
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(page.locator('#date .tick-tock-date-picker-input-group')).toHaveCSS('transition-duration', '0s')
})

// Windows high contrast (#23): with forced colors the states must not rely on backgrounds.
for (const theme of ['', 'themes/bootstrap/']) {
  for (const rtl of [false, true]) {
    test(`forced colors keep selection, range, today, focus and icons visible, theme=${theme || 'default'}, rtl=${rtl}`, async ({ page }) => {
      await page.emulateMedia({ forcedColors: 'active' })
      test.skip(!await page.evaluate(() => matchMedia('(forced-colors: active)').matches), 'This engine does not emulate forced colors')
      await page.clock.setFixedTime(new Date(2026, 9, 21, 12))
      await page.addStyleTag({ url: `/dist/css/${theme}tick-tock-picker${rtl ? '.rtl' : ''}.css` })
      await page.evaluate(async rtl => {
        document.documentElement.dir = rtl ? 'rtl' : 'ltr'
        const { DateRangePicker, TimePicker } = await import('/js/index.esm.js')
        document.getElementById('app').innerHTML = '<div id="range"></div><div id="time"></div>'
        window.range = new DateRangePicker('#range', { locale: 'it-IT', calendars: 1, startDate: '2026-10-23', endDate: '2026-10-27', ranges: { Fissato: ['2026-10-23', '2026-10-27'] } })
        window.time = new TimePicker('#time', { locale: 'it-IT', type: 'inline', time: '09:30:00', format: 'H:i' })
      }, rtl)
      await page.locator('#range input').first().press('ArrowDown')
      await page.keyboard.press('ArrowUp')
      const styles = await page.evaluate(() => {
        const inner = date => document.querySelector(`#range [data-tick-tock-date="${date}"] .tick-tock-calendar-cell-inner`)
        const read = (element, pseudo = null) => {
          const style = getComputedStyle(element, pseudo)
          return { outline: style.outlineStyle, border: style.borderTopStyle, adjust: style.forcedColorAdjust, background: style.backgroundColor }
        }
        return {
          normal: read(inner('2026-10-14')), normalAfter: read(inner('2026-10-14'), '::after'),
          selected: read(inner('2026-10-23')), range: read(inner('2026-10-25'), '::after'), today: read(inner('2026-10-21')),
          focused: read(document.activeElement), unfocused: read(inner('2026-10-14').parentElement),
          focusedDate: document.activeElement.getAttribute('data-tick-tock-date'),
          // WebKit emulates the media query but has no forced color mode to opt out of.
          adjustable: CSS.supports('forced-color-adjust', 'none'),
          icon: read(document.querySelector('#range .tick-tock-date-picker-indicator'), '::before'),
          navIcon: read(document.querySelector('#range .tick-tock-calendar-nav-icon')),
          preset: read(document.querySelector('#range .tick-tock-date-picker-ranges .tick-tock-button')),
          roll: read(document.querySelector('#time .tick-tock-time-picker-roll-cell.tick-tock-selected')),
          rollNormal: read(document.querySelector('#time .tick-tock-time-picker-roll-cell:not(.tick-tock-selected)'))
        }
      })
      expect(styles.focusedDate).toBe('2026-10-16')
      expect([styles.normal.outline, styles.normalAfter.border]).toEqual(['none', 'none'])
      expect(styles.selected.outline).toBe('solid')
      expect(styles.range.border).toBe('solid')
      expect(styles.today.outline).toBe('dashed')
      expect([styles.focused.outline, styles.unfocused.outline]).toEqual(['solid', 'none'])
      for (const icon of [styles.icon, styles.navIcon]) {
        expect(icon.background).not.toBe('rgba(0, 0, 0, 0)')
      }
      expect(styles.preset.border).toBe('solid')
      expect([styles.roll.outline, styles.rollNormal.outline]).toEqual(['solid', 'none'])
      if (styles.adjustable) {
        expect([styles.selected, styles.icon, styles.navIcon, styles.preset, styles.roll].map(style => style.adjust)).toEqual(['none', 'none', 'none', 'none', 'none'])
      }
    })
  }
}
