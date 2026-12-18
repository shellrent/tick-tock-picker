import { describe, expect, it } from 'vitest'
import { compileFormat, formatValue, getDefaultFormat, getDefaultTimeFormat, getMonthNames, getTimeLayout, getTimeFormatOfLayout, parseValue } from '../../js/src/util/format.js'
import { PlainDate, PlainDateTime, PlainTime } from '../../js/src/util/plain-date.js'

const date = text => PlainDate.from(text)

describe('format tokens', () => {
  it('formats and parses the required date formats', () => {
    const cases = [
      ['Y-m-d', 'it-IT', '2026-12-31', '2026-12-31'], ['Y-m-d', 'it-IT', '2026-12-01', '2026-12-01'],
      ['d/m/Y', 'it-IT', '2026-12-31', '31/12/2026'], ['d/m/Y', 'it-IT', '2026-12-01', '01/12/2026'],
      ['m/d/Y', 'en-US', '2026-12-31', '12/31/2026'], ['m/d/Y', 'en-US', '2026-12-01', '12/01/2026'],
      ['M d Y', 'en-US', '2026-12-31', 'Dec 31 2026'], ['d M Y', 'it-IT', '2026-12-31', '31 dic 2026']
    ]
    for (const [pattern, locale, value, text] of cases) {
      expect(formatValue(date(value), pattern, locale), pattern).toBe(text)
      expect(String(parseValue(text, pattern, locale)), pattern).toBe(value)
    }
  })

  it('formats and parses the required time formats', () => {
    for (const [pattern, text] of [['H:i:s', '08:24:59'], ['H.i.s', '08.24.59'], ['H:i', '08:24'], ['H.i', '08.24']]) {
      const expected = pattern.endsWith('s') ? '08:24:59' : '08:24:00'
      expect(formatValue(PlainTime.from('08:24:59'), pattern, 'it-IT').startsWith(text.slice(0, 5))).toBe(true)
      expect(String(parseValue(text, pattern, 'it-IT'))).toBe(expected)
    }
    expect(formatValue(PlainTime.from('20:05:00'), 'g:i A', 'en-US')).toBe('8:05 PM')
    expect(formatValue(PlainTime.from('00:05:00'), 'h:i a', 'en-US')).toBe('12:05 am')
    expect(String(parseValue('12:05 AM', 'h:i A', 'en-US'))).toBe('00:05:00')
    expect(String(parseValue('12:05 pm', 'h:i A', 'en-US'))).toBe('12:05:00')
    expect(parseValue('13:05 PM', 'h:i A', 'en-US')).toBeNull()
  })

  it('combines dates and times and keeps wall-clock values of DST days', () => {
    const value = PlainDateTime.from('2026-03-29 02:30:00')
    expect(formatValue(value, 'd/m/Y H:i', 'it-IT')).toBe('29/03/2026 02:30')
    expect(String(parseValue('29/03/2026 02:30', 'd/m/Y H:i', 'it-IT'))).toBe('2026-03-29 02:30:00')
    expect(formatValue(PlainDateTime.from('2026-12-31 20:15:30'), 'M d Y h:i:s A', 'en-US')).toBe('Dec 31 2026 08:15:30 PM')
  })

  it('round-trips every month name, short and long, in English and Italian', () => {
    for (const locale of ['en-US', 'it-IT']) {
      for (const token of ['M', 'F']) {
        for (let month = 1; month <= 12; month++) {
          const value = new PlainDate(2026, month, 9)
          const text = formatValue(value, `j ${token} Y`, locale)
          expect(text).not.toMatch(/\.\s/u)
          expect(String(parseValue(text, `j ${token} Y`, locale))).toBe(String(value))
          expect(String(parseValue(text.toUpperCase(), `j ${token} Y`, locale))).toBe(String(value))
        }
      }
    }
    expect(getMonthNames('it-IT', 'M')).toContain('dic')
    expect(getMonthNames('en-US', 'F')[11]).toBe('December')
  })

  it('accepts only the configured format when parsing', () => {
    for (const text of ['2026-12-31', '31/12/26', '31-12-2026', '31/02/2026', '31/12/2026 10:00', '1/12/2026', 'x31/12/2026']) {
      expect(parseValue(text, 'd/m/Y', 'it-IT'), text).toBeNull()
    }
    expect(String(parseValue('  31/12/2026 ', 'd/m/Y', 'it-IT'))).toBe('2026-12-31')
    expect(String(parseValue('1/12/2026', 'j/n/Y', 'it-IT'))).toBe('2026-12-01')
    expect(parseValue('08:24', 'H.i', 'it-IT')).toBeNull()
    expect(parseValue('08.24', 'H:i', 'it-IT')).toBeNull()
    expect(parseValue('24:00', 'H:i', 'it-IT')).toBeNull()
  })

  it('supports periods, the quarter extension and escaped letters', () => {
    expect(formatValue(date('2026-11-04'), 'o-\\WW', 'it-IT')).toBe('2026-W45')
    expect(String(parseValue('2026-W53', 'o-\\WW', 'it-IT'))).toBe('2026-12-28')
    expect(parseValue('2025-W53', 'o-\\WW', 'it-IT')).toBeNull()
    expect(formatValue(date('2026-11-04'), 'Y-\\Qq', 'it-IT')).toBe('2026-Q4')
    expect(String(parseValue('Q2 2026', '\\Qq Y', 'it-IT'))).toBe('2026-04-01')
    expect(formatValue(date('2026-12-31'), 'M Y', 'it-IT')).toBe('dic 2026')
    expect(String(parseValue('12/2026', 'm/Y', 'it-IT'))).toBe('2026-12-01')
    expect(String(parseValue('2026', 'Y', 'it-IT'))).toBe('2026-01-01')
    expect(compileFormat('d \\d\\e\\l m Y').kind).toBe('date')
  })

  it('rejects invalid patterns with a RangeError', () => {
    for (const pattern of ['', 'd/m/Y T', 'd/m', 'd/m/Y H:s', 'h:i', 'H:i A', 'd/d/m/Y', 'Y-m-d\\', 'i:s']) {
      expect(() => compileFormat(pattern), pattern).toThrow(RangeError)
    }
    expect(compileFormat('d/m/Y').kind).toBe('date')
    expect(compileFormat('d/m/Y H:i').kind).toBe('datetime')
    expect(compileFormat('H.i').kind).toBe('time')
  })

  it('chooses the default formats from a fixed table', () => {
    expect(getDefaultFormat('it-IT')).toBe('d/m/Y')
    expect(getDefaultFormat('it-CH')).toBe('d/m/Y')
    expect(getDefaultFormat('en-US')).toBe('m/d/Y')
    expect(getDefaultFormat('en-GB')).toBe('Y-m-d')
    expect(getDefaultFormat('de-DE')).toBe('Y-m-d')
    expect(getDefaultFormat('it-IT', { time: true })).toBe('d/m/Y H:i')
    expect(getDefaultFormat('it-CH', { time: true })).toBe('d/m/Y H:i')
    expect(getDefaultFormat('en-US', { time: true })).toBe('m/d/Y h:i A')
    expect(getDefaultFormat('de-DE', { time: true })).toBe('Y-m-d H:i:s')
    expect(getDefaultTimeFormat('it-IT')).toBe('H:i')
    expect(getDefaultTimeFormat('en-US')).toBe('h:i A')
    expect(getDefaultTimeFormat('en-GB')).toBe('H:i:s')
  })

  it('formats and parses back every day of several years', () => {
    for (const pattern of ['d/m/Y', 'M d Y', 'j F Y']) {
      for (let day = PlainDate.from('2023-12-25').toDayNumber(); day <= PlainDate.from('2025-01-05').toDayNumber(); day++) {
        const value = PlainDate.fromDayNumber(day)
        expect(String(parseValue(formatValue(value, pattern, 'it-IT'), pattern, 'it-IT'))).toBe(String(value))
      }
    }
  })

  it('derives the time columns and the time format of a date picker from its format', () => {
    expect(getTimeLayout('d/m/Y g:i a')).toEqual({ hour12: true, minutes: true, seconds: false, hourToken: 'g', meridiemToken: 'a' })
    expect(getTimeLayout('H.i.s')).toMatchObject({ hour12: false, minutes: true, seconds: true, hourToken: 'H', meridiemToken: null })
    expect(getTimeFormatOfLayout(getTimeLayout('M d Y h:i:s A'))).toBe('h:i:s A')
    expect(getTimeFormatOfLayout(getTimeLayout('Y-m-d G'))).toBe('G')
  })
})
