import { describe, expect, it } from 'vitest'
import { PlainDate, PlainDateTime, PlainTime, daysInMonth, isLeapYear } from '../../js/src/util/plain-date.js'

const DAY = 86_400_000
// UTC Date is independent of the process time zone, so it can act as an oracle for the
// civil calendar. setUTCFullYear avoids the 1900 offset for years 0–99.
const utcFields = dayNumber => {
  const date = new Date(dayNumber * DAY)
  return [date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate(), date.getUTCDay()]
}
const utcDayNumber = (year, month, day) => {
  const date = new Date(0)
  date.setUTCFullYear(year, month - 1, day)
  return Math.round(date.getTime() / DAY)
}

describe('PlainDate', () => {
  it('validates every field without normalizing', () => {
    expect(new PlainDate(2024, 2, 29).toString()).toBe('2024-02-29')
    expect(() => new PlainDate(2026, 2, 29)).toThrow(RangeError)
    expect(() => new PlainDate(2026, 2, 31)).toThrow(RangeError)
    expect(() => new PlainDate(2026, 13, 1)).toThrow(RangeError)
    expect(() => new PlainDate(2026, 0, 1)).toThrow(RangeError)
    expect(() => new PlainDate(2026, 1, 0)).toThrow(RangeError)
    expect(() => new PlainDate(2026.5, 1, 1)).toThrow(RangeError)
    expect(() => new PlainDate(0, 12, 31)).toThrow(RangeError)
    expect(() => new PlainDate(10_000, 1, 1)).toThrow(RangeError)
    expect(new PlainDate(1, 1, 1).toString()).toBe('0001-01-01')
    expect(new PlainDate(9999, 12, 31).toString()).toBe('9999-12-31')
  })

  it('knows leap years and month lengths of the Gregorian calendar', () => {
    expect([1900, 2000, 2024, 2026, 2100, 2400].map(isLeapYear)).toEqual([false, true, true, false, false, true])
    expect(daysInMonth(2024, 2)).toBe(29)
    expect(daysInMonth(2026, 2)).toBe(28)
    expect(daysInMonth(2026, 4)).toBe(30)
    expect(daysInMonth(2026, 12)).toBe(31)
  })

  it('parses only the technical format Y-m-d among strings', () => {
    expect(PlainDate.from('2026-12-31').toString()).toBe('2026-12-31')
    for (const value of ['2026-02-31', '2026-13-01', '26-12-31', '2026-1-1', '31/12/2026', '2026-12-31T00:00', '2026-12-31 08:00:00', ' 2026-12-31', 'abc', '']) {
      expect(PlainDate.tryFrom(value), value).toBeNull()
    }
    for (const value of [null, undefined, 0, 1_798_675_200_000, true, [2026, 12, 31]]) {
      expect(PlainDate.tryFrom(value)).toBeNull()
    }
    expect(() => PlainDate.from('2026-02-31')).toThrow(RangeError)
  })

  it('reads a Date with its local fields and other plain values', () => {
    expect(PlainDate.from(new Date(2026, 11, 31, 23, 59)).toString()).toBe('2026-12-31')
    expect(PlainDate.from({ year: 2026, month: 3, day: 29 }).toString()).toBe('2026-03-29')
    expect(PlainDate.from(PlainDateTime.from('2026-03-29 02:30:00')).toString()).toBe('2026-03-29')
    expect(PlainDate.tryFrom(new Date(Number.NaN))).toBeNull()
  })

  it('matches the Gregorian calendar day by day across centuries', () => {
    for (const [from, to] of [[utcDayNumber(1, 1, 1), utcDayNumber(1, 1, 1) + 1000], [utcDayNumber(1899, 12, 1), utcDayNumber(1901, 3, 1)], [utcDayNumber(1999, 12, 1), utcDayNumber(2101, 3, 1)], [utcDayNumber(9998, 12, 1), utcDayNumber(9999, 12, 31)]]) {
      for (let dayNumber = from; dayNumber <= to; dayNumber++) {
        const [year, month, day, weekday] = utcFields(dayNumber)
        const date = PlainDate.fromDayNumber(dayNumber)
        expect([date.year, date.month, date.day]).toEqual([year, month, day])
        expect(date.toDayNumber()).toBe(dayNumber)
        expect(date.dayOfWeek % 7).toBe(weekday)
      }
    }
  })

  it('computes ISO weeks, including week 53 and weeks across years', () => {
    expect([PlainDate.from('2025-12-29').yearOfWeek, PlainDate.from('2025-12-29').weekOfYear]).toEqual([2026, 1])
    expect([PlainDate.from('2027-01-01').yearOfWeek, PlainDate.from('2027-01-01').weekOfYear]).toEqual([2026, 53])
    expect([PlainDate.from('2026-11-02').yearOfWeek, PlainDate.from('2026-11-02').weekOfYear]).toEqual([2026, 45])
    expect(PlainDate.fromISOWeek(2026, 45).toString()).toBe('2026-11-02')
    expect(PlainDate.fromISOWeek(2026, 1).toString()).toBe('2025-12-29')
    expect(PlainDate.fromISOWeek(2026, 53).toString()).toBe('2026-12-28')
    expect(PlainDate.fromISOWeek(2020, 53).toString()).toBe('2020-12-28')
    expect(PlainDate.fromISOWeek(2025, 53)).toBeNull()
    expect(PlainDate.fromISOWeek(2026, 0)).toBeNull()
    expect(PlainDate.fromISOWeek(2026, 54)).toBeNull()
  })

  it('adds calendar units, constraining the day to the end of the month', () => {
    const date = PlainDate.from('2024-01-31')
    expect(date.add({ months: 1 }).toString()).toBe('2024-02-29')
    expect(PlainDate.from('2026-01-31').add({ months: 1 }).toString()).toBe('2026-02-28')
    expect(date.add({ months: -2 }).toString()).toBe('2023-11-30')
    expect(PlainDate.from('2024-02-29').add({ years: 1 }).toString()).toBe('2025-02-28')
    expect(PlainDate.from('2026-12-31').add({ days: 1 }).toString()).toBe('2027-01-01')
    expect(PlainDate.from('2026-03-01').add({ days: -1 }).toString()).toBe('2026-02-28')
    expect(PlainDate.from('2026-03-29').add({ weeks: 1 }).toString()).toBe('2026-04-05')
    expect(PlainDate.from('9999-12-31').add({ days: 1 })).toBeNull()
    expect(PlainDate.from('0001-01-01').add({ months: -1 })).toBeNull()
  })

  it('finds the start and end of weeks for any first day, months, quarters and years', () => {
    const wednesday = PlainDate.from('2026-11-04')
    const starts = [0, 1, 2, 3, 4, 5, 6].map(first => wednesday.startOf('week', first).toString())
    expect(starts).toEqual(['2026-11-01', '2026-11-02', '2026-11-03', '2026-11-04', '2026-10-29', '2026-10-30', '2026-10-31'])
    expect(wednesday.endOf('week', 0).toString()).toBe('2026-11-07')
    expect(wednesday.endOf('week').toString()).toBe('2026-11-08')
    expect(wednesday.startOf('month').toString()).toBe('2026-11-01')
    expect(wednesday.endOf('month').toString()).toBe('2026-11-30')
    expect(wednesday.startOf('quarter').toString()).toBe('2026-10-01')
    expect(PlainDate.from('2024-02-10').endOf('quarter').toString()).toBe('2024-03-31')
    expect(wednesday.startOf('year').toString()).toBe('2026-01-01')
    expect(wednesday.endOf('year').toString()).toBe('2026-12-31')
    expect(() => wednesday.startOf('decade')).toThrow(RangeError)
  })

  it('compares and is immutable', () => {
    expect(PlainDate.compare('2026-01-01', '2026-12-31')).toBe(-1)
    expect(PlainDate.compare('2026-12-31', '2026-01-01')).toBe(1)
    expect(PlainDate.from('2026-06-15').equals('2026-06-15')).toBe(true)
    expect(Object.isFrozen(PlainDate.from('2026-06-15'))).toBe(true)
    expect(JSON.stringify({ date: PlainDate.from('2026-06-15') })).toBe('{"date":"2026-06-15"}')
  })

  it('converts to a local Date at the start of the day, also for years below 100', () => {
    const date = PlainDate.from('0045-07-01').toDate()
    expect([date.getFullYear(), date.getMonth(), date.getDate()]).toEqual([45, 6, 1])
  })
})

describe('PlainTime', () => {
  it('validates and parses only the technical format H:i:s', () => {
    expect(PlainTime.from('08:24:59').toString()).toBe('08:24:59')
    expect(PlainTime.from({ hour: 23, minute: 59 }).toString()).toBe('23:59:00')
    for (const value of ['24:00:00', '08:60:00', '08:24:60', '8:24:59', '08:24', '08.24.59', '08:24:59 PM', '']) {
      expect(PlainTime.tryFrom(value), value).toBeNull()
    }
    expect(() => new PlainTime(24)).toThrow(RangeError)
  })

  it('compares, replaces fields and reads a Date locally', () => {
    expect(PlainTime.compare('08:00:00', '07:59:59')).toBe(1)
    expect(PlainTime.from('08:24:59').with({ second: 0 }).toString()).toBe('08:24:00')
    expect(PlainTime.from(new Date(2026, 0, 1, 8, 24, 59)).toString()).toBe('08:24:59')
    expect(PlainTime.from('00:00:00').toSecondOfDay()).toBe(0)
  })
})

describe('PlainDateTime', () => {
  it('parses the technical format Y-m-d H:i:s and keeps wall-clock times of DST days', () => {
    // These local times do not exist (spring) or repeat (autumn) in Europe/Rome: the
    // plain value has no time zone, so it keeps exactly what was chosen.
    expect(PlainDateTime.from('2026-03-29 02:30:00').toString()).toBe('2026-03-29 02:30:00')
    expect(PlainDateTime.from('2026-10-25 02:30:00').toString()).toBe('2026-10-25 02:30:00')
    for (const value of ['2026-03-29T02:30:00', '2026-03-29 02:30', '2026-03-29 02:30:00Z', '2026-03-29', '2026-02-30 10:00:00']) {
      expect(PlainDateTime.tryFrom(value), value).toBeNull()
    }
  })

  it('combines, compares and replaces its date or time', () => {
    const value = PlainDateTime.combine(PlainDate.from('2026-12-01'), PlainTime.from('08:30:00'))
    expect(value.toString()).toBe('2026-12-01 08:30:00')
    expect(PlainDateTime.compare(value, '2026-12-01 08:29:59')).toBe(1)
    expect(PlainDateTime.compare(value, '2026-11-30 23:00:00')).toBe(1)
    expect(value.withTime('23:00:00').toString()).toBe('2026-12-01 23:00:00')
    expect(value.withDate('2027-01-01').toString()).toBe('2027-01-01 08:30:00')
    expect(PlainDateTime.from(PlainDate.from('2026-12-01')).toString()).toBe('2026-12-01 00:00:00')
    expect(PlainDateTime.from(new Date(2026, 11, 1, 8, 30, 15)).toString()).toBe('2026-12-01 08:30:15')
  })
})
