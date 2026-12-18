import { describe, expect, it } from 'vitest'
import { getLabels, label, validateLabels } from '../../js/src/util/labels.js'

describe('localized interface labels', () => {
  it('selects Italian and falls back to English for other locales', () => {
    expect(getLabels({ locale: 'it-CH' }).cancel).toBe('Annulla')
    expect(getLabels({ locale: 'fr-FR' }).cancel).toBe('Cancel')
  })
  it('keeps overrides isolated and preserves explicit legacy label options', () => {
    const input = { locale: 'it-IT', labels: { cancel: 'Torna' }, ariaNavNextMonthLabel: 'Avanti' }
    const config = validateLabels(input)
    input.labels.cancel = 'Changed'
    expect(getLabels(config).cancel).toBe('Torna')
    expect(label(config, 'nextMonth', 'ariaNavNextMonthLabel')).toBe('Avanti')
    expect(getLabels({ ...config, locale: 'en-US' }).date).toBe('Date')
  })
  it('rejects unknown, empty, and non-string translations', () => {
    for (const labels of [{ unknown: 'x' }, { cancel: '' }, { date: 42 }]) {
      expect(() => validateLabels({ labels })).toThrow(RangeError)
    }
  })
})
