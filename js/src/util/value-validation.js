import { isTimeValueAllowed, validateTimeOptions } from './time.js'
import {
  endOfPeriod, isDateDisabled, isDisableDateInRange, isPeriodDisabled, parsePeriodValue, periodValue, startOfPeriod
} from './calendar.js'
import { PlainDate, PlainDateTime, PlainTime } from './plain-date.js'
import { compileFormat, getDefaultFormat } from './format.js'

// Configuration values use one fixed technical format per selection type (#9), never
// the display format, timestamps or ISO forms with T, Z or an offset: Y-m-d, Y-m-d H:i:s,
// 2026-W45, Y-m, 2026-Q4 and Y (#13). A Date is read with its local fields.

// Default display format of each period: its technical format (#13).
const PERIOD_FORMATS = { week: 'o-\\WW', month: 'Y-m', quarter: 'Y-\\Qq', year: 'Y' }

// The `format` keyword that asks for the default date-and-time format of the locale (#15).
const DATETIME_FORMAT = 'datetime'

// The values are without time zone (#29): a day selection with time tokens in the format
// (#15) holds PlainDateTime values, so wall-clock times skipped or repeated by DST are
// kept as chosen; days and periods hold the PlainDate of the first day of their period.
const hasTime = config => Boolean(config._withTime) && config.selectionType === 'day'

/** The calendar day of a value, for the calendar. */
export const toCalendarDate = value => value instanceof PlainDateTime ? value.toPlainDate() : value

/** Orders two values of the same kind (PlainDate or PlainDateTime). */
const compareValues = (one, two) => one instanceof PlainDateTime ? PlainDateTime.compare(one, two) : PlainDate.compare(one, two)

/** True when two values (PlainDate, PlainDateTime or null) are the same. */
export const sameValue = (one, two) => one === null || two === null ? one === two : compareValues(one, two) === 0

const parseConfigDate = (value, config) => {
  if (hasTime(config)) {
    return value instanceof Date || value instanceof PlainDate || value instanceof PlainDateTime || typeof value === 'string' ?
      PlainDateTime.tryFrom(value) :
      null
  }
  const day = value instanceof Date || value instanceof PlainDate || value instanceof PlainDateTime ? PlainDate.tryFrom(value) :
    parsePeriodValue(value, config.selectionType)
  return day && startOfPeriod(day, config.selectionType)
}

export const normalizeDateValue = (value, config, option = 'value') => {
  if (value === null || value === '') {
    return null
  }
  // calendarDate only positions the view: a day (Y-m-d) is accepted for every selection
  // type, also with a time when the picker has one, and is not moved to the start of its
  // week (the 1st of a month shows that month).
  const date = option === 'calendarDate' ?
    toCalendarDate(parseConfigDate(value, { ...config, selectionType: 'day', _withTime: false }) ?? parseConfigDate(value, config)) :
    parseConfigDate(value, config)
  if (!date) {
    throw new RangeError(`Invalid ${option}: use the technical format ${technicalFormat(config, option)}, a Date or a plain value.`)
  }
  return date
}

// The technical format expected by an option (#12): with the time in the format a limit
// needs its time too, so that a maximum written as a day is not taken as its midnight.
const TECHNICAL_FORMATS = { day: 'Y-m-d', week: 'o-\\WW (2026-W45)', month: 'Y-m', quarter: 'Y-\\Qq (2026-Q4)', year: 'Y' }
const technicalFormat = (config, option) => option === 'calendarDate' || option === 'disabledDates' ? 'Y-m-d' :
  hasTime(config) ? 'Y-m-d H:i:s' : TECHNICAL_FORMATS[config.selectionType]

export const isDateValueAllowed = (date, config) => {
  if (date === null) {
    return true
  }
  if (date instanceof PlainDateTime) {
    return isTimeValueAllowed(date, config) &&
      (!config.minDate || compareValues(date, config.minDate) >= 0) && (!config.maxDate || compareValues(date, config.maxDate) <= 0) &&
      !isDateDisabled(toCalendarDate(date), null, null, config.disabledDates)
  }
  return date instanceof PlainDate && !isPeriodDisabled(date, config.selectionType, config.minDate, config.maxDate, config.disabledDates)
}

// Moves a first day of a period by `count` periods of the selection type.
const addPeriods = (date, type, count) => date.add(type === 'day' ? { days: count } : type === 'week' ? { weeks: count } :
  type === 'quarter' ? { months: count * 3 } : type === 'year' ? { years: count } : { months: count })

// The position of the period of a day in a sequence of consecutive periods.
const periodIndex = (date, type) => type === 'day' ? date.toDayNumber() :
  type === 'week' ? Math.floor(date.startOf('week').toDayNumber() / 7) :
    type === 'month' ? (date.year * 12) + date.month : type === 'quarter' ? (date.year * 4) + date.quarter : date.year

/**
 * The length of a range in periods of the selection type, both endpoints included (#21):
 * with a time only the days count.
 */
const rangeLength = (start, end, type) => periodIndex(toCalendarDate(end), type) - periodIndex(toCalendarDate(start), type) + 1

/** True when an ordered, complete range is longer than maxRange (#21). */
export const isRangeTooLong = (start, end, config) => Boolean(config.range && config.maxRange && start && end) &&
  compareValues(start, end) <= 0 && rangeLength(start, end, config.selectionType) > config.maxRange

/** True when both endpoints are allowed on their own and only their order is wrong (GH-14). */
export const isRangeReversed = (start, end, config) => Boolean(config.range && start && end) &&
  compareValues(start, end) > 0 && isDateValueAllowed(start, config) && isDateValueAllowed(end, config)

export const isRangeValueAllowed = (start, end, config) => {
  if (!isDateValueAllowed(start, config) || !isDateValueAllowed(end, config)) {
    return false
  }
  if (!config.range || !start || !end) {
    return true
  }
  if (compareValues(start, end) > 0 || isRangeTooLong(start, end, config)) {
    return false
  }
  // With allowDisabledInRange only the endpoints must be selectable (#21).
  if (config.allowDisabledInRange) {
    return true
  }
  if (config.selectionType === 'day') {
    return !isDisableDateInRange(toCalendarDate(start), toCalendarDate(end), config.disabledDates)
  }
  if (!config.disabledDates) {
    return true
  }
  // A range of periods cannot cross a period that is entirely unavailable.
  for (let date = start; date && PlainDate.compare(date, end) <= 0; date = addPeriods(date, config.selectionType, 1)) {
    if (!isDateValueAllowed(date, config)) {
      return false
    }
  }
  return true
}

/**
 * The last period (its first day) that can end a range from `start` (#21): before the
 * first unavailable period after the start, unless allowDisabledInRange, and within
 * maxRange. The scan stops at `until`, the last day on view. null without a limit.
 * Works on the days and periods of the calendar.
 */
export const rangeEndLimit = (start, config, until) => {
  if (!config.range || !start) {
    return null
  }
  const type = config.selectionType
  const first = startOfPeriod(toCalendarDate(start), type)
  const limit = config.maxRange ? addPeriods(first, type, config.maxRange - 1) : null
  if (config.allowDisabledInRange || !config.disabledDates) {
    return limit
  }
  const last = limit && PlainDate.compare(limit, until) < 0 ? limit : until
  for (let date = addPeriods(first, type, 1); date && PlainDate.compare(date, last) <= 0; date = addPeriods(date, type, 1)) {
    if (!isDateValueAllowed(date, config)) {
      return addPeriods(date, type, -1)
    }
  }
  return limit
}

/** Validates maxRange of the date pickers (#21): null or a positive integer of periods. */
const validateMaxRange = value => {
  if (value !== null && value !== undefined && !(Number.isInteger(value) && value > 0)) {
    throw new TypeError('maxRange must be null or a positive integer number of periods of the selection type.')
  }
  return value ?? null
}

const normalizeDisabledDates = (value, config) => {
  if (value === null || typeof value === 'function') {
    return value
  }
  const dateConfig = { ...config, selectionType: 'day', _withTime: false }
  const normalize = date => {
    if (typeof date === 'function') {
      return date
    }
    if (Array.isArray(date)) {
      if (date.length !== 2) {
        throw new RangeError('A disabled date range requires two endpoints.')
      }
      const endpoints = date.map(value => normalizeDateValue(value, dateConfig, 'disabledDates'))
      if (!endpoints[0] || !endpoints[1] || PlainDate.compare(endpoints[0], endpoints[1]) > 0) {
        throw new RangeError('Invalid disabled date range.')
      }
      return endpoints
    }
    const result = normalizeDateValue(date, dateConfig, 'disabledDates')
    if (!result) {
      throw new RangeError('Invalid disabled date.')
    }
    return result
  }
  return Array.isArray(value) ? value.map(normalize) : normalize(value)
}

export const normalizeCalendarConfig = config => {
  if (!['day', 'week', 'month', 'quarter', 'year'].includes(config.selectionType)) {
    throw new RangeError('Invalid selectionType.')
  }
  if (!Number.isInteger(config.firstDayOfWeek) || config.firstDayOfWeek < 0 || config.firstDayOfWeek > 6) {
    throw new RangeError('firstDayOfWeek must be an integer from 0 (Sunday) to 6 (Saturday).')
  }
  new Intl.DateTimeFormat(config.locale)
  if (Object.hasOwn(config, 'timepicker')) {
    throw new TypeError('The timepicker option was removed (#15): use a format with time tokens or format: "datetime".')
  }
  // The ISO weeks of the week selection start on Monday: its rows always do, so a row is
  // exactly the selected week (#13). The other selections follow firstDayOfWeek.
  const result = { ...config, _format: null, _withTime: false, _timeLayout: null,
    _firstDayOfWeek: config.selectionType === 'week' ? 1 : config.firstDayOfWeek, maxRange: validateMaxRange(config.maxRange) }
  const day = config.selectionType === 'day'
  if (config.format !== null && config.format !== undefined) {
    // The time tokens of the format turn on the time selection (#15); a period format
    // describes exactly its period, so a finer token (d with month) is an error (#13).
    result._format = config.format === DATETIME_FORMAT && day ? getDefaultFormat(config.locale, { time: true }) : config.format
    const { kind } = compileFormat(result._format)
    if (day ? kind !== 'date' && kind !== 'datetime' : kind !== config.selectionType) {
      throw new RangeError(`Format "${config.format}" does not describe ${day ? 'a date or a date with time' : `a ${config.selectionType}`}.`)
    }
    result._withTime = kind === 'datetime'
  } else {
    result._format = day ? getDefaultFormat(config.locale) : PERIOD_FORMATS[config.selectionType]
  }
  if (result._withTime) {
    Object.assign(result, validateTimeOptions(result))
  }
  if (Object.hasOwn(result, 'defaultTime')) {
    const time = typeof result.defaultTime === 'string' || result.defaultTime instanceof PlainTime ? PlainTime.tryFrom(result.defaultTime) : null
    if (!time) {
      throw new RangeError('Invalid defaultTime: use the technical format H:i:s.')
    }
    result.defaultTime = time
  }
  for (const key of ['date', 'calendarDate', 'startDate', 'endDate', 'minDate', 'maxDate']) {
    if (key in result) {
      result[key] = normalizeDateValue(result[key], result, key)
    }
  }
  // The maximum period is included entirely.
  if (result.maxDate && result.selectionType !== 'day') {
    result.maxDate = endOfPeriod(result.maxDate, result.selectionType)
  }
  result.disabledDates = normalizeDisabledDates(result.disabledDates, result)
  if (result.minDate && result.maxDate && compareValues(result.minDate, result.maxDate) > 0) {
    throw new RangeError('minDate must not exceed maxDate.')
  }
  const start = result.date ?? result.startDate
  if (!isRangeValueAllowed(start, result.endDate, result)) {
    throw new RangeError('Configured selection violates date constraints.')
  }
  // Presets (#21): a function receives today when the presets are shown. A pair must be
  // well formed and ordered; one outside the constraints or maxRange is shown disabled.
  // With a time, a PlainDate stays a day: the picker gives it the whole day.
  if (result.ranges) {
    result.ranges = Object.fromEntries(Object.entries(result.ranges).map(([name, dates]) => {
      if (typeof dates === 'function') {
        return [name, dates]
      }
      if (!Array.isArray(dates) || dates.length !== 2) {
        throw new RangeError(`Invalid range "${name}".`)
      }
      const pair = dates.map(date => hasTime(result) && date instanceof PlainDate ? date : normalizeDateValue(date, result, `range "${name}"`))
      if (!pair[0] || !pair[1] || PlainDate.compare(toCalendarDate(pair[0]), toCalendarDate(pair[1])) > 0 ||
        (pair[0] instanceof PlainDateTime && pair[1] instanceof PlainDateTime && compareValues(pair[0], pair[1]) > 0)) {
        throw new RangeError(`Invalid range "${name}".`)
      }
      return [name, pair]
    }))
  }
  return result
}

// The `date` of the events: a new Date (a skipped DST time moves to the next valid
// instant; `plain` and `technicalValue` keep the chosen value) or a period string.
export const eventDateValue = (value, config) => value === null ? null :
  value instanceof PlainDateTime || config.selectionType === 'day' ? value.toDate() : periodValue(value, config.selectionType)

// Fields added to every value event (#9): the text shown in the field, the technical
// value and the plain value. `date` stays as a convenience copy.
export const describeDateValue = (date, config, value) => {
  if (date === null) {
    return { value: value ?? '', technicalValue: null, plain: null }
  }
  return {
    value,
    technicalValue: date instanceof PlainDateTime ? date.toString() : periodValue(date, config.selectionType),
    plain: date
  }
}
