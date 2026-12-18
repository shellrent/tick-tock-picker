import { describe, expect, it } from 'vitest'
import { normalizeCalendarConfig } from '../../js/src/util/value-validation.js'

const config = overrides => ({
  selectionType: 'day', firstDayOfWeek: 1, locale: 'it-IT', format: null, range: true,
  calendarDate: null, startDate: null, endDate: null, minDate: null, maxDate: null,
  disabledDates: null, ranges: {}, hours: null, minutes: null, seconds: null, ...overrides
})

describe('configuration value invariants', () => {
  it.each([
    { startDate: '31/02/2026' },
    { minDate: '2026-10-30', maxDate: '2026-10-23' },
    { startDate: '2026-10-30', endDate: '2026-10-23' },
    { minDate: '2026-10-30', startDate: '2026-10-23' },
    { startDate: '2026-10-23', disabledDates: ['2026-10-23'] },
    { ranges: { invalid: ['2026-10-30', '2026-10-23'] } },
    { format: 'datetime', hours: [99] },
    { format: 'datetime', hours: [9], startDate: '2026-10-23T10:00' },
    { format: 'datetime', startDate: '2026-10-23' },
    { format: 'datetime', selectionType: 'month' },
    { format: 'H:i' },
    { format: 'datetime', defaultTime: '9:30' }
  ])('rejects an invalid configuration before it can become model state: %j', overrides => {
    expect(() => normalizeCalendarConfig(config(overrides))).toThrow(RangeError)
  })

  it('clones configured dates, disabled ranges and offered time arrays', () => {
    const date = new Date(2026, 9, 23, 9, 30)
    const hours = [9, 10]
    const disabled = [[new Date(2026, 9, 24), new Date(2026, 9, 25)]]
    const result = normalizeCalendarConfig(config({ format: 'datetime', startDate: date, hours, disabledDates: disabled }))
    expect(String(result.startDate)).toBe('2026-10-23 09:30:00')
    expect(result.hours).not.toBe(hours)
    expect(result.disabledDates[0][0]).not.toBe(disabled[0][0])
  })

  it('rejects ranges spanning an unavailable period but permits partially available periods', () => {
    const values = { selectionType: 'month', startDate: '2026-01', endDate: '2026-03' }
    expect(() => normalizeCalendarConfig(config({ ...values, disabledDates: [['2026-02-01', '2026-02-28']] }))).toThrow(RangeError)
    expect(() => normalizeCalendarConfig(config({ ...values, disabledDates: ['2026-02-01'] }))).not.toThrow()
  })
})

it('evaluates disabled date predicates on PlainDate days, also with the time (#12)', () => {
  const original = new Date(2026, 9, 23, 14, 30)
  const observed = []
  const result = normalizeCalendarConfig(config({
    format: 'datetime', startDate: original,
    disabledDates: date => {
      observed.push(String(date))
      return date.dayOfWeek === 7
    }
  }))
  expect(observed).toEqual(['2026-10-23'])
  expect(result.startDate.year).toBe(2026)
  expect(original.getFullYear()).toBe(2026)
  expect(() => normalizeCalendarConfig(config({ format: 'datetime', startDate: '2026-10-25 10:00:00', disabledDates: date => date.dayOfWeek === 7 }))).toThrow(RangeError)
})

it('asks for the technical format of each option, with the time when the format has it (#12)', () => {
  expect(() => normalizeCalendarConfig(config({ format: 'd/m/Y H:i', maxDate: '2026-12-31' }))).toThrow('Invalid maxDate: use the technical format Y-m-d H:i:s')
  expect(() => normalizeCalendarConfig(config({ selectionType: 'week', startDate: '2026W45' }))).toThrow('o-\\WW (2026-W45)')
  expect(() => normalizeCalendarConfig(config({ disabledDates: ['24/12/2026'] }))).toThrow('Invalid disabledDates: use the technical format Y-m-d')
  const result = normalizeCalendarConfig(config({ disabledDates: ['2026-12-25', ['2026-08-10', '2026-08-20']] }))
  expect(result.disabledDates.flat().map(String)).toEqual(['2026-12-25', '2026-08-10', '2026-08-20'])
})

it('turns the time on from the format tokens and keeps DST wall-clock values (#15)', () => {
  expect(() => normalizeCalendarConfig(config({ timepicker: true }))).toThrow(TypeError)
  const keyword = normalizeCalendarConfig(config({ format: 'datetime', defaultTime: '09:30:00' }))
  expect([keyword._format, keyword._withTime, String(keyword.defaultTime)]).toEqual(['d/m/Y H:i', true, '09:30:00'])
  expect(normalizeCalendarConfig(config({ locale: 'en-US', format: 'datetime' }))._format).toBe('m/d/Y h:i A')
  expect(normalizeCalendarConfig(config({ locale: 'de-DE', format: 'datetime' }))._format).toBe('Y-m-d H:i:s')
  const explicit = normalizeCalendarConfig(config({ format: 'Y-m-d H.i', startDate: '2026-03-29 02:30:00', endDate: '2026-10-25 02:30:00' }))
  expect([explicit._withTime, String(explicit.startDate), String(explicit.endDate)]).toEqual([true, '2026-03-29 02:30:00', '2026-10-25 02:30:00'])
  const dateOnly = normalizeCalendarConfig(config({ format: 'd/m/Y', startDate: '2026-03-29' }))
  expect([dateOnly._withTime, String(dateOnly.startDate)]).toEqual([false, '2026-03-29'])
})

it('keeps Monday rows for the ISO week selection with any firstDayOfWeek (#13)', () => {
  expect(normalizeCalendarConfig(config({ selectionType: 'week', firstDayOfWeek: 0 }))._firstDayOfWeek).toBe(1)
  expect(normalizeCalendarConfig(config({ selectionType: 'day', firstDayOfWeek: 0 }))._firstDayOfWeek).toBe(0)
  for (const firstDayOfWeek of [7, -1, 1.5]) {
    expect(() => normalizeCalendarConfig(config({ firstDayOfWeek }))).toThrow(RangeError)
  }
})

it('reads periods only in their hyphenated technical forms and checks period formats (#13)', () => {
  const week = normalizeCalendarConfig(config({ selectionType: 'week', startDate: '2026-W01', endDate: '2026-W53', range: true }))
  expect([String(week.startDate), String(week.endDate), week._format]).toEqual(['2025-12-29', '2026-12-28', 'o-\\WW'])
  expect(normalizeCalendarConfig(config({ selectionType: 'quarter', startDate: '2026-Q4' }))._format).toBe('Y-\\Qq')
  for (const [selectionType, startDate] of [['week', '2026W45'], ['week', '2025-W53'], ['quarter', '2026Q4'], ['quarter', '2026-Q0'], ['quarter', '2026-Q5'], ['week', '2026-w45']]) {
    expect(() => normalizeCalendarConfig(config({ selectionType, startDate })), startDate).toThrow(RangeError)
  }
  expect(() => normalizeCalendarConfig(config({ selectionType: 'month', format: 'd/m/Y' }))).toThrow(RangeError)
  expect(() => normalizeCalendarConfig(config({ selectionType: 'month', format: 'datetime' }))).toThrow(RangeError)
  expect(normalizeCalendarConfig(config({ selectionType: 'month', format: 'M Y' }))._format).toBe('M Y')
})
