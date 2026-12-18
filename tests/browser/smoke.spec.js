import { expect, test } from '@playwright/test'

// The demo (#26): one form per scenario of the requirement matrix. Submitting a form shows
// its FormData, which must be exactly the text of its fields.
const SCENARIOS = ['date-formats', 'datetime-formats', 'time-formats', 'time-ranges', 'periods', 'defaults', 'constraints', 'daylight-saving', 'prefill', 'calendar']

const open = async (page, query = '') => {
  await page.goto(`/examples/${query}`)
  await expect(page.locator('[data-scenario]')).toHaveCount(SCENARIOS.length)
}

test('the demo initializes every scenario without browser errors', async ({ page }) => {
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => message.type() === 'error' && errors.push(message.text()))
  await open(page)
  expect(await page.locator('[data-scenario]').evaluateAll(sections => sections.map(section => section.id))).toEqual(SCENARIOS)
  await expect(page.getByRole('combobox', { name: 'd/m/Y', exact: true })).toHaveValue('31/12/2026')
  await expect(page.getByRole('combobox', { name: 'M d Y', exact: true })).toHaveValue('dic 31 2026')
  await expect(page.getByRole('combobox', { name: 'Turno di notte dalle', exact: true })).toHaveValue('22:00')
  await expect(page.getByRole('combobox', { name: 'Settimana o-\\WW', exact: true })).toHaveValue('2026-W45')
  // The server prefill keeps label, name and value of the inputs (#11).
  await expect(page.getByRole('combobox', { name: 'Data e ora', exact: true })).toHaveValue('31/12/2026 08:30')
  await expect(page.locator('#prefill-from')).toHaveAttribute('name', 'dal')
  await expect(page.locator('#calendar [aria-selected="true"]')).toHaveCount(1)
  expect(errors).toEqual([])
})

for (const scenario of SCENARIOS) {
  test(`the ${scenario} form shows a FormData equal to its fields`, async ({ page }) => {
    await open(page)
    const section = page.locator(`#${scenario}`)
    await section.getByRole('button', { name: 'Invia', exact: true }).click()
    await expect(section.locator('[data-form-data] table')).toBeVisible()
    const { fields, shown } = await section.evaluate(element => ({
      fields: [...element.querySelector('form').elements]
        .filter(control => control.name && !control.disabled && control.matches('input, select'))
        .map(control => [control.name, control.value]),
      shown: [...element.querySelectorAll('[data-form-data] td')]
        .map(cell => [cell.dataset.name, cell.querySelector('em') ? '' : cell.textContent])
    }))
    expect(fields.length).toBeGreaterThan(0)
    expect(shown).toEqual(fields)
  })
}

test('typed text and the native reset reach the FormData of the prefill form', async ({ page }) => {
  await open(page)
  const section = page.locator('#prefill')
  const field = page.locator('#prefill-date')
  await field.fill('15/12/2026')
  // Submit adopts the typed text without waiting for the debounce.
  await section.getByRole('button', { name: 'Invia', exact: true }).click()
  await expect(section.locator('[data-form-data] td[data-name="data"]')).toHaveText('15/12/2026')
  await section.getByRole('button', { name: 'Reimposta', exact: true }).click()
  await expect(field).toHaveValue('31/12/2026')
  await section.getByRole('button', { name: 'Invia', exact: true }).click()
  await expect(section.locator('[data-form-data] td[data-name="data"]')).toHaveText('31/12/2026')
})

test('locale, theme and color scheme come from the settings', async ({ page }) => {
  await open(page)
  await page.getByLabel('Lingua', { exact: true }).selectOption('en-US')
  await expect(page).toHaveURL(/locale=en-US/)
  await expect(page.getByRole('combobox', { name: 'Data senza format', exact: true })).toHaveValue('12/25/2026')
  await expect(page.getByRole('combobox', { name: 'Orario senza format', exact: true })).toHaveValue('09:30 AM')
  await page.getByLabel('Tema', { exact: true }).selectOption('bootstrap-rtl')
  await expect(page).toHaveURL(/theme=bootstrap-rtl/)
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
  await expect(page.getByRole('combobox', { name: 'Data senza format', exact: true })).toHaveValue('12/25/2026')
  await page.getByLabel('Colori', { exact: true }).selectOption('dark')
  await expect(page.locator('#demo')).toHaveAttribute('data-tick-tock-theme', 'dark')
  await expect(page).toHaveURL(/scheme=dark/)
})

for (const [label, menu, panels] of [
  ['d/m/Y', '.tick-tock-date-picker-dropdown', 1],
  ['Intervallo d/m/Y dal', '.tick-tock-date-picker-dropdown', 2],
  ['H:i', '.tick-tock-time-picker-dropdown', 0]
]) {
  test(`opens and closes the "${label}" picker with its styles applied`, async ({ page }) => {
    await open(page)
    const input = page.getByRole('combobox', { name: label, exact: true })
    const host = input.locator('xpath=ancestor::div[contains(@class, "host")]')
    const dropdown = host.locator(menu)
    await expect(dropdown).toBeHidden()
    await input.press('ArrowDown')
    await expect(dropdown).toBeVisible()
    await expect(input).toHaveAttribute('aria-expanded', 'true')
    if (panels) {
      await expect(dropdown.locator('.tick-tock-calendar')).toHaveCount(panels)
    } else {
      await expect(dropdown.getByRole('listbox')).toHaveCount(2)
    }
    await expect(dropdown).toHaveCSS('position', 'absolute')
    await page.keyboard.press('Escape')
    await expect(dropdown).toBeHidden()
  })
}
