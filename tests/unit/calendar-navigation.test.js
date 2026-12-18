import { describe, expect, it } from 'vitest'
import { moveCalendarFocus } from '../../js/src/util/calendar-navigation.js'
import { PlainDate } from '../../js/src/util/plain-date.js'

const day = text => PlainDate.from(text)
const move = (text, key, options) => String(moveCalendarFocus(day(text), key, options))

describe('calendar keyboard arithmetic on PlainDate (#29)', () => {
  it('crosses years and reverses horizontal movement in RTL', () => {
    expect(move('2026-12-31', 'ArrowRight')).toBe('2027-01-01')
    expect(move('2026-12-31', 'ArrowLeft', { rtl: true })).toBe('2027-01-01')
    expect(move('2026-12-31', 'ArrowUp')).toBe('2026-12-24')
  })
  it('clamps page navigation at month ends and leap years and stops at the years 1–9999', () => {
    expect(move('2026-01-31', 'PageDown')).toBe('2026-02-28')
    expect(move('2024-02-29', 'PageDown', { shiftKey: true })).toBe('2025-02-28')
    expect(moveCalendarFocus(day('9999-12-31'), 'ArrowRight')).toBeNull()
    expect(moveCalendarFocus(day('0001-01-01'), 'PageUp')).toBeNull()
  })
  it('uses the configured first weekday and the layout of period views', () => {
    expect(move('2026-10-23', 'Home', { firstDayOfWeek: 1 })).toBe('2026-10-19')
    expect(move('2026-10-23', 'End', { firstDayOfWeek: 0 })).toBe('2026-10-24')
    expect(move('2026-10-01', 'ArrowDown', { view: 'months' })).toBe('2027-01-01')
    expect(move('2026-10-01', 'ArrowRight', { view: 'quarters' })).toBe('2027-01-01')
    expect(move('2026-01-01', 'PageDown', { view: 'years' })).toBe('2036-01-01')
    expect(move('2026-01-01', 'ArrowDown', { view: 'years' })).toBe('2029-01-01')
    expect(move('2026-01-01', 'PageUp', { view: 'months', shiftKey: true })).toBe('2016-01-01')
    expect(move('2026-01-01', 'Escape', { view: 'years' })).toBe('2026-01-01')
  })
})
