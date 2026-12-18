import { getDefaultTimeFormat, getTimeLayout } from './format.js'
import { PlainDateTime, PlainTime } from './plain-date.js'
import { createLocalDate } from './value-parser.js'

/**
 * A configured time value (#9, #14): the technical format H:i:s, a PlainTime, a
 * PlainDateTime (its time) or a Date (its local clock); null or '' for no time. Returns
 * a PlainTime, null, or undefined when the value is not a time.
 */
export const normalizeTimeValue = value => {
  if (value === null || value === '') {
    return null
  }
  const time = typeof value === 'string' || value instanceof Date || value instanceof PlainTime || value instanceof PlainDateTime ?
    PlainTime.tryFrom(value) :
    null
  return time ?? undefined
}

/** The `date` of the time events, for convenience: the clock on the local day 1970-01-01. */
export const timeToDate = time => time && createLocalDate(1970, 1, 1, time.hour, time.minute, time.second)

/**
 * Converts a 12-hour time format to a 24-hour time format.
 * @param {('am' | 'pm')} abbr The abbreviation indicating AM or PM.
 * @param {number} hour The hour to be converted.
 * @returns {number} The hour in 24-hour format.
 */
export const convert12hTo24h = (abbr, hour) => {
  if (abbr === 'am' && hour === 12) {
    return 0
  }

  if (abbr === 'am') {
    return hour
  }

  if (abbr === 'pm' && hour === 12) {
    return 12
  }

  return hour + 12
}

/**
 * Converts a 24-hour time format to a 12-hour format.
 * @param {number} hour The hour to be converted.
 * @returns {number} The hour in 12-hour format.
 */
export const convert24hTo12h = hour => hour % 12 || 12

// The time columns follow the format (#14): the resolved format of a date picker
// (`_format`), the `format` of a TimePicker or the default time format of the locale.
const resolveTimeLayout = config => getTimeLayout(config._format ?? config.format ?? getDefaultTimeFormat(config.locale))

// Values offered by the hour, minute and second columns: `hours`, `minutes` and
// `seconds` are filters only (an array or a predicate); null offers every value.
const getAllowedTimeParts = config => {
  const hour12 = Boolean(config._timeLayout?.hour12)
  const values = (option, length, first = 0) => Array.isArray(option) && option.length ? option :
    Array.from({ length }, (_, index) => index + first).filter(value => typeof option !== 'function' || option(value))
  return { hour12, hours: values(config.hours, hour12 ? 12 : 24, hour12 ? 1 : 0),
    minutes: values(config.minutes, 60), seconds: values(config.seconds, 60) }
}

export const validateTimeOptions = config => {
  const layout = resolveTimeLayout(config)
  const result = { ...config, _timeLayout: layout }
  const { hour12 } = layout
  for (const [key, lower, upper] of [['hours', hour12 ? 1 : 0, hour12 ? 12 : 23], ['minutes', 0, 59], ['seconds', 0, 59]]) {
    if (Array.isArray(result[key]) && result[key].some(value => !Number.isInteger(value) || value < lower || value > upper)) {
      throw new RangeError(`Invalid ${key} options.`)
    }
    if (Array.isArray(result[key])) {
      result[key] = [...result[key]]
    }
  }
  return result
}

// A PlainTime (TimePicker) or the clock of a PlainDateTime (date pickers, #15) is allowed
// when its visible units are offered; units hidden by the format keep any value.
export const isTimeValueAllowed = (clock, config) => {
  if (clock === null) {
    return true
  }
  const layout = config._timeLayout
  const parts = getAllowedTimeParts(config)
  const hour = parts.hour12 ? convert24hTo12h(clock.hour) : clock.hour
  return parts.hours.includes(hour) && (!layout.minutes || parts.minutes.includes(clock.minute)) &&
    (!layout.seconds || parts.seconds.includes(clock.second)) &&
    (typeof config._isTimeAllowed !== 'function' || config._isTimeAllowed(clock))
}

/**
 * The offered clocks in order: offered hours, then the offered visible minutes and
 * seconds; hidden units keep the value of `clock`.
 */
export function * offeredClocks(config, clock) {
  const layout = config._timeLayout
  const parts = getAllowedTimeParts(config)
  const minutes = layout.minutes ? [...parts.minutes].sort((a, b) => a - b) : [clock.minute]
  const seconds = layout.seconds ? [...parts.seconds].sort((a, b) => a - b) : [clock.second]
  for (let hour = 0; hour <= 23; hour++) {
    if (parts.hours.includes(parts.hour12 ? convert24hTo12h(hour) : hour)) {
      for (const minute of minutes) {
        for (const second of seconds) {
          yield { hour, minute, second }
        }
      }
    }
  }
}

// The first offered clock of an empty TimePicker, from midnight.
export const getFirstOfferedTime = config => {
  for (const clock of offeredClocks(config, new PlainTime())) {
    const time = new PlainTime(clock.hour, clock.minute, clock.second)
    if (isTimeValueAllowed(time, config)) {
      return time
    }
  }
  return null
}

const pad = value => String(value).padStart(2, '0')

/**
 * Values and labels of the time columns (#14). Minutes and seconds use two digits; hours
 * use two digits for H/h and none for G/g; the meridiem is AM/PM or am/pm as in the format.
 */
export const getTimeOptionLabels = config => {
  const layout = config._timeLayout
  const parts = getAllowedTimeParts(config)
  const twoDigitHours = layout.hourToken === 'H' || layout.hourToken === 'h'
  return {
    hour12: layout.hour12,
    listOfHours: parts.hours.map(value => ({ value, label: twoDigitHours ? pad(value) : String(value) })),
    listOfMinutes: parts.minutes.map(value => ({ value, label: pad(value) })),
    listOfSeconds: parts.seconds.map(value => ({ value, label: pad(value) })),
    listOfMeridiem: ['am', 'pm'].map(value => ({ value, label: layout.meridiemToken === 'a' ? value : value.toUpperCase() }))
  }
}
