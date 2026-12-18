// Calendar values without a time zone (#9). A PlainDate is a day of the proleptic
// Gregorian calendar, a PlainTime a wall-clock time, a PlainDateTime both: none of
// them is an instant, so no browser time zone or daylight saving rule can shift them.
// Arithmetic works on day numbers (days since 1970-01-01), never through Date.
// The API follows Temporal.PlainDate/PlainTime/PlainDateTime where it overlaps, so a
// later migration to Temporal stays simple.

const MIN_YEAR = 1
const MAX_YEAR = 9999

const isInteger = value => Number.isInteger(value)
const pad = (value, length = 2) => String(value).padStart(length, '0')

export const isLeapYear = year => (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
export const daysInMonth = (year, month) => [31, isLeapYear(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1]

// Days since 1970-01-01 for a civil date, and the inverse (H. Hinnant's algorithms).
const toDayNumber = (year, month, day) => {
  const y = month <= 2 ? year - 1 : year
  const era = Math.floor(y / 400)
  const yearOfEra = y - (era * 400)
  const dayOfYear = Math.floor(((153 * (month + (month > 2 ? -3 : 9))) + 2) / 5) + day - 1
  const dayOfEra = (yearOfEra * 365) + Math.floor(yearOfEra / 4) - Math.floor(yearOfEra / 100) + dayOfYear
  return (era * 146_097) + dayOfEra - 719_468
}

const fromDayNumber = dayNumber => {
  const z = dayNumber + 719_468
  const era = Math.floor(z / 146_097)
  const dayOfEra = z - (era * 146_097)
  const yearOfEra = Math.floor((dayOfEra - Math.floor(dayOfEra / 1460) + Math.floor(dayOfEra / 36_524) - Math.floor(dayOfEra / 146_096)) / 365)
  const dayOfYear = dayOfEra - ((365 * yearOfEra) + Math.floor(yearOfEra / 4) - Math.floor(yearOfEra / 100))
  const mp = Math.floor(((5 * dayOfYear) + 2) / 153)
  const day = dayOfYear - Math.floor(((153 * mp) + 2) / 5) + 1
  const month = mp + (mp < 10 ? 3 : -9)
  return [yearOfEra + (era * 400) + (month <= 2 ? 1 : 0), month, day]
}

const isValidDateFields = (year, month, day) => [year, month, day].every(isInteger) &&
  year >= MIN_YEAR && year <= MAX_YEAR && month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth(year, month)

const isValidTimeFields = (hour, minute, second) => [hour, minute, second].every(isInteger) &&
  hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59 && second >= 0 && second <= 59

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/
const TIME_PATTERN = /^(\d{2}):(\d{2}):(\d{2})$/
const DATE_TIME_PATTERN = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/

export class PlainDate {
  #year
  #month
  #day

  constructor(year, month, day) {
    if (!isValidDateFields(year, month, day)) {
      throw new RangeError(`Invalid date: ${year}-${month}-${day}.`)
    }
    this.#year = year
    this.#month = month
    this.#day = day
    Object.freeze(this)
  }

  /**
   * Accepts a PlainDate, a PlainDateTime (its date), a { year, month, day } object,
   * the technical string "Y-m-d" or a Date (read with local getters).
   * Throws RangeError for anything else.
   */
  static from(value) {
    const date = PlainDate.tryFrom(value)
    if (!date) {
      throw new RangeError(`Invalid date value: ${String(value)}.`)
    }
    return date
  }

  /** Like from(), but returns null instead of throwing. */
  static tryFrom(value) {
    if (value instanceof PlainDate) {
      return value
    }
    if (value instanceof PlainDateTime) {
      return value.toPlainDate()
    }
    if (value instanceof Date) {
      return Number.isFinite(value.getTime()) && isValidDateFields(value.getFullYear(), value.getMonth() + 1, value.getDate()) ?
        new PlainDate(value.getFullYear(), value.getMonth() + 1, value.getDate()) :
        null
    }
    if (typeof value === 'string') {
      const match = DATE_PATTERN.exec(value)
      return match ? PlainDate.tryFrom({ year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) }) : null
    }
    if (value && typeof value === 'object') {
      return isValidDateFields(value.year, value.month, value.day) ? new PlainDate(value.year, value.month, value.day) : null
    }
    return null
  }

  /** Monday of an ISO week; null when the week does not exist in that ISO year. */
  static fromISOWeek(yearOfWeek, week) {
    if (![yearOfWeek, week].every(isInteger) || yearOfWeek < MIN_YEAR || yearOfWeek > MAX_YEAR || week < 1 || week > weeksInISOYear(yearOfWeek)) {
      return null
    }
    const january4 = toDayNumber(yearOfWeek, 1, 4)
    const monday = january4 - (isoDayOfWeek(january4) - 1) + ((week - 1) * 7)
    return PlainDate.fromDayNumber(monday)
  }

  static fromDayNumber(dayNumber) {
    const [year, month, day] = fromDayNumber(dayNumber)
    return PlainDate.tryFrom({ year, month, day })
  }

  static compare(one, two) {
    return Math.sign(PlainDate.from(one).toDayNumber() - PlainDate.from(two).toDayNumber())
  }

  get year() {
    return this.#year
  }

  get month() {
    return this.#month
  }

  get day() {
    return this.#day
  }

  get quarter() {
    return Math.floor((this.#month - 1) / 3) + 1
  }

  /** ISO day of the week: 1 = Monday … 7 = Sunday. */
  get dayOfWeek() {
    return isoDayOfWeek(this.toDayNumber())
  }

  get daysInMonth() {
    return daysInMonth(this.#year, this.#month)
  }

  get inLeapYear() {
    return isLeapYear(this.#year)
  }

  /** ISO 8601 week number (1–53); the year it belongs to is yearOfWeek. */
  get weekOfYear() {
    return isoWeek(this.toDayNumber()).week
  }

  get yearOfWeek() {
    return isoWeek(this.toDayNumber()).year
  }

  toDayNumber() {
    return toDayNumber(this.#year, this.#month, this.#day)
  }

  equals(other) {
    return PlainDate.compare(this, other) === 0
  }

  /**
   * Calendar arithmetic. Years and months keep the day when it exists and otherwise
   * use the last day of the month (2024-01-31 + 1 month = 2024-02-29); weeks and days
   * move by days. Returns null outside the years 1–9999.
   */
  add({ years = 0, months = 0, weeks = 0, days = 0 } = {}) {
    const totalMonths = (this.#year * 12) + (this.#month - 1) + (years * 12) + months
    const year = Math.floor(totalMonths / 12)
    const month = (totalMonths % 12) + 1
    if (year < MIN_YEAR || year > MAX_YEAR) {
      return null
    }
    const moved = toDayNumber(year, month, Math.min(this.#day, daysInMonth(year, month)))
    return PlainDate.fromDayNumber(moved + (weeks * 7) + days)
  }

  /**
   * First day of the week, month, quarter or year that contains this date. Weeks
   * start on firstDayOfWeek (0 = Sunday … 6 = Saturday, default 1 = Monday).
   */
  startOf(unit, firstDayOfWeek = 1) {
    switch (unit) {
      case 'week': {
        const offset = (this.dayOfWeek % 7 - firstDayOfWeek + 7) % 7
        return PlainDate.fromDayNumber(this.toDayNumber() - offset)
      }

      case 'month': {
        return new PlainDate(this.#year, this.#month, 1)
      }

      case 'quarter': {
        return new PlainDate(this.#year, ((this.quarter - 1) * 3) + 1, 1)
      }

      case 'year': {
        return new PlainDate(this.#year, 1, 1)
      }

      default: {
        throw new RangeError(`Unknown calendar unit: ${unit}.`)
      }
    }
  }

  /** Last day of the week, month, quarter or year that contains this date. */
  endOf(unit, firstDayOfWeek = 1) {
    switch (unit) {
      case 'week': {
        return PlainDate.fromDayNumber(this.startOf('week', firstDayOfWeek).toDayNumber() + 6)
      }

      case 'month': {
        return new PlainDate(this.#year, this.#month, this.daysInMonth)
      }

      case 'quarter': {
        const month = this.quarter * 3
        return new PlainDate(this.#year, month, daysInMonth(this.#year, month))
      }

      case 'year': {
        return new PlainDate(this.#year, 12, 31)
      }

      default: {
        throw new RangeError(`Unknown calendar unit: ${unit}.`)
      }
    }
  }

  /** Technical format "Y-m-d". */
  toString() {
    return `${pad(this.#year, 4)}-${pad(this.#month)}-${pad(this.#day)}`
  }

  toJSON() {
    return this.toString()
  }

  /**
   * Local Date at the first instant of the day, for the public events only. A day whose
   * midnight is skipped by a DST change starts at 01:00 local time.
   */
  toDate() {
    const date = new Date(0)
    date.setFullYear(this.#year, this.#month - 1, this.#day)
    date.setHours(0, 0, 0, 0)
    return date
  }
}

export class PlainTime {
  #hour
  #minute
  #second

  constructor(hour = 0, minute = 0, second = 0) {
    if (!isValidTimeFields(hour, minute, second)) {
      throw new RangeError(`Invalid time: ${hour}:${minute}:${second}.`)
    }
    this.#hour = hour
    this.#minute = minute
    this.#second = second
    Object.freeze(this)
  }

  /**
   * Accepts a PlainTime, a PlainDateTime (its time), a { hour, minute, second } object,
   * the technical string "H:i:s" or a Date (read with local getters).
   */
  static from(value) {
    const time = PlainTime.tryFrom(value)
    if (!time) {
      throw new RangeError(`Invalid time value: ${String(value)}.`)
    }
    return time
  }

  static tryFrom(value) {
    if (value instanceof PlainTime) {
      return value
    }
    if (value instanceof PlainDateTime) {
      return value.toPlainTime()
    }
    if (value instanceof Date) {
      return Number.isFinite(value.getTime()) ? new PlainTime(value.getHours(), value.getMinutes(), value.getSeconds()) : null
    }
    if (typeof value === 'string') {
      const match = TIME_PATTERN.exec(value)
      return match ? PlainTime.tryFrom({ hour: Number(match[1]), minute: Number(match[2]), second: Number(match[3]) }) : null
    }
    if (value && typeof value === 'object') {
      const { hour, minute = 0, second = 0 } = value
      return isValidTimeFields(hour, minute, second) ? new PlainTime(hour, minute, second) : null
    }
    return null
  }

  static compare(one, two) {
    return Math.sign(PlainTime.from(one).toSecondOfDay() - PlainTime.from(two).toSecondOfDay())
  }

  get hour() {
    return this.#hour
  }

  get minute() {
    return this.#minute
  }

  get second() {
    return this.#second
  }

  toSecondOfDay() {
    return (this.#hour * 3600) + (this.#minute * 60) + this.#second
  }

  equals(other) {
    return PlainTime.compare(this, other) === 0
  }

  with({ hour = this.#hour, minute = this.#minute, second = this.#second } = {}) {
    return new PlainTime(hour, minute, second)
  }

  /** Technical format "H:i:s". */
  toString() {
    return `${pad(this.#hour)}:${pad(this.#minute)}:${pad(this.#second)}`
  }

  toJSON() {
    return this.toString()
  }
}

export class PlainDateTime {
  #date
  #time

  constructor(year, month, day, hour = 0, minute = 0, second = 0) {
    this.#date = new PlainDate(year, month, day)
    this.#time = new PlainTime(hour, minute, second)
    Object.freeze(this)
  }

  /**
   * Accepts a PlainDateTime, a PlainDate (at 00:00:00), an object with date and time
   * fields, the technical string "Y-m-d H:i:s" or a Date (read with local getters).
   */
  static from(value) {
    const dateTime = PlainDateTime.tryFrom(value)
    if (!dateTime) {
      throw new RangeError(`Invalid date and time value: ${String(value)}.`)
    }
    return dateTime
  }

  static tryFrom(value) {
    if (value instanceof PlainDateTime) {
      return value
    }
    if (value instanceof PlainDate) {
      return PlainDateTime.combine(value, new PlainTime())
    }
    if (value instanceof Date) {
      const date = PlainDate.tryFrom(value)
      const time = PlainTime.tryFrom(value)
      return date && time ? PlainDateTime.combine(date, time) : null
    }
    if (typeof value === 'string') {
      const match = DATE_TIME_PATTERN.exec(value)
      return match ?
        PlainDateTime.tryFrom({
          year: Number(match[1]), month: Number(match[2]), day: Number(match[3]),
          hour: Number(match[4]), minute: Number(match[5]), second: Number(match[6])
        }) :
        null
    }
    if (value && typeof value === 'object') {
      const date = PlainDate.tryFrom(value)
      const time = PlainTime.tryFrom({ hour: value.hour ?? 0, minute: value.minute ?? 0, second: value.second ?? 0 })
      return date && time ? PlainDateTime.combine(date, time) : null
    }
    return null
  }

  static combine(date, time) {
    return new PlainDateTime(date.year, date.month, date.day, time.hour, time.minute, time.second)
  }

  static compare(one, two) {
    const a = PlainDateTime.from(one)
    const b = PlainDateTime.from(two)
    return PlainDate.compare(a.toPlainDate(), b.toPlainDate()) || PlainTime.compare(a.toPlainTime(), b.toPlainTime())
  }

  get year() {
    return this.#date.year
  }

  get month() {
    return this.#date.month
  }

  get day() {
    return this.#date.day
  }

  get hour() {
    return this.#time.hour
  }

  get minute() {
    return this.#time.minute
  }

  get second() {
    return this.#time.second
  }

  toPlainDate() {
    return this.#date
  }

  toPlainTime() {
    return this.#time
  }

  equals(other) {
    return PlainDateTime.compare(this, other) === 0
  }

  withDate(date) {
    return PlainDateTime.combine(PlainDate.from(date), this.#time)
  }

  withTime(time) {
    return PlainDateTime.combine(this.#date, PlainTime.from(time))
  }

  /** Technical format "Y-m-d H:i:s". */
  toString() {
    return `${this.#date} ${this.#time}`
  }

  toJSON() {
    return this.toString()
  }

  /**
   * Local Date for the public events only. A wall-clock time that does not exist
   * because of a DST change (02:30 on 2026-03-29 in Europe/Rome) is moved by Date to
   * the next valid instant: the PlainDateTime itself keeps the chosen value.
   */
  toDate() {
    const date = this.#date.toDate()
    date.setHours(this.#time.hour, this.#time.minute, this.#time.second, 0)
    return date
  }
}

function isoDayOfWeek(dayNumber) {
  // 1970-01-01 (day 0) was a Thursday, ISO day 4.
  return (((dayNumber + 3) % 7) + 7) % 7 + 1
}

function isoWeek(dayNumber) {
  const thursday = dayNumber - isoDayOfWeek(dayNumber) + 4
  const [year] = fromDayNumber(thursday)
  return { year, week: Math.floor((thursday - toDayNumber(year, 1, 1)) / 7) + 1 }
}

function weeksInISOYear(year) {
  // December 28 always falls in the last ISO week of its year.
  return isoWeek(toDayNumber(year, 12, 28)).week
}
