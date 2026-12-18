import { describe, expect, it, vi } from 'vitest'
import { DatePicker, DateRangePicker } from '../../js/index.esm.js'
import Calendar from '../../js/src/calendar.js'
import { PlainDate, PlainDateTime, PlainTime } from '../../js/src/util/plain-date.js'

// The value logic of the date pickers and of the calendar on PlainDate (#29), without a
// DOM: the browser suites cover views, sessions and forms.
const create = (Component, config = {}, adopted = []) => {
  const instance = Object.create(Component.prototype)
  instance._adopted = adopted
  instance._config = instance._validateConfig({ ...Component.Default, locale: 'it-IT', ...config })
  return instance
}
const day = text => PlainDate.from(text)

describe('DateRangePicker values', () => {
  it('reads and writes the field text of days, periods and dates with time', () => {
    const days = create(DateRangePicker, { format: 'd/m/Y' })
    expect(String(days._parseDate('23/10/2026'))).toBe('2026-10-23')
    expect([days._parseDate('2026-10-23'), days._parseDate('  ')]).toEqual([null, null])
    expect(days._formatDate(day('2026-10-23'))).toBe('23/10/2026')
    expect(days._formatDate('2026-10-24')).toBe('24/10/2026')
    expect(days._formatDate(null)).toBe('')
    expect(days._getFormat()).toBe('d/m/Y')
    const weeks = create(DateRangePicker, { selectionType: 'week', format: '\\WW o' })
    expect(String(weeks._parseDate('W53 2026'))).toBe('2026-12-28')
    expect(weeks._formatDate(day('2027-01-01'))).toBe('W53 2026')
    const clock = create(DateRangePicker, { format: 'd/m/Y H:i' })
    expect(String(clock._parseDate('23/10/2026 09:30', PlainDateTime.from('2026-10-23 08:00:45')))).toBe('2026-10-23 09:30:45')
    expect(clock._formatExample()).toBe('23/11/2006 17:45')
  })

  it('chooses the time of a calendar day: the chosen time, defaultTime, the limits, then the first offered time', () => {
    const picker = create(DateRangePicker, { format: 'd/m/Y H:i', defaultTime: '09:30:00', hours: [8, 9, 10, 18],
      minDate: '2026-10-23 10:00:00', maxDate: '2026-10-30 08:15:00', range: true })
    Object.assign(picker, { _startDate: null, _endDate: null })
    expect(String(picker._dateTimeForDay(day('2026-10-24'), true))).toBe('2026-10-24 09:30:00')
    expect(String(picker._dateTimeForDay(day('2026-10-23'), true))).toBe('2026-10-23 10:00:00')
    expect(String(picker._dateTimeForDay(day('2026-10-30'), true))).toBe('2026-10-30 08:15:00')
    picker._startDate = PlainDateTime.from('2026-10-25 18:00:00')
    // The end takes the time of the start, and the range order is kept on the same day.
    expect(String(picker._dateTimeForDay(day('2026-10-26'), false))).toBe('2026-10-26 18:00:00')
    picker._endDate = PlainDateTime.from('2026-10-27 08:00:00')
    expect(String(picker._dateTimeForDay(day('2026-10-25'), false, false))).toBe('2026-10-25 08:00:00')
    expect(picker._dateTimeForDay(day('2026-10-31'), true, false)).toBeNull()
    expect(picker._preview(day('2026-10-28'), true)).toEqual(PlainDateTime.from('2026-10-28 18:00:00'))
    expect(create(DateRangePicker, { format: 'd/m/Y' })._preview(day('2026-10-28'), true)).toEqual(day('2026-10-28'))
  })

  it('reads the server values of adopted inputs and derives the options from their attributes', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const input = (value, attributes) => ({ input: { value }, attributes: Object.entries(attributes), marker: null })
    const adopted = [input('01/12/2026', { name: 'dal', id: 'from', required: '' }), input('31/12/2026', { name: 'al', placeholder: 'Fine' })]
    const picker = create(DateRangePicker, { format: 'd/m/Y' }, adopted)
    picker._resetValue = { start: null, end: null }
    expect(picker._inputDefaults()).toMatchObject({ startName: 'dal', startInputId: 'from', endName: 'al', placeholder: [null, 'Fine'], required: true, disabled: false })
    expect(picker._readPrefill()).toMatchObject({ start: day('2026-12-01'), end: day('2026-12-31'), invalid: false })
    adopted[0].input.value = '31/02/2026'
    expect(picker._readPrefill()).toMatchObject({ start: null, end: null, invalid: true })
    expect(warn).toHaveBeenCalledTimes(1)
    warn.mockRestore()
    const single = create(DatePicker, { format: 'd/m/Y' }, [input('', { 'aria-label': 'Giorno' })])
    expect(single._inputDefaults()).toMatchObject({ ariaLabel: 'Giorno', required: false })
    expect(create(DateRangePicker)._inputDefaults()).toEqual({})
  })

  it('names, labels and configures the embedded clocks and the calendar', () => {
    const picker = create(DateRangePicker, { format: 'datetime', range: true, startDate: '2026-10-23 09:30:00', endDate: '2026-10-24 18:00:00' })
    Object.assign(picker, { _startDate: picker._config.startDate, _endDate: picker._config.endDate, _adopted: [], _element: { id: 'turni' } })
    expect([picker._inputLabelKey(0), picker._inputLabelKey(1), picker._dialogLabelKey(), picker._getPlaceholder()]).toEqual(['startDate', 'endDate', 'openRange', ['Data iniziale', 'Data finale']])
    const clock = picker._getTimePickerConfig(false)
    expect([String(clock.time), clock.format, clock._isTimeAllowed(new PlainTime(8, 0)), clock._isTimeAllowed(new PlainTime(19, 0))]).toEqual(['18:00:00', 'H:i', true, true])
    expect(picker._getTimePickerConfig(true)._isTimeAllowed(new PlainTime(19, 0))).toBe(true)
    picker._endDate = PlainDateTime.from('2026-10-23 12:00:00')
    expect(picker._getTimePickerConfig(true)._isTimeAllowed(new PlainTime(13, 0))).toBe(false)
    expect(picker._hasFooter()).toBe(true)
    expect(create(DatePicker)._inputLabelKey(0)).toBe('date')
    expect(String(create(DateRangePicker)._today())).toBe(String(PlainDate.from(new Date())))
    expect(create(DateRangePicker, { minDate: '2999-01-01' })._today()).toBeNull()
  })

  it('passes days to the calendar and describes the selection in the events', () => {
    const picker = create(DateRangePicker, { format: 'datetime', range: true, minDate: '2026-10-01 08:00:00', startDate: '2026-10-23 09:30:00', endDate: '2026-10-24 18:00:00' })
    Object.assign(picker, { _startDate: picker._config.startDate, _endDate: picker._config.endDate, _calendarDate: day('2026-10-01'), _mobile: true, _selectEndDate: false })
    const config = picker._getCalendarConfig()
    expect([String(config.startDate), String(config.endDate), String(config.minDate), config.calendars, config._isDayAllowed(day('2026-10-20')), config._isDayAllowed(day('2026-09-30'))])
      .toEqual(['2026-10-23', '2026-10-24', '2026-10-01', 1, true, false])
    const payload = picker._selectionPayload()
    expect([payload.start.technicalValue, payload.end.value, payload.startDate.getHours(), String(payload.end.plain)]).toEqual(['2026-10-23 09:30:00', '24/10/2026 18:00', 9, '2026-10-24 18:00:00'])
    const weeks = create(DatePicker, { selectionType: 'week', date: '2026-W43' })
    Object.assign(weeks, { _startDate: weeks._config.date, _endDate: null })
    expect(weeks._selectionPayload()).toMatchObject({ date: '2026-W43', value: '2026-W43', technicalValue: '2026-W43' })
    weeks._resetValue = { start: day('2026-10-19'), end: null }
    expect(weeks._validateReset().map(String)).toEqual(['2026-10-19', 'null'])
    expect(picker._getCalendarConfig()._isDayAllowed).toBeTypeOf('function')
    expect(create(DateRangePicker)._getCalendarConfig.call(Object.assign(create(DateRangePicker), { _calendarDate: null, _startDate: null, _endDate: null, _mobile: false }))._isDayAllowed).toBeNull()
  })
})

describe('Calendar cells', () => {
  const calendar = config => {
    const instance = create(Calendar, config)
    instance._initializeDates()
    instance._initializeView()
    return instance
  }

  it('marks days, ranges, hover, limits and today on PlainDate values', () => {
    const range = calendar({ range: true, startDate: '2026-10-20', endDate: '2026-10-25', minDate: '2026-10-02', disabledDates: ['2026-10-27'] })
    expect(range._view).toBe('days')
    expect(range._cellDayAttributes(day('2026-10-27'), 'current')).toMatchObject({ tabIndex: -1, meta: { isDisabled: true, isInRange: false } })
    expect(range._cellDayAttributes(day('2026-10-22'), 'current')).toMatchObject({ tabIndex: 0, meta: { isDisabled: false, isInRange: true } })
    expect(range._cellDayAttributes(day('2026-10-20'), 'current')).toMatchObject({ ariaSelected: true, ariaLabel: '20/10/2026' })
    expect(range._cellDayAttributes(day('2026-10-01'), 'current').meta.isDisabled).toBe(true)
    expect(range._cellDayAttributes(day('2026-09-30'), 'previous').className).toContain('tick-tock-previous')
    Object.assign(range, { _hoverDate: day('2026-10-28'), _selectEndDate: true })
    expect(range._cellDayAttributes(day('2026-10-27'), 'current').className).toContain('tick-tock-range-hover')
    expect(range._cellDayAttributes(PlainDate.from(new Date()), 'current').ariaCurrent).toBe(true)
    expect(range._classNames({ selected: true, 'tick-tock-x': true, no: false })).toBe('tick-tock-selected tick-tock-x')
  })

  it('marks weeks, months, quarters and years and positions the view on the selection', () => {
    const weeks = calendar({ selectionType: 'week', range: true, startDate: '2026-W43', endDate: '2026-W45', disabledDates: [['2026-11-09', '2026-11-15']] })
    expect(String(weeks._calendarDate)).toBe('2026-10-19')
    expect(weeks._rowWeekAttributes(day('2026-10-26'))).toMatchObject({ tabIndex: 0, className: expect.stringContaining('tick-tock-range') })
    expect(weeks._rowWeekAttributes(day('2026-11-09')).tabIndex).toBe(-1)
    expect(weeks._cellDayAttributes(day('2026-10-21'), 'current')).toMatchObject({ tabIndex: -1, ariaSelected: false })
    expect(calendar({})._rowWeekAttributes(day('2026-10-19')).tabIndex).toBe(-1)
    const months = calendar({ selectionType: 'month', startDate: '2026-10', maxDate: '2026-11' })
    expect(months._view).toBe('months')
    expect(months._cellPeriodAttributes(day('2026-10-01'), 'month')).toMatchObject({ ariaSelected: true, tabIndex: 0 })
    expect(months._cellPeriodAttributes(day('2026-12-01'), 'month').meta.isDisabled).toBe(true)
    expect(String(months._config.maxDate)).toBe('2026-11-30')
    expect(calendar({ selectionType: 'quarter' })._view).toBe('quarters')
    expect(calendar({ selectionType: 'year', startDate: '2026' })._cellPeriodAttributes(day('2026-01-01'), 'year').ariaSelected).toBe(true)
    expect(String(calendar({})._calendarDate)).toBe(String(PlainDate.from(new Date())))
  })
})
