import { expect, test } from '@playwright/test'

const errors = new WeakMap()
test.beforeEach(async ({ page }) => {
  const messages = []
  errors.set(page, messages)
  page.on('pageerror', error => messages.push(error.message))
  await page.goto('/tests/browser/fixtures/distribution.html')
})
test.afterEach(({ page }) => expect(errors.get(page)).toEqual([]))

async function create(page, name = 'DatePicker', config = {}) {
  await page.evaluate(async ({ name, config }) => {
    const api = await import('/js/index.esm.js')
    document.getElementById('app').innerHTML = '<form id="form"><button type="button" id="before">Prima</button><label for="custom-input">Prenotazione</label><div id="picker"></div><input name="note" value="Originale"><button id="send-button">Invia</button><button type="reset" id="restore-button">Ripristina</button></form>'
    document.getElementById('form').style.cssText = 'display: grid; gap: 8px'
    document.getElementById('send-button').style.marginTop = '28rem'
    window.submissions = []
    window.changes = []
    // Register the application's ordinary submit listener before the picker.
    document.getElementById('form').addEventListener('submit', event => {
      event.preventDefault()
      window.submissions.push({ values: [...new FormData(event.target)], value: window.picker._startDate?.day ?? window.picker._time?.hour ?? null })
    })
    document.getElementById('form').addEventListener('change', event => {
      if (event.target.name) window.changes.push(event.target.name)
    })
    window.picker = new api[name]('#picker', { locale: 'it-IT', inputId: 'custom-input', inputOnChangeDelay: 1000, calendarDate: '2026-10-01', ...config })
  }, { name, config })
}
const input = page => page.locator('#picker .tick-tock-date-picker-input, #picker input.tick-tock-time-picker-input').first()

for (const [name, config, text, expected, field] of [
  ['DatePicker', { date: '2026-10-23' }, '24/10/2026', 24, 'date-picker-picker'],
  ['TimePicker', { time: '09:30:00' }, '10:45', 10, 'time-picker-picker']
]) {
  test(`${name} flushes pending edits before ordinary submit listeners and keeps localized values`, async ({ page }) => {
    await create(page, name, config)
    await input(page).fill(text)
    await page.evaluate(() => document.getElementById('form').requestSubmit())
    expect(await page.evaluate(() => window.submissions)).toEqual([{ values: [[field, text], ['note', 'Originale']], value: expected }])
    expect(await page.evaluate(() => window.changes)).toEqual([field])
  })
}

test('the public inputId is associated with a native external label across updates', async ({ page }) => {
  await create(page, 'DatePicker', { date: '2026-10-23' })
  await expect(page.getByLabel('Prenotazione', { exact: true })).toHaveValue('23/10/2026')
  await page.evaluate(() => window.picker.update({ locale: 'en-US' }))
  await expect(page.getByLabel('Prenotazione', { exact: true })).toHaveValue('10/23/2026')
})

test('submit confirms an open footer instead of treating the submit button as cancellation', async ({ page }) => {
  await create(page, 'DatePicker', { date: '2026-10-23', footer: true })
  await input(page).click()
  await input(page).fill('24/10/2026')
  await page.evaluate(() => {
    window.actions = []
    for (const name of ['confirm', 'cancel']) document.getElementById('picker').addEventListener(`${name}.tick-tock.date-picker`, event => window.actions.push([name, event.reason]))
  })
  await page.getByRole('button', { name: 'Invia', exact: true }).click()
  expect(await page.evaluate(() => window.actions)).toEqual([['confirm', 'submit']])
  expect(await page.evaluate(() => window.submissions[0].value)).toBe(24)
  await expect(page.getByRole('dialog')).toBeHidden()
})

test('invalid text blocks native submit and exposes a localized accessible error', async ({ page }) => {
  await create(page, 'DatePicker', { date: '2026-10-23', footer: true })
  await input(page).click()
  await input(page).fill('31/02/2026')
  await page.getByRole('button', { name: 'Invia', exact: true }).click()
  expect(await page.evaluate(() => window.submissions)).toEqual([])
  expect(await page.evaluate(() => window.picker._startDate.day)).toBe(23)
  await expect(input(page)).toHaveAttribute('aria-invalid', 'true')
  await expect(page.getByRole('status')).toContainText('Inserisci una data valida, per esempio 23/11/2006.')
  await expect(page.getByRole('dialog')).toBeVisible()
  // The submit pointer gesture must not suppress later outside focus changes.
  await page.locator('#before').focus()
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(input(page)).toHaveValue('23/10/2026')
})

test('an optional partial range is adopted for interaction but cannot be submitted', async ({ page }) => {
  await create(page, 'DateRangePicker')
  await input(page).fill('24/10/2026')
  await page.evaluate(() => document.getElementById('form').requestSubmit())
  expect(await page.evaluate(() => window.submissions)).toEqual([])
  await expect(page.locator('#picker input').nth(1)).toHaveJSProperty('validationMessage', 'Completa entrambe le date dell’intervallo.')
})

test('FormData keeps native localized entries and adopts valid pending model values', async ({ page }) => {
  await create(page, 'DatePicker', { date: '2026-10-23' })
  await input(page).fill('24/10/2026')
  const result = await page.evaluate(() => ({ entries: [...new FormData(document.getElementById('form'))], day: window.picker._startDate.day }))
  expect(result).toEqual({ entries: [['date-picker-picker', '24/10/2026'], ['note', 'Originale']], day: 24 })
})

test('native reset restores configured values and cancels pending debounce', async ({ page }) => {
  await create(page, 'DatePicker', { date: '2026-10-23', inputOnChangeDelay: 100 })
  await input(page).fill('24/10/2026')
  await page.evaluate(() => document.getElementById('form').reset())
  await expect(input(page)).toHaveValue('23/10/2026')
  await page.waitForTimeout(150)
  expect(await page.evaluate(() => window.picker._startDate.day)).toBe(23)
})

test('a prevented native reset leaves pending text and the model alone', async ({ page }) => {
  await create(page, 'DatePicker', { date: '2026-10-23', inputOnChangeDelay: 100 })
  await input(page).fill('24/10/2026')
  await page.evaluate(() => {
    document.getElementById('form').addEventListener('reset', event => event.preventDefault())
    document.getElementById('form').reset()
  })
  await expect(input(page)).toHaveValue('24/10/2026')
  await expect.poll(() => page.evaluate(() => window.picker._startDate.day)).toBe(24)
})

test('a real reset button restores the configured baseline after an options update', async ({ page }) => {
  await create(page, 'DatePicker', { date: '2026-10-23' })
  await input(page).fill('24/10/2026')
  await page.evaluate(() => { window.picker._flushInput(false); window.picker.update({ footer: true }) })
  await page.getByRole('button', { name: 'Ripristina', exact: true }).click()
  await expect(input(page)).toHaveValue('23/10/2026')
  expect(await page.evaluate(() => window.picker._startDate.day)).toBe(23)
})

test('preventDefault on a real reset button preserves pending input and other fields', async ({ page }) => {
  await create(page, 'DatePicker', { date: '2026-10-23', inputOnChangeDelay: 5000 })
  await input(page).fill('24/10/2026')
  await page.evaluate(() => {
    document.getElementById('form').addEventListener('reset', event => event.preventDefault())
    document.querySelector('[name="note"]').value = 'Modificato'
  })
  await page.getByRole('button', { name: 'Ripristina', exact: true }).click()
  await expect(input(page)).toHaveValue('24/10/2026')
  await expect(page.locator('[name="note"]')).toHaveValue('Modificato')
  expect(await page.evaluate(() => window.picker._startDate.day)).toBe(23)
})

test('an incompatible reset baseline prevents the native reset without resetting other form fields', async ({ page }) => {
  await create(page, 'DatePicker', { date: '2026-10-23', inputOnChangeDelay: 30 })
  await input(page).fill('24/10/2026')
  await expect.poll(() => page.evaluate(() => window.picker._startDate.day)).toBe(24)
  await page.evaluate(() => {
    window.picker.update({ minDate: '2026-10-24' })
    document.querySelector('[name="note"]').value = 'Modificato'
    document.getElementById('form').reset()
  })
  await expect(input(page)).toHaveValue('24/10/2026')
  await expect(page.locator('[name="note"]')).toHaveValue('Modificato')
  expect(await page.evaluate(() => document.getElementById('form').checkValidity())).toBe(true)
})

test('novalidate preserves native submission semantics without adopting invalid input', async ({ page }) => {
  await create(page, 'DatePicker', { date: '2026-10-23' })
  await input(page).fill('Testo errato')
  await page.evaluate(() => { document.getElementById('form').noValidate = true; document.getElementById('form').requestSubmit() })
  expect(await page.evaluate(() => window.submissions[0])).toEqual({ values: [['date-picker-picker', 'Testo errato'], ['note', 'Originale']], value: 23 })
})

test('formnovalidate submits raw text and closes an invalid footer without confirming', async ({ page }) => {
  await create(page, 'DatePicker', { date: '2026-10-23', footer: true })
  await input(page).click()
  await input(page).fill('Testo errato')
  await page.evaluate(() => {
    window.confirmations = 0
    document.getElementById('picker').addEventListener('confirm.tick-tock.date-picker', () => window.confirmations++)
    document.getElementById('send-button').formNoValidate = true
  })
  await page.getByRole('button', { name: 'Invia', exact: true }).click()
  expect(await page.evaluate(() => window.submissions[0].value)).toBe(23)
  expect(await page.evaluate(() => window.confirmations)).toBe(0)
  await expect(input(page)).toHaveValue('Testo errato')
  await expect(page.getByRole('dialog')).toBeHidden()
})

test('moving the host to another connected form follows the current native association', async ({ page }) => {
  await create(page, 'TimePicker', { time: '09:30:00' })
  await input(page).fill('10:45')
  await page.evaluate(() => {
    const form = document.createElement('form')
    document.body.append(form)
    form.append(document.getElementById('picker'))
    form.addEventListener('submit', event => { event.preventDefault(); window.newFormHour = window.picker._time.hour })
    form.requestSubmit()
  })
  expect(await page.evaluate(() => window.newFormHour)).toBe(10)
})

for (const variant of ['roll', 'select']) {
  test(`a named inline ${variant} time participates in validation and localized form data`, async ({ page }) => {
    await create(page, 'TimePicker', { type: 'inline', variant, name: 'appointment-time', required: true, hours: [9, 10], minutes: [15, 30] })
    await page.evaluate(() => document.getElementById('form').requestSubmit())
    expect(await page.evaluate(() => window.submissions)).toEqual([])
    if (variant === 'roll') await page.locator('[data-tick-tock-hours="9"]').click()
    else await page.locator('select.tick-tock-hours').selectOption('9')
    await page.evaluate(() => document.getElementById('form').requestSubmit())
    expect(await page.evaluate(() => window.submissions[0])).toEqual({ values: [['appointment-time', '09:15'], ['note', 'Originale']], value: 9 })
  })
}

test('Enter submits and confirms pending edits from the focused date field', async ({ page }) => {
  await create(page, 'DatePicker', { date: '2026-10-23', footer: true })
  await input(page).click()
  await input(page).fill('24/10/2026')
  await input(page).press('Enter')
  expect(await page.evaluate(() => window.submissions[0].value)).toBe(24)
  await expect(page.getByRole('dialog')).toBeHidden()
})

test('a disabled fieldset prevents opening and omits the picker from native form data', async ({ page }) => {
  await create(page, 'DatePicker', { date: '2026-10-23' })
  await page.evaluate(() => {
    const fieldset = document.createElement('fieldset')
    document.getElementById('form').prepend(fieldset)
    fieldset.append(document.getElementById('picker'))
    fieldset.disabled = true
  })
  expect(await page.evaluate(() => window.picker.show())).toBe(false)
  expect(await page.evaluate(() => [...new FormData(document.getElementById('form'))])).toEqual([['note', 'Originale']])
})

test('a named inline roll cannot change a value inside a disabled fieldset', async ({ page }) => {
  await create(page, 'TimePicker', { type: 'inline', name: 'time', time: '09:30:00', hours: [9, 10] })
  await page.evaluate(() => {
    const fieldset = document.createElement('fieldset')
    document.getElementById('form').prepend(fieldset)
    fieldset.append(document.getElementById('picker'))
    fieldset.disabled = true
    document.querySelector('[data-tick-tock-hours="10"]').click()
  })
  expect(await page.evaluate(() => window.picker._time.hour)).toBe(9)
})

test('dispose cancels queued native reset work and removes form handlers', async ({ page }) => {
  await create(page, 'DatePicker', { date: '2026-10-23' })
  await page.evaluate(() => { document.getElementById('form').reset(); window.picker.dispose() })
  await page.evaluate(() => document.getElementById('form').requestSubmit())
  expect(await page.evaluate(() => window.picker._element)).toBeNull()
})

// Existing inputs (#11). The requirements matrix covers display, FormData, reset and dispose.
test.describe('existing inputs', () => {
  const enhance = (page, html, script) => page.evaluate(async ({ html, script }) => {
    window.api = await import('/js/index.esm.js')
    document.getElementById('app').innerHTML = `<form id="form">${html}</form>`
    window.warnings = []
    const warn = console.warn
    console.warn = (...args) => { window.warnings.push(args.join(' ')); warn(...args) }
    return new Function(script)()
  }, { html, script })

  test('an invalid server value stays in the field with an empty selection and a warning', async ({ page }) => {
    await enhance(page, '<input type="text" id="day" name="day" value="31/02/2026">',
      "window.picker = new window.api.DatePicker('#day', { locale: 'it-IT', format: 'd/m/Y' })")
    const field = page.locator('#day')
    await expect(field).toHaveValue('31/02/2026')
    await expect(field).toHaveJSProperty('validity.valid', false)
    expect(await page.evaluate(() => [window.picker._startDate, window.warnings.length])).toEqual([null, 1])
    await field.fill('01/03/2026')
    await expect.poll(() => page.evaluate(() => window.picker._startDate?.day)).toBe(1)
    // The native reset goes back to the invalid server text, still with an empty selection.
    await page.evaluate(() => document.getElementById('form').reset())
    await expect(field).toHaveValue('31/02/2026')
    await expect.poll(() => page.evaluate(() => window.picker._startDate)).toBeNull()
    await expect(field).toHaveJSProperty('validity.valid', false)
  })

  test('an input enhanced through the Data API keeps its instance, its events and its attributes', async ({ page }) => {
    await enhance(page, '<input type="text" id="time" name="time" value="08:30" data-tick-tock-toggle="time-picker" data-tick-tock-format="H:i" disabled>',
      `const input = document.getElementById('time')
      window.picker = window.api.TimePicker.getOrCreateInstance(input, { locale: 'it-IT' })
      window.events = []
      input.addEventListener('timeChange.tick-tock.time-picker', event => window.events.push(event.value))`)
    const field = page.locator('#time')
    await expect(field).toBeDisabled()
    expect(await page.evaluate(() => window.api.TimePicker.getInstance(document.getElementById('time')) === window.picker)).toBe(true)
    await page.evaluate(() => window.picker.update({ disabled: false }))
    await field.fill('09:45')
    await expect.poll(() => page.evaluate(() => window.events)).toEqual(['09:45'])
    await page.evaluate(() => window.picker.dispose())
    await expect(field).toBeDisabled()
    await expect(field).toHaveValue('09:45')
    expect(await page.evaluate(() => [window.api.TimePicker.getInstance(document.getElementById('time')), document.querySelector('#form > div')])).toEqual([null, null])
  })

  test('data-tick-tock-role chooses the endpoints and a failed update keeps the adopted inputs', async ({ page }) => {
    await enhance(page, '<div id="range"><input type="text" name="al" value="31/12/2026" data-tick-tock-role="end"><input type="text" name="dal" value="01/12/2026" data-tick-tock-role="start"></div>',
      "window.picker = new window.api.DateRangePicker('#range', { locale: 'it-IT', format: 'd/m/Y' })")
    expect(await page.evaluate(() => [String(window.picker._startDate.day), String(window.picker._endDate.day), [...new FormData(document.getElementById('form'))].map(([name]) => name)])).toEqual(['1', '31', ['dal', 'al']])
    const result = await page.evaluate(() => {
      const inputs = window.picker._inputs()
      let error = null
      try { window.picker.update({ minDate: '2027-01-01' }) } catch (caught) { error = caught.constructor.name }
      return { error, same: window.picker._inputs().every((input, index) => input === inputs[index] && input.isConnected), values: inputs.map(input => input.value) }
    })
    expect(result).toEqual({ error: 'RangeError', same: true, values: ['01/12/2026', '31/12/2026'] })
  })

  test('a container without inputs still creates its own fields', async ({ page }) => {
    await enhance(page, '<div id="picker"><span id="application-child">Testo</span></div>',
      "window.picker = new window.api.DatePicker('#picker', { locale: 'it-IT', date: '2026-12-31', name: 'day' })")
    await expect(page.locator('#picker input[name="day"]')).toHaveValue('31/12/2026')
    await expect(page.locator('#application-child')).toHaveText('Testo')
  })
})

test.describe('required and validation messages (#19)', () => {
  const build = (page, html, script) => page.evaluate(async ({ html, script }) => {
    window.api = await import('/js/index.esm.js')
    document.getElementById('app').innerHTML = `<form id="form">${html}</form>`
    window.pickers = new Function(script)()
  }, { html, script })
  const fields = page => page.locator('#form input')
  const validity = page => page.evaluate(() => ({
    form: document.getElementById('form').checkValidity(),
    fields: [...document.querySelectorAll('#form input')].map(input => [input.validity.valueMissing, input.validationMessage])
  }))

  test('pickers created from JavaScript are optional by default', async ({ page }) => {
    await build(page, '<div id="date"></div><div id="range"></div><div id="time"></div><div id="times"></div>', `
      const { DatePicker, DateRangePicker, TimePicker, TimeRangePicker } = window.api
      return [new DatePicker('#date', { locale: 'it-IT' }), new DateRangePicker('#range', { locale: 'it-IT' }),
        new TimePicker('#time', { locale: 'it-IT' }), new TimeRangePicker('#times', { locale: 'it-IT' })]`)
    await expect(fields(page)).toHaveCount(6)
    expect(await page.evaluate(() => window.pickers.map(picker => picker._config.required))).toEqual([false, false, false, false])
    expect(await validity(page)).toEqual({ form: true, fields: Array.from({ length: 6 }, () => [false, '']) })
  })

  test('existing inputs with the required attribute are invalid while empty, with valueMissing', async ({ page }) => {
    await build(page, `<input type="text" id="date" required>
      <div id="range"><input type="text" required><input type="text" required></div>
      <input type="text" id="time" required>
      <div id="times"><input type="text" required><input type="text" required></div>`, `
      const { DatePicker, DateRangePicker, TimePicker, TimeRangePicker } = window.api
      return [new DatePicker('#date', { locale: 'it-IT' }), new DateRangePicker('#range', { locale: 'it-IT' }),
        new TimePicker('#time', { locale: 'it-IT' }), new TimeRangePicker('#times', { locale: 'it-IT' })]`)
    const date = [true, 'Seleziona una data.']
    const time = [true, 'Seleziona un orario.']
    expect(await validity(page)).toEqual({ form: false, fields: [date, date, date, time, time, time] })
    await expect(page.locator('#date')).toHaveAttribute('aria-invalid', 'true')
  })

  test('a required range needs both fields', async ({ page }) => {
    await build(page, '<div id="range"></div>', `
      return [new window.api.DateRangePicker('#range', { locale: 'it-IT', required: true, inputOnChangeDelay: 30 })]`)
    await fields(page).first().fill('01/12/2026')
    await expect(fields(page).nth(1)).toHaveJSProperty('validationMessage', 'Seleziona una data.')
    expect(await validity(page)).toEqual({ form: false, fields: [[false, ''], [true, 'Seleziona una data.']] })
    await fields(page).nth(1).fill('08/12/2026')
    await expect.poll(() => validity(page)).toEqual({ form: true, fields: [[false, ''], [false, '']] })
  })

  test('an unreadable text shows an example in the format on its own field', async ({ page }) => {
    await build(page, '<div id="range"></div><div id="week"></div><div id="times"></div>', `
      const { DatePicker, DateRangePicker, TimeRangePicker } = window.api
      return [
        new DateRangePicker('#range', { locale: 'it-IT', format: 'd M Y', startDate: '2026-12-01', endDate: '2026-12-08', inputOnChangeDelay: 30 }),
        new DatePicker('#week', { locale: 'en-US', selectionType: 'week', labels: { invalidDate: 'Expected format: {format}.' } }),
        new TimeRangePicker('#times', { locale: 'it-IT', format: 'H:i', startTime: '09:00:00', endTime: '10:00:00', inputOnChangeDelay: 30 })
      ]`)
    const range = page.locator('#range input:not(.tick-tock-date-picker-input-preview)')
    await range.first().fill('01/12/2026')
    await expect(range.first()).toHaveJSProperty('validationMessage', 'Inserisci una data valida, per esempio 23 nov 2006.')
    await expect(range.nth(1)).toHaveJSProperty('validationMessage', '')
    await expect(page.locator('#range').getByRole('status')).toHaveText('Inserisci una data valida, per esempio 23 nov 2006.')
    expect(await page.evaluate(() => String(window.pickers[0]._startDate))).toBe('2026-12-01')
    // A readable value that is not accepted marks both fields with the reason (GH-14).
    await range.first().fill('09 dic 2026')
    await expect(range.nth(1)).toHaveJSProperty('validationMessage', 'La data di fine non può precedere quella di inizio.')
    await expect(range.first()).toHaveJSProperty('validationMessage', 'La data di fine non può precedere quella di inizio.')
    await page.locator('#week input').fill('2026-45')
    await expect(page.locator('#week input')).toHaveJSProperty('validationMessage', 'Expected format: 2006-W47.')
    const times = page.locator('#times input')
    await times.nth(1).fill('25:00')
    await expect(times.nth(1)).toHaveJSProperty('validationMessage', 'Inserisci un orario valido, per esempio 17:45.')
    await expect(times.first()).toHaveJSProperty('validationMessage', '')
    await times.nth(1).fill('08:00')
    await expect(times.nth(1)).toHaveJSProperty('validationMessage', 'L’orario di fine non può precedere quello di inizio.')
  })
})

test.describe('a typed range that ends before it starts (GH-14)', () => {
  const fields = page => page.locator('#picker input:not(.tick-tock-date-picker-input-preview)')
  const expectMessage = async (page, message) => {
    for (const index of [0, 1]) {
      await expect(fields(page).nth(index)).toHaveJSProperty('validationMessage', message)
    }
    await expect(page.locator('#picker').getByRole('status')).toHaveText(message)
  }
  const dates = { it: 'La data di fine non può precedere quella di inizio.', en: 'The end date must not be before the start date.' }
  const times = { it: 'L’orario di fine non può precedere quello di inizio.', en: 'The end time must not be before the start time.' }
  const unavailable = 'La data o l’intervallo non è disponibile.'

  for (const [name, config, typed, message] of [
    ['days', { format: 'd/m/Y' }, ['30/06/2026', '01/03/2026'], dates.it],
    ['days in English', { format: 'd/m/Y', locale: 'en-GB' }, ['30/06/2026', '01/03/2026'], dates.en],
    ['weeks', { selectionType: 'week' }, ['2026-W45', '2026-W44'], dates.it],
    ['months', { selectionType: 'month' }, ['2026-06', '2026-03'], dates.it],
    ['quarters', { selectionType: 'quarter' }, ['2026-Q4', '2026-Q1'], dates.it],
    ['years', { selectionType: 'year' }, ['2027', '2026'], dates.it],
    ['days with a time', { format: 'd/m/Y H:i' }, ['30/06/2026 08:00', '01/03/2026 10:00'], dates.it],
    ['times of the same day', { format: 'd/m/Y H:i' }, ['30/06/2026 10:00', '30/06/2026 09:00'], times.it],
    ['custom labels', { labels: { rangeReversed: 'Date invertite.' } }, ['30/06/2026', '01/03/2026'], 'Date invertite.']
  ]) {
    test(`the message names the order: ${name}`, async ({ page }) => {
      await create(page, 'DateRangePicker', config)
      await fields(page).nth(0).fill(typed[0])
      await fields(page).nth(1).fill(typed[1])
      await expectMessage(page, message)
    })
  }

  test('OK and submit stay blocked and the last valid range is kept', async ({ page }) => {
    await create(page, 'DateRangePicker', { startDate: '2026-10-20', endDate: '2026-10-23', footer: true, inputOnChangeDelay: 30 })
    await fields(page).nth(1).click()
    await fields(page).nth(1).fill('19/10/2026')
    await expectMessage(page, dates.it)
    const result = await page.evaluate(() => {
      const confirmed = window.picker.confirm()
      document.getElementById('form').requestSubmit()
      return { confirmed, submissions: window.submissions, range: [String(window.picker._startDate), String(window.picker._endDate)] }
    })
    expect(result).toEqual({ confirmed: false, submissions: [], range: ['2026-10-20', '2026-10-23'] })
    await fields(page).nth(1).fill('20/10/2026')
    await expect(fields(page).nth(1)).toHaveJSProperty('validationMessage', '')
  })

  test('limits and disabled dates prevail over the order', async ({ page }) => {
    await create(page, 'DateRangePicker', { minDate: '2026-10-05', disabledDates: ['2026-10-12'], startDate: '2026-10-20', endDate: '2026-10-23' })
    for (const [text, message] of [['04/10/2026', unavailable], ['12/10/2026', unavailable], ['13/10/2026', dates.it]]) {
      await fields(page).nth(1).fill(text)
      await expectMessage(page, message)
    }
  })

  test('a TimeRangePicker names the order only without allowOvernight', async ({ page }) => {
    await create(page, 'TimeRangePicker', { format: 'H:i', minutes: [0, 30], startTime: '10:00:00', endTime: '12:00:00' })
    await fields(page).nth(1).fill('09:00')
    await expectMessage(page, times.it)
    await fields(page).nth(1).fill('09:10')
    await expectMessage(page, 'L’orario o l’intervallo non è disponibile.')
    await page.evaluate(() => window.picker.update({ locale: 'en-GB' }))
    await fields(page).nth(1).fill('09:00')
    await expectMessage(page, times.en)
    await page.evaluate(() => window.picker.update({ allowOvernight: true }))
    await fields(page).nth(1).fill('09:00')
    await expect(fields(page).nth(1)).toHaveJSProperty('validationMessage', '')
  })
})
