import { describe, expect, it } from 'vitest'
import { DatePicker, DateRangePicker, TimePicker, TimeRangePicker } from '../../js/index.esm.js'
import { PlainDate, PlainTime } from '../../js/src/util/plain-date.js'

// Reasons of getValidity() without a DOM (GH-15): the browser suite validity.spec.js covers
// typing, selection, updates and the validityChange event.
const create = (Component, options, fields) => {
  const instance = Object.create(Component.prototype)
  instance._adopted = []
  instance._element = {}
  instance._config = instance._validateConfig({ ...Component.Default, locale: 'en-GB', ...options })
  return Object.assign(instance, fields)
}
const single = (text, options, date = null) => create(DatePicker, { format: 'd/m/Y', ...options },
  { _startInput: { value: text }, _startDate: date, _endDate: null })
const range = (start, end, options) => create(DateRangePicker, { format: 'd/m/Y', ...options },
  { _startInput: { value: start }, _endInput: { value: end }, _startDate: null, _endDate: null })
const time = (text, options, value = null) => create(TimePicker, { format: 'H:i', ...options }, { _input: { value: text }, _time: value })
const times = (start, end, options) => create(TimeRangePicker, { format: 'H:i', ...options },
  { _startInput: { value: start }, _endInput: { value: end }, _startTime: null, _endTime: null })
const valid = { valid: true, reason: null, message: '' }
const invalid = (reason, message) => ({ valid: false, reason, message })

describe('getValidity (GH-15)', () => {
  it('describes a single date', () => {
    expect(single('').getValidity()).toEqual({ ...valid, pending: false })
    expect(single('31/02/2026').getValidity()).toEqual({ ...invalid('unreadable', 'Enter a valid date, for example 23/11/2006.'), pending: false })
    expect(single('01/03/2026', { maxDate: '2026-02-28' }).getValidity()).toEqual({ ...invalid('unavailable', 'The date or the range is not available.'), pending: false })
    expect(single('', { required: true }).getValidity()).toEqual({ ...invalid('required', 'Select a date.'), pending: false })
    expect(single('x', { disabled: true }).getValidity()).toEqual({ ...valid, pending: false })
  })

  it('tells an accepted text that is not the value yet', () => {
    expect(single('01/03/2026').getValidity()).toEqual({ ...valid, pending: true })
    expect(single('01/03/2026', {}, PlainDate.from('2026-03-01')).getValidity()).toEqual({ ...valid, pending: false })
    expect(time('09:30').getValidity()).toEqual({ ...valid, pending: true })
    expect(time('09:30', {}, PlainTime.from('09:30:00')).getValidity()).toEqual({ ...valid, pending: false })
  })

  it.each([
    ['01/03/2026', '05/03/2026', {}, null, null],
    ['x', '05/03/2026', {}, 'unreadable', null],
    ['01/03/2026', 'x', {}, null, 'unreadable'],
    ['01/03/2026', '', {}, null, 'incomplete'],
    ['', '05/03/2026', { required: true }, 'required', null],
    ['05/03/2026', '01/03/2026', {}, 'reversed', 'reversed'],
    ['01/03/2026', '05/03/2026', { maxRange: 2 }, 'tooLong', 'tooLong'],
    ['01/03/2026', '05/03/2026', { disabledDates: ['2026-03-05'] }, 'unavailable', 'unavailable']
  ])('names the endpoint of a date range: %s – %s %j', (start, end, options, startReason, endReason) => {
    const validity = range(start, end, options).getValidity()
    expect([validity.start.reason, validity.end.reason, validity.reason]).toEqual([startReason, endReason, startReason ?? endReason])
    expect(validity.valid).toBe(!validity.reason)
    expect(validity.message).toBe(validity.start.message || validity.end.message)
  })

  it.each([
    ['x', {}, 'unreadable'], ['09:10', { minutes: [0, 30] }, 'unavailable'], ['', { required: true }, 'required'], ['', {}, null]
  ])('describes a time: %j %j', (text, options, reason) => {
    expect(time(text, options).getValidity().reason).toBe(reason)
  })

  it.each([
    ['10:00', '09:00', {}, 'reversed', 'reversed'],
    ['10:00', '09:00', { allowOvernight: true }, null, null],
    ['10:00', '19:00', { maxRange: '08:00:00' }, 'tooLong', 'tooLong'],
    ['10:00', '', {}, null, 'incomplete'],
    ['10:00', '25:00', {}, null, 'unreadable']
  ])('names the endpoint of a time range: %s – %s %j', (start, end, options, startReason, endReason) => {
    const validity = times(start, end, options).getValidity()
    expect([validity.start.reason, validity.end.reason]).toEqual([startReason, endReason])
  })

  it('has nothing to validate without a field or after dispose', () => {
    expect(create(TimePicker, { type: 'inline', required: true }, { _input: null, _time: null }).getValidity()).toEqual({ ...valid, pending: false })
    expect(Object.assign(single('x'), { _element: null }).getValidity()).toBeNull()
  })
})
