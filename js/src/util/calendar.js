// Calendar arithmetic on values without time zone (#29): days, ISO weeks, months,
// quarters and years are PlainDate values (the first day of their period). Date appears
// only where the public API asks for it: the render callbacks of the cells.
import { PlainDate } from './plain-date.js'

const pad = (value, length = 2) => String(value).padStart(length, '0')

/** The first day of the period of `type` ('day', 'week', 'month', 'quarter', 'year') containing a day. */
export const startOfPeriod = (date, type) => type === 'day' ? date : date.startOf(type)

/** The last day of the period of `type` containing a day. */
export const endOfPeriod = (date, type) => type === 'day' ? date : date.endOf(type)

/** The technical value of a period: 2026-10-23, 2026-W43, 2026-10, 2026-Q4 or 2026. */
export const periodValue = (date, type) => {
  switch (type) {
    case 'week': { return `${pad(date.yearOfWeek, 4)}-W${pad(date.weekOfYear)}` }
    case 'month': { return `${pad(date.year, 4)}-${pad(date.month)}` }
    case 'quarter': { return `${pad(date.year, 4)}-Q${date.quarter}` }
    case 'year': { return pad(date.year, 4) }
    default: { return date.toString() }
  }
}

const PERIOD_PATTERNS = {
  day: /^(\d{4})-(\d{2})-(\d{2})$/,
  week: /^(\d{4})-W(\d{2})$/,
  month: /^(\d{4})-(\d{2})$/,
  quarter: /^(\d{4})-Q([1-4])$/,
  year: /^(\d{4})$/
}

/**
 * Reads a technical value (2026-10-23, 2026-W45, 2026-12, 2026-Q4, 2026) as the first
 * day of its period, or null. A week 53 exists only in the ISO years that have it.
 */
export const parsePeriodValue = (text, type) => {
  const match = typeof text === 'string' ? PERIOD_PATTERNS[type]?.exec(text) : null
  if (!match) {
    return null
  }
  const [year, part, day] = match.slice(1).map(Number)
  switch (type) {
    case 'day': { return PlainDate.tryFrom({ year, month: part, day }) }
    case 'week': { return PlainDate.fromISOWeek(year, part) }
    case 'month': { return PlainDate.tryFrom({ year, month: part, day: 1 }) }
    case 'quarter': { return PlainDate.tryFrom({ year, month: ((part - 1) * 3) + 1, day: 1 }) }
    default: { return PlainDate.tryFrom({ year, month: 1, day: 1 }) }
  }
}

/**
 * Formats a day with Intl for labels and headings. The day is read in UTC, so the time
 * zone of the browser never moves it and the years 1–99 stay as they are.
 */
export const formatDay = (date, locale, options) => {
  const utc = new Date(0)
  utc.setUTCFullYear(date.year, date.month - 1, date.day)
  return new Intl.DateTimeFormat(locale, { calendar: 'gregory', ...options, timeZone: 'UTC' }).format(utc)
}

/** Splits an array in `numberOfGroups` rows. */
export const createGroupsInArray = (arr, numberOfGroups) => {
  const perGroup = Math.ceil(arr.length / numberOfGroups)
  return Array.from({ length: numberOfGroups }, (_, index) => arr.slice(index * perGroup, (index + 1) * perGroup))
}

/**
 * The anchor of the panel `order` after the first: months in the day view, years in the
 * month and quarter views, twelve years in the year view. null outside the years 1–9999.
 */
export const getCalendarDate = (calendarDate, order, view) => {
  if (order === 0) {
    return calendarDate
  }
  if (view === 'days') {
    return calendarDate.startOf('month').add({ months: order })
  }
  return calendarDate.startOf('month').add({ years: view === 'years' ? 12 * order : order })
}

/** Month names for a locale and an Intl month style. */
export const getMonthsNames = (locale, format = 'short') =>
  Array.from({ length: 12 }, (_, index) => formatDay(new PlainDate(2000, index + 1, 1), locale, { month: format }))

/** Twelve years around a year. */
export const getYears = (year, range = 6) => Array.from({ length: range * 2 }, (_, index) => year - range + index)

/**
 * Six weeks of days for a month (1–12), from the week that contains its first day.
 * Rows start on firstDayOfWeek; each row has the ISO week of its last day. A day outside
 * the years 1–9999 is null.
 */
export const getMonthDetails = (year, month, firstDayOfWeek) => {
  const first = new PlainDate(year, month, 1)
  const offset = (first.dayOfWeek % 7 - firstDayOfWeek + 7) % 7
  const start = first.toDayNumber() - offset
  return Array.from({ length: 6 }, (_, row) => {
    const days = Array.from({ length: 7 }, (_, column) => {
      const date = PlainDate.fromDayNumber(start + (row * 7) + column)
      const position = !date || date.year < year || (date.year === year && date.month < month) ? 'previous' :
        date.year === year && date.month === month ? 'current' : 'next'
      return { date, month: position }
    })
    const last = days.findLast(({ date }) => date)?.date
    return { week: { number: last?.weekOfYear ?? 0, year: last?.yearOfWeek ?? 0 }, days }
  })
}

const within = (date, start, end) => PlainDate.compare(start, date) <= 0 && PlainDate.compare(date, end) <= 0

// disabledDates after normalization: a PlainDate, a predicate (it receives the PlainDate of
// the day, #12), or an array of them and of [start, end] pairs.
const matchesDisabled = (date, disabledDates) => {
  if (!disabledDates) {
    return false
  }
  if (typeof disabledDates === 'function') {
    return Boolean(disabledDates(date))
  }
  if (disabledDates instanceof PlainDate) {
    return disabledDates.equals(date)
  }
  return Array.isArray(disabledDates) && disabledDates.some(entry =>
    typeof entry === 'function' ? Boolean(entry(date)) :
      Array.isArray(entry) ? within(date, entry[0], entry[1]) :
        entry instanceof PlainDate && entry.equals(date))
}

/** A day is disabled outside minDate/maxDate (compared by day) or by disabledDates. */
export const isDateDisabled = (date, min, max, disabledDates) =>
  (min !== null && min !== undefined && PlainDate.compare(date, min) < 0) ||
  (max !== null && max !== undefined && PlainDate.compare(date, max) > 0) ||
  matchesDisabled(date, disabledDates)

/** True when a day between two days, both included, is disabled. */
export const isDisableDateInRange = (start, end, disabledDates) => {
  if (!start || !end || !disabledDates || (Array.isArray(disabledDates) && disabledDates.length === 0)) {
    return false
  }
  for (let day = start.toDayNumber(); day <= end.toDayNumber(); day++) {
    if (matchesDisabled(PlainDate.fromDayNumber(day), disabledDates)) {
      return true
    }
  }
  return false
}

/**
 * A period is disabled when it lies outside minDate/maxDate or when every day of it
 * inside the limits is disabled: it is available if it contains at least one allowed day.
 */
export const isPeriodDisabled = (date, type, min, max, disabledDates) => {
  if (type === 'day') {
    return isDateDisabled(date, min, max, disabledDates)
  }
  const first = startOfPeriod(date, type)
  const last = endOfPeriod(date, type)
  const from = min && PlainDate.compare(min, first) > 0 ? min : first
  const to = max && PlainDate.compare(max, last) < 0 ? max : last
  if (PlainDate.compare(from, to) > 0) {
    return true
  }
  if (!disabledDates) {
    return false
  }
  for (let day = from.toDayNumber(); day <= to.toDayNumber(); day++) {
    if (!matchesDisabled(PlainDate.fromDayNumber(day), disabledDates)) {
      return false
    }
  }
  return true
}

const samePeriod = (one, two, type) => Boolean(one && two) && startOfPeriod(one, type).equals(startOfPeriod(two, type))

/** True when the day is in the period of the start or of the end. */
export const isPeriodSelected = (date, start, end, type) => samePeriod(date, start, type) || samePeriod(date, end, type)

/** True when the period of the day is between the periods of start and end, both included. */
export const isPeriodInRange = (date, start, end, type) => Boolean(start && end) &&
  within(startOfPeriod(date, type), startOfPeriod(start, type), startOfPeriod(end, type))

/** Today in the browser's local calendar. */
export const today = () => PlainDate.from(new Date())
