// Display formats with PHP-style tokens (#10). One engine formats and parses the text of
// the fields from plain values (PlainDate, PlainTime, PlainDateTime): no Date and no
// browser time zone are involved, so the text is always the chosen wall-clock value.
// Intl is used only for month names. Parsing is strict: the whole text must match the
// pattern, digits included; month names are the only case-insensitive part.
import { PlainDate, PlainDateTime, PlainTime } from './plain-date.js'

// Token → [component, regex source]. Two-digit tokens require exactly two digits.
const TOKENS = {
  d: ['day', '\\d{2}'],
  j: ['day', '\\d{1,2}'],
  m: ['month', '\\d{2}'],
  n: ['month', '\\d{1,2}'],
  M: ['month', null],
  F: ['month', null],
  Y: ['year', '\\d{4}'],
  H: ['hour', '\\d{2}'],
  G: ['hour', '\\d{1,2}'],
  h: ['hour12', '\\d{2}'],
  g: ['hour12', '\\d{1,2}'],
  A: ['meridiem', null],
  a: ['meridiem', null],
  i: ['minute', '\\d{2}'],
  s: ['second', '\\d{2}'],
  W: ['week', '\\d{2}'],
  o: ['weekYear', '\\d{4}'],
  // Extension (no PHP equivalent): quarter number 1–4.
  q: ['quarter', '[1-4]']
}

const escapeRegex = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const pad = (value, length = 2) => String(value).padStart(length, '0')
const cache = new Map()

const tokenize = pattern => {
  const parts = []
  for (let index = 0; index < pattern.length; index++) {
    const character = pattern[index]
    if (character === '\\') {
      index++
      if (index >= pattern.length) {
        throw new RangeError(`Invalid format "${pattern}": it ends with an escape character.`)
      }
      parts.push({ literal: pattern[index] })
    } else if (character in TOKENS) {
      parts.push({ token: character })
    } else if (/[a-z]/i.test(character)) {
      throw new RangeError(`Unknown token "${character}" in format "${pattern}"; escape literal letters with a backslash.`)
    } else {
      parts.push({ literal: character })
    }
  }
  return parts
}

/**
 * Validates a pattern and describes it. `kind` is the value it represents:
 * 'date', 'datetime', 'time', 'month', 'year', 'week' or 'quarter'.
 * Throws RangeError for unknown tokens, repeated components or incomplete values.
 */
export const compileFormat = pattern => {
  if (typeof pattern !== 'string' || pattern === '') {
    throw new RangeError('A format must be a non-empty string.')
  }
  if (cache.has(pattern)) {
    return cache.get(pattern)
  }
  const parts = tokenize(pattern)
  const components = new Set()
  for (const { token } of parts.filter(part => part.token)) {
    const [component] = TOKENS[token]
    if (components.has(component)) {
      throw new RangeError(`Format "${pattern}" repeats the ${component}.`)
    }
    components.add(component)
  }
  const has = component => components.has(component)
  if (has('hour') && (has('hour12') || has('meridiem'))) {
    throw new RangeError(`Format "${pattern}" mixes 24-hour and 12-hour tokens.`)
  }
  if (has('hour12') !== has('meridiem')) {
    throw new RangeError(`Format "${pattern}" needs both a 12-hour token (h/g) and A or a.`)
  }
  if ((has('minute') || has('second')) && !has('hour') && !has('hour12')) {
    throw new RangeError(`Format "${pattern}" has minutes or seconds without the hour.`)
  }
  if (has('second') && !has('minute')) {
    throw new RangeError(`Format "${pattern}" has seconds without minutes.`)
  }
  const time = has('hour') || has('hour12')
  const kind = has('day') && has('month') && has('year') ? (time ? 'datetime' : 'date') :
    has('week') && has('weekYear') && components.size === 2 ? 'week' :
      has('quarter') && has('year') && components.size === 2 ? 'quarter' :
        has('month') && has('year') && components.size === 2 ? 'month' :
          has('year') && components.size === 1 ? 'year' :
            time && [...components].every(component => ['hour', 'hour12', 'meridiem', 'minute', 'second'].includes(component)) ? 'time' :
              null
  if (!kind) {
    throw new RangeError(`Format "${pattern}" does not describe a complete date, time or period.`)
  }
  const compiled = { pattern, parts, kind, components }
  cache.set(pattern, compiled)
  return compiled
}

/** Month names for a locale without a trailing dot ("dic.", "Dec." → "dic", "Dec"). */
export const getMonthNames = (locale, style) => {
  const key = `${locale}|${style}`
  if (!cache.has(key)) {
    const formatter = new Intl.DateTimeFormat(locale, { month: style === 'M' ? 'short' : 'long', timeZone: 'UTC' })
    cache.set(key, Array.from({ length: 12 }, (_, month) => formatter.format(Date.UTC(2000, month, 15)).replace(/\.$/u, '')))
  }
  return cache.get(key)
}

const hour12 = hour => (hour % 12) || 12

/**
 * Formats a PlainDate, PlainTime or PlainDateTime with a pattern. Period patterns use
 * the period that contains the date (for example its ISO week or quarter).
 */
export const formatValue = (value, pattern, locale) => {
  const { parts } = compileFormat(pattern)
  const date = value instanceof PlainTime ? null : PlainDate.from(value)
  const time = value instanceof PlainDate ? new PlainTime() : PlainTime.from(value)
  return parts.map(({ literal, token }) => {
    if (literal !== undefined) {
      return literal
    }
    switch (token) {
      case 'd': { return pad(date.day) }
      case 'j': { return String(date.day) }
      case 'm': { return pad(date.month) }
      case 'n': { return String(date.month) }
      case 'M':
      case 'F': { return getMonthNames(locale, token)[date.month - 1] }
      case 'Y': { return pad(date.year, 4) }
      case 'H': { return pad(time.hour) }
      case 'G': { return String(time.hour) }
      case 'h': { return pad(hour12(time.hour)) }
      case 'g': { return String(hour12(time.hour)) }
      case 'A': { return time.hour < 12 ? 'AM' : 'PM' }
      case 'a': { return time.hour < 12 ? 'am' : 'pm' }
      case 'i': { return pad(time.minute) }
      case 's': { return pad(time.second) }
      case 'W': { return pad(date.weekOfYear) }
      case 'o': { return pad(date.yearOfWeek, 4) }
      case 'q': { return String(date.quarter) }
      default: { throw new RangeError(`Unknown token "${token}".`) }
    }
  }).join('')
}

/**
 * Parses text written exactly in the pattern. Returns a PlainDate (dates and the first
 * day of a period), a PlainDateTime or a PlainTime; null when the text does not match
 * or describes an impossible value (31/02/2026, 24:00).
 */
export const parseValue = (text, pattern, locale) => {
  if (typeof text !== 'string') {
    return null
  }
  const { parts, kind } = compileFormat(pattern)
  const groups = []
  const source = parts.map(({ literal, token }) => {
    if (literal !== undefined) {
      return escapeRegex(literal)
    }
    groups.push(token)
    if (token === 'M' || token === 'F') {
      return `(${[...getMonthNames(locale, token)].sort((a, b) => b.length - a.length).map(escapeRegex).join('|')})`
    }
    if (token === 'A' || token === 'a') {
      return '(am|pm)'
    }
    return `(${TOKENS[token][1]})`
  }).join('')
  const match = new RegExp(`^${source}$`, 'iu').exec(text.trim())
  if (!match) {
    return null
  }
  const fields = {}
  for (const [index, token] of groups.entries()) {
    const raw = match[index + 1]
    if (token === 'M' || token === 'F') {
      const names = getMonthNames(locale, token).map(name => name.toLocaleLowerCase(locale))
      fields.month = names.indexOf(raw.toLocaleLowerCase(locale)) + 1
    } else if (token === 'A' || token === 'a') {
      fields.meridiem = raw.toLowerCase()
    } else {
      fields[TOKENS[token][0]] = Number(raw)
    }
  }
  if (fields.hour12 !== undefined) {
    if (fields.hour12 < 1 || fields.hour12 > 12) {
      return null
    }
    fields.hour = (fields.hour12 % 12) + (fields.meridiem === 'pm' ? 12 : 0)
  }
  const time = { hour: fields.hour ?? 0, minute: fields.minute ?? 0, second: fields.second ?? 0 }
  switch (kind) {
    case 'date': { return PlainDate.tryFrom(fields) }
    case 'datetime': { return PlainDateTime.tryFrom({ ...fields, ...time }) }
    case 'time': { return PlainTime.tryFrom(time) }
    case 'month': { return PlainDate.tryFrom({ year: fields.year, month: fields.month, day: 1 }) }
    case 'year': { return PlainDate.tryFrom({ year: fields.year, month: 1, day: 1 }) }
    case 'week': { return PlainDate.fromISOWeek(fields.weekYear, fields.week) }
    case 'quarter': { return PlainDate.tryFrom({ year: fields.year, month: ((fields.quarter - 1) * 3) + 1, day: 1 }) }
    default: { return null }
  }
}

/**
 * Public formatting (#24). The value is read as the kind the pattern describes: a
 * PlainDate (also for periods), a PlainDateTime or a PlainTime, from a plain value, its
 * fields, its technical string or a Date (local getters). Throws RangeError for a value
 * of another kind or an invalid pattern.
 */
export const format = (value, pattern, locale = 'default') => {
  const { kind } = compileFormat(pattern)
  const plain = kind === 'time' ? PlainTime.from(value) : kind === 'datetime' ? PlainDateTime.from(value) : PlainDate.from(value)
  return formatValue(plain, pattern, locale)
}

/**
 * Public parsing (#24): the same rules as the fields. Returns a PlainDate, a
 * PlainDateTime or a PlainTime, or null for text that does not match the pattern.
 */
export const parse = (text, pattern, locale = 'default') => parseValue(text, pattern, locale)

/**
 * Default display formats from a fixed table (#10, #14): Italian uses d/m/Y and H:i,
 * en-US m/d/Y and h:i A, every other locale Y-m-d and H:i:s.
 */
export const getDefaultFormat = (locale, { time = false } = {}) => {
  const resolved = new Intl.DateTimeFormat(locale).resolvedOptions().locale
  const language = resolved.split('-')[0]
  const date = language === 'it' ? 'd/m/Y' : resolved === 'en-US' ? 'm/d/Y' : 'Y-m-d'
  return time ? `${date} ${getDefaultTimeFormat(locale)}` : date
}

/** Default time format (#14): H:i in Italian, h:i A in en-US, H:i:s elsewhere. */
export const getDefaultTimeFormat = locale => {
  const resolved = new Intl.DateTimeFormat(locale).resolvedOptions().locale
  return resolved.split('-')[0] === 'it' ? 'H:i' : resolved === 'en-US' ? 'h:i A' : 'H:i:s'
}

/**
 * The time columns a format shows (#14): 12- or 24-hour clock, minutes and seconds, and
 * how hour and meridiem labels are written. Works for time and date-with-time formats.
 */
export const getTimeLayout = pattern => {
  const { parts, components } = compileFormat(pattern)
  const token = name => parts.find(part => part.token && TOKENS[part.token][0] === name)?.token ?? null
  return {
    hour12: components.has('hour12'),
    minutes: components.has('minute'),
    seconds: components.has('second'),
    hourToken: token('hour12') ?? token('hour'),
    meridiemToken: token('meridiem')
  }
}

/** A time format with the columns of a layout, for the time pickers of a date picker. */
export const getTimeFormatOfLayout = layout =>
  `${layout.hourToken}${layout.minutes ? ':i' : ''}${layout.seconds ? ':s' : ''}${layout.hour12 ? ` ${layout.meridiemToken}` : ''}`
