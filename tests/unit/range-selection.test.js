import { afterEach, describe, expect, it, vi } from 'vitest'
import { DatePicker, DateRangePicker, TimeRangePicker } from '../../js/index.esm.js'
import Calendar from '../../js/src/calendar.js'
import { formatDuration } from '../../js/src/util/labels.js'
import { PlainDate, PlainTime } from '../../js/src/util/plain-date.js'
import { isRangeReversed, isRangeTooLong, isRangeValueAllowed, normalizeCalendarConfig, rangeEndLimit } from '../../js/src/util/value-validation.js'

// Range selection rules (#21) without a DOM: the browser suite range-selection.spec.js
// covers clicks, hover, presets and messages in the three time zones.
const config = overrides => normalizeCalendarConfig({
  selectionType: 'day', firstDayOfWeek: 1, locale: 'it-IT', format: null, range: true,
  calendarDate: null, startDate: null, endDate: null, minDate: null, maxDate: null,
  disabledDates: null, ranges: {}, hours: null, minutes: null, seconds: null, ...overrides
})
const day = text => PlainDate.from(text)
const create = (Component, options = {}) => {
  const instance = Object.create(Component.prototype)
  instance._adopted = []
  instance._config = instance._validateConfig({ ...Component.Default, locale: 'it-IT', ...options })
  return instance
}

afterEach(() => {
  vi.useRealTimers()
})

describe('maxRange of the date pickers', () => {
  it.each([
    ['day', 7, '2026-12-01', '2026-12-07', '2026-12-08'],
    ['week', 2, '2026-11-09', '2026-11-16', '2026-11-23'],
    ['month', 3, '2026-01-01', '2026-03-01', '2026-04-01'],
    ['quarter', 2, '2026-10-01', '2027-01-01', '2027-04-01'],
    ['year', 2, '2026-01-01', '2027-01-01', '2028-01-01']
  ])('counts %s periods with both endpoints included', (selectionType, maxRange, start, last, beyond) => {
    const options = config({ selectionType, maxRange })
    expect(isRangeValueAllowed(day(start), day(last), options)).toBe(true)
    expect(isRangeValueAllowed(day(start), day(beyond), options)).toBe(false)
    expect(isRangeTooLong(day(start), day(beyond), options)).toBe(true)
    expect(String(rangeEndLimit(day(start), options, day('2030-01-01')))).toBe(last)
  })

  it('counts only the days with a time, and nothing without maxRange or for a single picker', () => {
    const options = config({ format: 'datetime', maxRange: 1 })
    const at = text => options.startDate === null && normalizeCalendarConfig({ ...options, format: 'datetime', startDate: text }).startDate
    expect(isRangeValueAllowed(at('2026-12-01 08:00:00'), at('2026-12-01 23:00:00'), options)).toBe(true)
    expect(isRangeValueAllowed(at('2026-12-01 08:00:00'), at('2026-12-02 07:00:00'), options)).toBe(false)
    expect(isRangeValueAllowed(day('2026-01-01'), day('2036-12-31'), config({}))).toBe(true)
    expect(isRangeTooLong(day('2026-01-01'), day('2036-12-31'), config({ range: false, maxRange: 1 }))).toBe(false)
    expect(isRangeTooLong(day('2026-01-02'), day('2026-01-01'), config({ maxRange: 1 }))).toBe(false)
    expect(rangeEndLimit(null, config({ maxRange: 1 }), day('2030-01-01'))).toBeNull()
    expect(rangeEndLimit(day('2026-01-01'), config({}), day('2030-01-01'))).toBeNull()
  })

  it('reports the order only when both endpoints are allowed on their own (GH-14)', () => {
    const options = config({ minDate: '2026-01-05', disabledDates: ['2026-01-10'], maxRange: 3 })
    expect(isRangeReversed(day('2026-01-20'), day('2026-01-12'), options)).toBe(true)
    // A disabled day between the endpoints does not hide the order.
    expect(isRangeReversed(day('2026-01-20'), day('2026-01-08'), options)).toBe(true)
    for (const [start, end] of [['2026-01-20', '2026-01-04'], ['2026-01-20', '2026-01-10'], ['2026-01-12', '2026-01-12'], ['2026-01-12', '2026-01-20']]) {
      expect(isRangeReversed(day(start), day(end), options)).toBe(false)
    }
    expect(isRangeReversed(day('2026-01-20'), null, options)).toBe(false)
    expect(isRangeReversed(day('2026-01-20'), day('2026-01-12'), config({ range: false }))).toBe(false)
  })

  it.each([0, -1, 1.5, '7'])('rejects maxRange %j with a TypeError', maxRange => {
    expect(() => config({ maxRange })).toThrow(TypeError)
  })

  it('rejects a configured range longer than maxRange', () => {
    expect(() => config({ maxRange: 7, startDate: '2026-12-01', endDate: '2026-12-08' })).toThrow(RangeError)
  })
})

describe('disabled days inside a range', () => {
  it('stops the end before the first unavailable period after the start, unless allowDisabledInRange', () => {
    const strict = config({ disabledDates: ['2026-11-10'] })
    expect(String(rangeEndLimit(day('2026-11-02'), strict, day('2026-12-31')))).toBe('2026-11-09')
    expect(isRangeValueAllowed(day('2026-11-02'), day('2026-11-15'), strict)).toBe(false)
    const loose = config({ disabledDates: ['2026-11-10'], allowDisabledInRange: true })
    expect(rangeEndLimit(day('2026-11-02'), loose, day('2026-12-31'))).toBeNull()
    expect(isRangeValueAllowed(day('2026-11-02'), day('2026-11-15'), loose)).toBe(true)
    expect(isRangeValueAllowed(day('2026-11-02'), day('2026-11-10'), loose)).toBe(false)
    // The nearer of the two limits wins.
    expect(String(rangeEndLimit(day('2026-11-02'), config({ disabledDates: ['2026-11-10'], maxRange: 3 }), day('2026-12-31')))).toBe('2026-11-04')
    expect(String(rangeEndLimit(day('2026-01-01'), config({ selectionType: 'month', disabledDates: [['2026-03-01', '2026-03-31']] }), day('2027-01-01')))).toBe('2026-02-01')
  })
})

describe('presets', () => {
  it('keeps functions and ordered pairs, and rejects malformed or reversed pairs', () => {
    const last7 = today => [today.add({ days: -6 }), today]
    const options = config({ ranges: { last7, out: ['2020-01-01', '2020-01-31'] } })
    expect(options.ranges.last7).toBe(last7)
    expect(options.ranges.out.map(String)).toEqual(['2020-01-01', '2020-01-31'])
    for (const ranges of [{ one: ['2026-01-01'] }, { reversed: ['2026-01-31', '2026-01-01'] }, { text: 'today' }]) {
      expect(() => config({ ranges }), JSON.stringify(ranges)).toThrow(RangeError)
    }
    const withTime = config({ format: 'datetime', ranges: { day: [day('2026-10-01'), day('2026-10-02')] } })
    expect(withTime.ranges.day[0]).toBeInstanceOf(PlainDate)
  })

  it('computes "Ultimi 7 giorni" from today and disables what falls outside the constraints', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 11, 15, 10, 0))
    const ranges = {
      'Ultimi 7 giorni': today => [today.add({ days: -6 }), today],
      Futuro: today => [today, today.add({ days: 30 })],
      Vuoto: () => [null, null],
      Errato: () => 'oggi'
    }
    const picker = create(DateRangePicker, { ranges, maxRange: 10, maxDate: '2026-12-31', format: 'd/m/Y' })
    Object.assign(picker, { _presets: new Map(), _presetButtons: new Map(), _startDate: null, _endDate: null })
    picker._resolvePresets()
    expect(picker._presets.get('Ultimi 7 giorni').map(String)).toEqual(['2026-12-09', '2026-12-15'])
    expect(picker._presets.get('Ultimi 7 giorni').map(value => picker._formatDate(value))).toEqual(['09/12/2026', '15/12/2026'])
    expect([picker._presets.get('Futuro'), picker._presets.get('Vuoto'), picker._presets.get('Errato')]).toEqual([null, null, null])
    const single = create(DatePicker, { ranges })
    expect(single._presetValues(ranges['Ultimi 7 giorni'](day('2026-12-15'))).map(String)).toEqual(['2026-12-09', 'null'])
  })

  it('gives a day without time the whole day in a picker with a time', () => {
    const picker = create(DateRangePicker, { format: 'datetime', hours: [8, 9, 17, 18], minutes: [0, 30], minDate: '2026-12-01 08:30:00' })
    expect(picker._presetValues([day('2026-12-01'), day('2026-12-02')]).map(String)).toEqual(['2026-12-01 08:30:00', '2026-12-02 18:30:00'])
    expect(picker._presetValues([day('2026-11-30'), day('2026-12-02')])).toBeNull()
  })

  it('writes the maximum in words in the message', () => {
    const picker = create(DateRangePicker, { selectionType: 'quarter', maxRange: 2 })
    expect(picker._rangeTooLongMessage()).toBe('L’intervallo può durare al massimo 6 mesi.')
    expect(formatDuration('en-US', [['hour', 8], ['minute', 30], ['second', 0]])).toBe('8 hours and 30 minutes')
  })
})

describe('TimeRangePicker maxRange', () => {
  it('measures from the start to the end, on the next day with allowOvernight', () => {
    const range = create(TimeRangePicker, { format: 'H:i', maxRange: '08:00:00' })
    const time = text => PlainTime.from(text)
    expect(range._isRangeAllowed(time('09:00:00'), time('17:00:00'))).toBe(true)
    expect(range._isRangeAllowed(time('09:00:00'), time('17:30:00'))).toBe(false)
    const overnight = create(TimeRangePicker, { format: 'H:i', maxRange: '08:00:00', allowOvernight: true })
    expect(overnight._isRangeAllowed(time('22:00:00'), time('06:00:00'))).toBe(true)
    expect(overnight._isRangeAllowed(time('22:00:00'), time('07:00:00'))).toBe(false)
    expect(create(TimeRangePicker, { format: 'H:i' })._isRangeAllowed(time('00:00:00'), time('23:59:00'))).toBe(true)
  })

  it.each(['00:00:00', '8:00', 'otto', 8])('rejects maxRange %j with a TypeError', maxRange => {
    expect(() => create(TimeRangePicker, { maxRange })).toThrow(TypeError)
  })
})

describe('Calendar range selection', () => {
  const calendar = options => {
    const instance = create(Calendar, { range: true, ...options })
    instance._initializeDates()
    instance._initializeView()
    instance._element = new EventTarget()
    return instance
  }

  it('never empties the start: a refused end is ignored and a new start empties only the end', () => {
    const instance = calendar({ startDate: '2026-11-02', endDate: '2026-11-05', selectEndDate: true, disabledDates: ['2026-11-10'] })
    instance._selectDate(day('2026-11-12'))
    expect([String(instance._startDate), String(instance._endDate), instance._selectEndDate]).toEqual(['2026-11-02', '2026-11-05', true])
    expect(instance._isBeyondRangeLimit(day('2026-11-12'))).toBe(true)
    instance._selectDate(day('2026-11-01'))
    expect([String(instance._startDate), instance._endDate, instance._selectEndDate]).toEqual(['2026-11-01', null, true])
  })
})
