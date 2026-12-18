import { describe, expect, it, vi } from 'vitest'
import {
  createGroupsInArray, endOfPeriod, formatDay, getCalendarDate, getMonthDetails, getMonthsNames, getYears, isDateDisabled,
  isDisableDateInRange, isPeriodDisabled, isPeriodInRange, isPeriodSelected, parsePeriodValue, periodValue, startOfPeriod, today
} from '../../js/src/util/calendar.js'
import { PlainDate } from '../../js/src/util/plain-date.js'

const day = text => PlainDate.from(text)

describe('calendar utilities on PlainDate (#29)', () => {
  it('renders six complete weeks including leap day, from the configured first weekday', () => {
    const weeks = getMonthDetails(2024, 2, 1)
    const days = weeks.flatMap(week => week.days)
    expect(weeks).toHaveLength(6)
    expect(days).toHaveLength(42)
    expect(days[0].date.dayOfWeek).toBe(1)
    expect(days.filter(entry => entry.month === 'current')).toHaveLength(29)
    expect(days.map(entry => entry.date.toDayNumber())).toEqual(days.map((_, index) => days[0].date.toDayNumber() + index))
    expect(getMonthDetails(2026, 11, 0)[0].days[0].date.dayOfWeek).toBe(7)
    expect(weeks[0].week).toEqual({ number: 5, year: 2024 })
    // 0001-01-01 is a Monday: with Sunday rows the day before it does not exist.
    expect(getMonthDetails(1, 1, 0)[0].days[0]).toEqual({ date: null, month: 'previous' })
  })

  it('round-trips the technical values of every period', () => {
    for (const [type, value] of [['day', '2026-10-23'], ['week', '2026-W43'], ['month', '2026-10'], ['quarter', '2026-Q4'], ['year', '2026']]) {
      expect(periodValue(parsePeriodValue(value, type), type)).toBe(value)
    }
    expect([String(startOfPeriod(day('2026-10-23'), 'week')), String(endOfPeriod(day('2026-10-23'), 'quarter')), String(startOfPeriod(day('2026-10-23'), 'day'))])
      .toEqual(['2026-10-19', '2026-12-31', '2026-10-23'])
  })

  it('applies limits and disabled dates, also with predicates that receive a PlainDate (#12)', () => {
    const predicate = vi.fn(date => date.dayOfWeek === 7)
    expect(isDateDisabled(day('2026-09-30'), day('2026-10-01'), day('2026-10-31'))).toBe(true)
    expect(isDateDisabled(day('2026-11-01'), day('2026-10-01'), day('2026-10-31'))).toBe(true)
    expect(isDateDisabled(day('2026-10-23'), day('2026-10-01'), day('2026-10-31'), [day('2026-10-24')])).toBe(false)
    expect(isDateDisabled(day('2026-10-24'), null, null, day('2026-10-24'))).toBe(true)
    expect(isDateDisabled(day('2026-10-25'), null, null, predicate)).toBe(true)
    expect(predicate.mock.calls[0][0]).toEqual(day('2026-10-25'))
    expect(isDateDisabled(day('2026-10-26'), null, null, [[day('2026-10-25'), day('2026-10-27')]])).toBe(true)
    expect(isDisableDateInRange(day('2026-10-23'), day('2026-10-25'), [day('2026-10-24')])).toBe(true)
    expect(isDisableDateInRange(day('2026-10-23'), day('2026-10-25'), [])).toBe(false)
  })

  it('makes a period available when at least one of its days is allowed', () => {
    const october = [[day('2026-10-01'), day('2026-10-30')]]
    expect(isPeriodDisabled(day('2026-10-01'), 'month', null, null, october)).toBe(false)
    expect(isPeriodDisabled(day('2026-10-01'), 'month', null, null, [[day('2026-10-01'), day('2026-10-31')]])).toBe(true)
    expect(isPeriodDisabled(day('2026-10-19'), 'week', day('2026-10-25'), null, null)).toBe(false)
    expect(isPeriodDisabled(day('2026-10-19'), 'week', day('2026-10-26'), null, null)).toBe(true)
    expect(isPeriodDisabled(day('2026-01-01'), 'year', null, day('2025-12-31'), null)).toBe(true)
    expect(isPeriodDisabled(day('2026-10-01'), 'quarter', null, null, null)).toBe(false)
  })
})

describe('calendar selection helpers', () => {
  it('compares days, weeks, months, quarters and years inside and at the edges of a selection', () => {
    const [start, end] = [day('2026-10-23'), day('2026-12-05')]
    expect([isPeriodInRange(day('2026-10-23'), start, end, 'day'), isPeriodInRange(day('2026-12-06'), start, end, 'day'), isPeriodInRange(day('2026-10-23'), null, end, 'day')]).toEqual([true, false, false])
    expect([isPeriodSelected(day('2026-10-01'), start, null, 'month'), isPeriodSelected(day('2026-11-01'), start, end, 'month'), isPeriodInRange(day('2026-11-01'), start, end, 'month')]).toEqual([true, false, true])
    expect([isPeriodSelected(day('2026-10-20'), start, null, 'week'), isPeriodInRange(day('2026-07-01'), day('2026-02-01'), day('2026-11-01'), 'quarter'), isPeriodInRange(day('2026-01-01'), day('2026-04-01'), day('2026-11-01'), 'quarter')]).toEqual([true, true, false])
    expect([isPeriodSelected(day('2026-01-01'), day('2026-05-05'), null, 'year'), isPeriodInRange(day('2030-01-01'), start, day('2028-01-01'), 'year')]).toEqual([true, false])
    expect(today().equals(PlainDate.from(new Date()))).toBe(true)
  })

  it('pages calendars, groups years and names months and days', () => {
    expect(String(getCalendarDate(day('2026-01-31'), 1, 'days'))).toBe('2026-02-01')
    expect(getCalendarDate(day('2026-03-01'), 1, 'months').year).toBe(2027)
    expect(getCalendarDate(day('2026-03-01'), -1, 'quarters').year).toBe(2025)
    expect(getCalendarDate(day('2026-03-01'), 1, 'years').year).toBe(2038)
    expect(getCalendarDate(day('2026-03-01'), 0, 'days')).toEqual(day('2026-03-01'))
    expect(getCalendarDate(day('9999-12-01'), 1, 'days')).toBeNull()
    expect(getYears(2026, 2)).toEqual([2024, 2025, 2026, 2027])
    expect(createGroupsInArray([1, 2, 3, 4, 5], 2)).toEqual([[1, 2, 3], [4, 5]])
    expect(getMonthsNames('it-IT', 'long')[11]).toBe('dicembre')
    expect(formatDay(day('2026-10-23'), 'en-US', { weekday: 'long' })).toBe('Friday')
  })
})
