import { expect, test } from '@playwright/test'

for (const [name, path] of [
  ['JavaScript', '/vite/vanilla.html'],
  ['jQuery', '/vite/examples/jquery.html'],
  ['Vite', '/vite/examples/vite/index.html'],
  ['Alpine', '/vite/examples/alpine.html'],
  ['Next.js', '/next']
]) {
  test(`${name} production integration confirms pending text, resets, and releases the host`, async ({ page }) => {
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    await page.goto(path)
    const input = page.getByLabel('Arrivo', { exact: true })
    // The default Italian format d/m/Y is the same in every engine (#10), unlike Intl.
    const initialDate = '01/10/2026'
    await expect(input).toHaveValue(initialDate)
    // Observe ownership of this actual instance, including framework unmount cleanup.
    await page.evaluate(() => {
      const host = document.querySelector('#date')
      host.append(Object.assign(document.createElement('span'), { id: 'owned-by-app', textContent: 'App' }))
      window.detachedHost = host
      window.oldInput = host.querySelector('input')
      window.formChanges = 0
      host.closest('form').addEventListener('change', () => window.formChanges++)
      host.addEventListener('dateChange.tick-tock.date-picker', () => window.formChanges++)
    })
    await input.click()
    await input.fill('23/10/2026')
    await input.press('Enter')
    await expect(page.locator('output')).toHaveText('23/10/2026')
    expect(await page.locator('form').evaluate(form => [...new FormData(form)])).toEqual([['arrival', '23/10/2026']])
    await page.getByRole('button', { name: 'Ripristina', exact: true }).click()
    await expect(input).toHaveValue(initialDate)
    if (['Alpine', 'Next.js'].includes(name)) {
      await input.fill('24/10/2026')
      await page.getByRole('button', { name: 'Mostra/nascondi picker' }).click()
      await expect(input).toHaveCount(0)
      const previous = await page.evaluate(() => {
        window.oldInput.value = '25/10/2026'
        window.oldInput.dispatchEvent(new Event('input', { bubbles: true }))
        return { count: window.formChanges, children: window.detachedHost.children.length, app: Boolean(window.detachedHost.querySelector('#owned-by-app')), registered: window.detachedHost.hasAttribute('data-tick-tock-toggle') }
      })
      expect(previous).toMatchObject({ children: 1, app: true, registered: false })
      await page.waitForTimeout(800)
      expect(await page.evaluate(() => window.formChanges)).toBe(previous.count)
      await page.getByRole('button', { name: 'Mostra/nascondi picker' }).click()
      await expect(input).toHaveValue(initialDate)
      await expect(page.locator('#date input')).toHaveCount(1)
    }
    expect(errors).toEqual([])
  })
}
