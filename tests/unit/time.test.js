import { describe, expect, it } from 'vitest'
import { convert12hTo24h, convert24hTo12h, getFirstOfferedTime, getTimeOptionLabels, isTimeValueAllowed, offeredClocks, validateTimeOptions } from '../../js/src/util/time.js'
import { PlainTime } from '../../js/src/util/plain-date.js'

describe('time utilities', () => {
  it('converts midnight, noon and afternoon hours', () => {
    expect(convert12hTo24h('am', 12)).toBe(0)
    expect(convert12hTo24h('pm', 12)).toBe(12)
    expect(convert12hTo24h('pm', 3)).toBe(15)
    expect(convert24hTo12h(0)).toBe(12)
    expect(convert24hTo12h(12)).toBe(12)
    expect(convert24hTo12h(15)).toBe(3)
  })

  it('supports a 24-hour cycle with restricted hours and quarter-hour minutes', () => {
    const partials = getTimeOptionLabels(validateTimeOptions({ locale: 'it-IT', format: 'H:i:s', hours: [8, 12, 16], minutes: minute => minute % 15 === 0 }))
    expect(partials.hour12).toBe(false)
    expect(partials.listOfHours).toEqual([{ value: 8, label: '08' }, { value: 12, label: '12' }, { value: 16, label: '16' }])
    expect(partials.listOfMinutes.map(part => part.value)).toEqual([0, 15, 30, 45])
    expect(partials.listOfSeconds).toHaveLength(60)
  })

  it('takes the 12-hour clock and its labels from the format, not from the locale (#14)', () => {
    const partials = getTimeOptionLabels(validateTimeOptions({ locale: 'it-IT', format: 'g:i A', hours: [1, 12] }))
    expect(partials.hour12).toBe(true)
    expect(partials.listOfHours).toEqual([{ value: 1, label: '1' }, { value: 12, label: '12' }])
    expect(partials.listOfMeridiem).toEqual([{ value: 'am', label: 'AM' }, { value: 'pm', label: 'PM' }])
    expect(getTimeOptionLabels(validateTimeOptions({ locale: 'en-US', format: 'h:i a' })).listOfMeridiem.map(part => part.label)).toEqual(['am', 'pm'])
    expect(validateTimeOptions({ locale: 'en-US', format: 'H:i' })._timeLayout.hour12).toBe(false)
  })

  it('shows the units of the format and keeps minutes and seconds only as filters', () => {
    const hidden = validateTimeOptions({ locale: 'it-IT', format: 'H:i', minutes: [0, 30], seconds: [0] })
    expect([hidden.minutes, hidden.seconds, hidden._timeLayout.minutes, hidden._timeLayout.seconds]).toEqual([[0, 30], [0], true, false])
    // A hidden unit is not filtered: its value is hidden precision.
    expect(isTimeValueAllowed(new PlainTime(8, 30, 59), hidden)).toBe(true)
    expect(isTimeValueAllowed(new PlainTime(8, 20, 0), hidden)).toBe(false)
    expect(() => validateTimeOptions({ locale: 'it-IT', format: 'H:i', minutes: [60] })).toThrow(RangeError)
    // Without a format the default comes from the locale table: it H:i, en-US h:i A, others H:i:s.
    expect(validateTimeOptions({ locale: 'it-IT' })._timeLayout).toMatchObject({ hour12: false, minutes: true, seconds: false })
    expect(validateTimeOptions({ locale: 'en-US' })._timeLayout).toMatchObject({ hour12: true, minutes: true, seconds: false })
    expect(validateTimeOptions({ locale: 'ko-KR' })._timeLayout).toMatchObject({ hour12: false, minutes: true, seconds: true })
    // A date picker passes its resolved format.
    expect(validateTimeOptions({ locale: 'it-IT', _format: 'd/m/Y H:i:s' })._timeLayout.seconds).toBe(true)
  })

  it('starts an empty clock from the first offered time, without dates or time zones', () => {
    expect(String(getFirstOfferedTime(validateTimeOptions({ locale: 'it-IT', format: 'H:i' })))).toBe('00:00:00')
    expect(String(getFirstOfferedTime(validateTimeOptions({ locale: 'it-IT', format: 'H:i', hours: [9, 10], minutes: [15, 45] })))).toBe('09:15:00')
    expect(getFirstOfferedTime(validateTimeOptions({ locale: 'it-IT', format: 'H:i', _isTimeAllowed: () => false }))).toBeNull()
  })

  it('lists the offered clocks in order and keeps the hidden units', () => {
    const config = validateTimeOptions({ locale: 'it-IT', format: 'H:i', hours: [9, 10], minutes: [15, 30] })
    expect([...offeredClocks(config, new PlainTime(8, 0, 59))]).toEqual([
      { hour: 9, minute: 15, second: 59 }, { hour: 9, minute: 30, second: 59 },
      { hour: 10, minute: 15, second: 59 }, { hour: 10, minute: 30, second: 59 }
    ])
  })
})
