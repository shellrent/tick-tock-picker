import { execFileSync } from 'node:child_process'
import { describe, expect, it } from 'vitest'
import { parsePeriodValue } from '../../js/src/util/calendar.js'
import { parseValue } from '../../js/src/util/format.js'

// Runs a module snippet in a Node process with another TZ: the values must not depend on it.
const inTimeZone = (timezone, source) => JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', source], {
  env: { ...process.env, NODE_NO_WARNINGS: '1', TZ: timezone }, encoding: 'utf8'
}))
const moduleUrl = path => JSON.stringify(new URL(`../../js/src/${path}`, import.meta.url).href)

describe('strict calendar values', () => {
  it.each(['31/02/2026', '29/02/2025', '31/04/2026', '00/10/2026', '23/13/2026', '23/10', '23/10/2026 trailing'])('rejects invalid or incomplete typed dates: %s', value => {
    expect(parseValue(value, 'd/m/Y', 'it-IT')).toBeNull()
  })

  it('accepts a leap day without normalizing it into another month', () => {
    expect(String(parseValue('29/02/2024', 'd/m/Y', 'it-IT'))).toBe('2024-02-29')
  })

  it.each([
    ['day', '2026-02-31'], ['day', '2026-10-23T10:00'], ['week', '2026-W00'], ['week', '2026-W54'], ['week', '2025-W53'], ['week', '2026W45'],
    ['month', '2026-00'], ['month', '2026-13'], ['quarter', '2026-Q0'], ['quarter', '2026-Q5'], ['quarter', '2026Q4'], ['year', '26']
  ])('rejects invalid technical %s values: %s', (type, value) => {
    expect(parsePeriodValue(value, type)).toBeNull()
  })

  it('reads the technical values as the first day of their period', () => {
    expect(['2026-10-23', '2026-W53', '2026-12', '2026-Q4', '2026'].map((value, index) =>
      String(parsePeriodValue(value, ['day', 'week', 'month', 'quarter', 'year'][index])))).toEqual(['2026-10-23', '2026-12-28', '2026-12-01', '2026-10-01', '2026-01-01'])
  })
})

describe('strict clock values', () => {
  it.each([['24:00', 'H:i'], ['12:60', 'H:i'], ['12:30:60', 'H:i:s'], ['13:30 PM', 'h:i A'], ['00:30 AM', 'h:i A'], ['09:30 trailing', 'H:i'], ['2026-10-23', 'H:i']])('rejects invalid time strings: %s', (value, format) => {
    expect(parseValue(value, format, 'it-IT')).toBeNull()
  })
})

describe('values without time zone (#29)', () => {
  it.each(['UTC', 'Europe/Rome', 'America/Los_Angeles', 'Pacific/Apia', 'America/Santiago'])('keeps configured days, Date values and calendar labels on their day in %s', timezone => {
    const source = `import { normalizeCalendarConfig } from ${moduleUrl('util/value-validation.js')}
      import { formatDay } from ${moduleUrl('util/calendar.js')}
      const config = normalizeCalendarConfig({ selectionType: 'day', firstDayOfWeek: 1, locale: 'it-IT', range: true, format: null,
        startDate: '2026-10-23', endDate: new Date(2026, 9, 30, 23, 59), minDate: null, maxDate: null, disabledDates: null, ranges: {} })
      console.log(JSON.stringify([String(config.startDate), String(config.endDate), formatDay(config.startDate, 'it-IT', {}), formatDay(config.endDate, 'en-US', { weekday: 'long' })]))`
    expect(inTimeZone(timezone, source)).toEqual(['2026-10-23', '2026-10-30', '23/10/2026', 'Friday'])
  })

  it('shows a day that the browser time zone skips entirely, such as 2011-12-30 in Pacific/Apia', () => {
    const source = `import { getMonthDetails } from ${moduleUrl('util/calendar.js')}
      const days = getMonthDetails(2011, 12, 1).flatMap(week => week.days).filter(day => day.month === 'current').map(day => String(day.date))
      console.log(JSON.stringify([days.length, days.includes('2011-12-30')]))`
    expect(inTimeZone('Pacific/Apia', source)).toEqual([31, true])
  })

  it('keeps two-digit years as they are', () => {
    const source = `import { getMonthDetails, formatDay, periodValue } from ${moduleUrl('util/calendar.js')}
      import { PlainDate } from ${moduleUrl('util/plain-date.js')}
      const date = new PlainDate(26, 10, 24)
      const days = getMonthDetails(26, 10, 1).flatMap(week => week.days).filter(day => day.month === 'current')
      console.log(JSON.stringify([days.length, String(days[23].date), periodValue(date, 'year'), formatDay(date, 'it-IT', { year: 'numeric' }), date.toDate().getFullYear()]))`
    expect(inTimeZone('Europe/Rome', source)).toEqual([31, '0026-10-24', '0026', '26', 26])
  })
})

describe('Date built at the boundaries', () => {
  it.each([
    ['Europe/Rome', [2026, 3, 29, 2, 30], null],
    ['Europe/Rome', [2026, 3, 29, 3, 30], [2026, 2, 29, 3, 30]],
    ['Europe/Rome', [2026, 10, 25, 2, 30], [2026, 9, 25, 2, 30]],
    ['America/Sao_Paulo', [2018, 11, 4], [2018, 10, 4, 1, 0]],
    ['Pacific/Apia', [2011, 12, 30], null]
  ])('builds %s / %j without silent date or clock normalization', (timezone, fields, expected) => {
    const source = `import { createLocalDate } from ${moduleUrl('util/value-parser.js')}
      const date = createLocalDate(...${JSON.stringify(fields)})
      console.log(JSON.stringify(date ? [date.getFullYear(), date.getMonth(), date.getDate(), date.getHours(), date.getMinutes()] : null))`
    expect(inTimeZone(timezone, source)).toEqual(expected)
  })

  it('emits the first instant of a day whose midnight is skipped by DST', () => {
    const source = `import { PlainDate } from ${moduleUrl('util/plain-date.js')}
      const date = new PlainDate(2018, 11, 4).toDate()
      console.log(JSON.stringify([date.getDate(), date.getHours()]))`
    expect(inTimeZone('America/Sao_Paulo', source)).toEqual([4, 1])
  })
})
