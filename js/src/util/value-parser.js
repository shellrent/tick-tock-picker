// Date construction at the boundaries of the API (#29): the values of the pickers are
// PlainDate, PlainTime and PlainDateTime; Date is built only for the `date` of the events,
// from numeric fields, so localized strings never reach Date.parse.
import { PlainDate } from './plain-date.js'

export const copyValue = value => value instanceof Date ? new Date(value.getTime()) : value

/**
 * A local Date from validated calendar fields: 2026-02-31 is rejected, not moved. With a
 * time, a wall-clock time skipped by DST is rejected too (null).
 */
export const createLocalDate = (year, month, day, hour, minute = 0, second = 0, millisecond = 0) => {
  const dateOnly = hour === undefined
  hour ??= 0
  if (!PlainDate.tryFrom({ year, month, day }) || ![hour, minute, second, millisecond].every(Number.isInteger) ||
      hour < 0 || hour > 23 || minute < 0 || minute > 59 || second < 0 || second > 59 ||
      millisecond < 0 || millisecond > 999) {
    return null
  }
  const date = new Date(0)
  date.setFullYear(year, month - 1, day)
  date.setHours(hour, minute, second, millisecond)
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day &&
    (dateOnly || (date.getHours() === hour && date.getMinutes() === minute && date.getSeconds() === second)) ? date : null
}
