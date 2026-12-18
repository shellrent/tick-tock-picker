import { describe, expect, it, vi } from 'vitest'
import { TimePicker, TimeRangePicker } from '../../js/index.esm.js'
import { PlainTime } from '../../js/src/util/plain-date.js'

// The value logic of the time pickers, without a DOM: the browser suites cover views,
// sessions and forms (tests/browser/time-range.spec.js).
const picker = (Component, config = {}, adopted = []) => {
  const instance = Object.create(Component.prototype)
  instance._adopted = adopted
  instance._config = instance._validateConfig({ ...Component.Default, locale: 'it-IT', ...config })
  return instance
}
const time = text => PlainTime.from(text)
const input = (value, attributes = {}) => ({ input: { value }, attributes: Object.entries(attributes), marker: null })

describe('TimeRangePicker values (#16)', () => {
  it('validates the configuration and keeps the end after the start without allowOvernight', () => {
    const range = picker(TimeRangePicker, { format: 'H:i', startTime: '08:00:00', endTime: '17:30:00' })
    expect([String(range._config.startTime), String(range._config.endTime)]).toEqual(['08:00:00', '17:30:00'])
    expect(range._isRangeAllowed(time('10:00:00'), time('09:00:00'))).toBe(false)
    expect(range._isRangeAllowed(time('10:00:00'), time('10:00:00'))).toBe(true)
    expect(range._isRangeAllowed(null, time('09:00:00'))).toBe(true)
    for (const config of [{ startTime: '10:00:00', endTime: '09:00:00' }, { startTime: '25:00:00' }, { format: 'd/m/Y' }, { variant: 'wheel' }, { minutes: [75] }]) {
      expect(() => picker(TimeRangePicker, config), JSON.stringify(config)).toThrow(RangeError)
    }
    expect(() => picker(TimeRangePicker, { startTime: 9 })).toThrow(RangeError)
  })

  it('puts an earlier end on the next day with allowOvernight and treats equal times as a null range', () => {
    const range = picker(TimeRangePicker, { format: 'H:i', allowOvernight: true, startTime: '22:00:00', endTime: '02:00:00' })
    Object.assign(range, { _startTime: range._config.startTime, _endTime: range._config.endTime })
    expect(range._isOvernight()).toBe(true)
    expect(range._selectionPayload()).toMatchObject({ start: { value: '22:00', technicalValue: '22:00:00' }, end: { value: '02:00' }, overnight: true })
    expect(range._selectionPayload().end.date.getHours()).toBe(2)
    Object.assign(range, { _startTime: time('08:00:00'), _endTime: time('08:00:00') })
    expect(range._isOvernight()).toBe(false)
    expect(range._captureSelection()).toEqual({ start: time('08:00:00'), end: time('08:00:00') })
    Object.assign(range, { _endTime: null })
    expect(range._selectionPayload().end).toEqual({ date: null, value: '', technicalValue: null, plain: null })
  })

  it('reads typed text only in the format and keeps the units hidden by it', () => {
    const range = picker(TimeRangePicker, { format: 'H.i' })
    expect(String(range._parseTime('08.30'))).toBe('08:30:00')
    expect(String(range._parseTime('08.30', time('07:00:45')))).toBe('08:30:45')
    expect(range._parseTime('08:30')).toBeNull()
    expect(range._parseTime('  ')).toBeNull()
    expect(range._formatTime(time('17:45:30'))).toBe('17.45')
    expect(range._formatExample()).toBe('17.45')
    expect(range._formatTime(null)).toBe('')
    expect(picker(TimeRangePicker, { locale: 'en-US' })._getFormat()).toBe('h:i A')
  })

  it('prefills from adopted inputs, warns about unreadable values and derives the options from their attributes', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const adopted = [input('08:15', { name: 'dalle', id: 'from', required: '' }), input('12:30', { name: 'alle', placeholder: 'Fine', readonly: '' })]
    const range = picker(TimeRangePicker, { format: 'H:i' }, adopted)
    range._resetValue = { start: null, end: null }
    expect(range._inputDefaults()).toEqual({
      startName: 'dalle', startInputId: 'from', ariaStartLabel: null, endName: 'alle', endInputId: null, ariaEndLabel: null,
      placeholder: [null, 'Fine'], ariaDescribedBy: null, disabled: false, inputReadOnly: true, required: true
    })
    const prefill = range._readPrefill()
    expect([String(prefill.start), String(prefill.end), prefill.invalid]).toEqual(['08:15:00', '12:30:00', false])
    adopted[1].input.value = '07:00'
    expect(range._readPrefill()).toMatchObject({ start: null, end: null, invalid: true })
    adopted[0].input.value = ''
    adopted[1].input.value = ''
    expect(range._readPrefill()).toBeNull()
    expect(warn).toHaveBeenCalledTimes(1)
    warn.mockRestore()
    expect(picker(TimeRangePicker)._inputDefaults()).toEqual({})
  })

  it('names, labels and configures the two clocks of the popup', () => {
    const range = picker(TimeRangePicker, { format: 'H:i', placeholder: 'Inizio', startName: 'dal', ariaSelectHoursLabel: 'Ore' })
    Object.assign(range, { _element: { id: 'turno' }, _startTime: time('10:00:00'), _endTime: null })
    expect(range._getPlaceholder()).toEqual(['Inizio', 'Ora finale'])
    expect([range._inputName(true), range._inputName(false)]).toEqual(['dal', 'time-range-picker-end-time-turno'])
    expect([range._inputLabelKey(0), range._inputLabelKey(1), range._dialogLabelKey()]).toEqual(['startTime', 'endTime', 'openTimeRange'])
    expect(range._getButtonClasses('a b')).toEqual(['a', 'b'])
    const start = range._getTimePickerConfig(true)
    const end = range._getTimePickerConfig(false)
    expect([start.type, start.format, start.ariaSelectHoursLabel, start._isTimeAllowed, String(start.time)]).toEqual(['inline', 'H:i', 'Ore', null, '10:00:00'])
    expect([end._isTimeAllowed(time('09:00:00')), end._isTimeAllowed(time('11:00:00'))]).toEqual([false, true])
    range._resetValue = { start: time('12:00:00'), end: time('11:00:00') }
    expect(() => range._validateReset()).toThrow(RangeError)
    expect([TimeRangePicker.NAME, TimeRangePicker.DATA_KEY, TimeRangePicker.eventName('endTimeChange')]).toEqual(['time-range-picker', 'tick-tock.time-range-picker', 'endTimeChange.tick-tock.time-range-picker'])
  })
})

describe('TimePicker values (#11, #14)', () => {
  it('prefill defaults, column parts and candidates come from the format and the state', () => {
    const clock = picker(TimePicker, { format: 'g:i A', hours: [9, 10] }, [input('9:30 AM', { name: 'ora', disabled: '' })])
    expect(clock._inputDefaults()).toMatchObject({ name: 'ora', disabled: true, required: false })
    clock._time = time('21:30:00')
    expect(['hours', 'minutes', 'seconds', 'meridiem'].map(part => clock._getPartOfTime(part))).toEqual([9, 30, 0, 'pm'])
    expect(String(clock._candidateTime('meridiem', 'am'))).toBe('09:30:00')
    expect(clock._candidateTime('hours', '11')).toBeNull()
    clock._time = null
    expect(clock._getPartOfTime('hours')).toBeNull()
    expect(String(clock._candidateTime('minutes', '15'))).toBe('09:15:00')
    expect(clock._describeTime(time('09:15:00'))).toMatchObject({ value: '9:15 AM', technicalValue: '09:15:00' })
    expect(() => picker(TimePicker, { type: 'inline' }, [input('09:30')])).toThrow(TypeError)
  })
})
