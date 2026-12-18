import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import * as api from '../../js/index.esm.js'
import umd from '../../js/index.umd.js'
import jQueryUmd from '../../js/index.jquery.umd.js'
import { registerJQueryPlugins } from '../../js/jquery.js'
import metadata from '../../package.json' with { type: 'json' }

const declaration = readFileSync(new URL('../../types/index.d.ts', import.meta.url), 'utf8')
const { Calendar, DatePicker, DateRangePicker, TimePicker, TimeRangePicker, PlainDate, PlainDateTime, PlainTime, format, init, parse } = api
const EXPORTS = ['Calendar', 'DatePicker', 'DateRangePicker', 'PlainDate', 'PlainDateTime', 'PlainTime', 'TimePicker', 'TimeRangePicker', 'format', 'init', 'parse']
const optionNames = name => [...declaration.match(new RegExp(String.raw`export interface ${name}[^{]*\{([\s\S]*?)^\}`, 'm'))[1].matchAll(/^ {2}(\w+)\?:/gm)].map(match => match[1])

describe('public distribution API', () => {
  it('can be imported without a DOM and derives runtime versions from package metadata', () => {
    expect(typeof window).toBe('undefined')
    expect(typeof document).toBe('undefined')
    expect(typeof registerJQueryPlugins).toBe('function')
    for (const Component of [Calendar, DatePicker, DateRangePicker, TimePicker, TimeRangePicker]) {
      expect(Component.VERSION).toBe(metadata.version)
      expect(() => new Component('#host')).toThrow(/browser DOM/)
    }
  })

  it('exports the same complete API from ESM and the UMD containers (#24)', () => {
    expect(Object.keys(api).sort()).toEqual(EXPORTS)
    expect(Object.keys(umd).sort()).toEqual(EXPORTS)
    expect(Object.keys(jQueryUmd).sort()).toEqual([...EXPORTS, 'registerJQueryPlugins'].sort())
    for (const name of EXPORTS) {
      expect(umd[name]).toBe(api[name])
    }
  })

  it('format, parse and the plain values work without a DOM, init needs one (#24)', () => {
    expect(format(new PlainDate(2026, 10, 23), 'd/m/Y')).toBe('23/10/2026')
    expect(format('2026-10-23 17:45:30', 'd M Y, H:i:s', 'it-IT')).toBe('23 ott 2026, 17:45:30')
    expect(format(new Date(2026, 9, 23, 9, 5), 'h:i A')).toBe('09:05 AM')
    expect(format({ year: 2026, month: 10, day: 23 }, 'o-\\WW')).toBe('2026-W43')
    expect(format(PlainDate.from('2026-11-30'), '\\Qq Y')).toBe('Q4 2026')
    expect(format(new PlainDate(2026, 10, 23), 'd/m/Y H:i')).toBe('23/10/2026 00:00')
    expect(() => format(new PlainTime(9), 'd/m/Y')).toThrow(RangeError)
    expect(() => format(new PlainDate(2026, 10, 23), 'H:i')).toThrow(RangeError)
    expect(() => format('23/10/2026', 'd/m/Y')).toThrow(RangeError)
    expect(() => format(new PlainDate(2026, 10, 23), 'd/m/Y x')).toThrow(/Unknown token/)
    expect(String(parse('23 ottobre 2026', 'd F Y', 'it-IT'))).toBe('2026-10-23')
    expect(parse('23/10/2026 17:45', 'd/m/Y H:i')).toEqual(new PlainDateTime(2026, 10, 23, 17, 45))
    expect(parse('5:30 pm', 'g:i a')).toEqual(new PlainTime(17, 30))
    expect(String(parse('2026-W43', 'o-\\WW'))).toBe('2026-10-19')
    expect(parse('31/02/2026', 'd/m/Y')).toBeNull()
    expect(parse(null, 'd/m/Y')).toBeNull()
    expect(() => parse('2026', '')).toThrow(RangeError)
    expect(PlainDate.compare(PlainDate.from('2026-10-23').add({ months: 1 }), '2026-11-23')).toBe(0)
    expect(JSON.stringify({ at: PlainDateTime.from('2026-10-23 09:30:00') })).toBe('{"at":"2026-10-23 09:30:00"}')
    expect(() => init()).toThrow(/browser DOM/)
  })

  it('calendar declares every public runtime option without additional options', () => {
    const keys = declaration.match(/export interface CalendarOptions extends Pick<DateRangePickerOptions,([^>]*)>/)[1]
    expect([...keys.matchAll(/'(\w+)'/g)].map(match => match[1]).sort()).toEqual(Object.keys(Calendar.DefaultType).sort())
  })

  for (const Component of [DateRangePicker, TimePicker]) {
    it(`${Component.NAME} declares every public runtime option without additional options`, () => {
      expect([...optionNames('CommonOptions'), ...optionNames(`${Component.name}Options`)].sort()).toEqual(Object.keys(Component.DefaultType).sort())
    })
  }

  it('time-range-picker declares every public runtime option without additional options', () => {
    expect(optionNames('TimeRangePickerOptions').sort()).toEqual(Object.keys(TimeRangePicker.DefaultType).sort())
  })

  it('keeps the core free of jQuery: only the optional adapter knows about it', () => {
    const root = new URL('../../', import.meta.url).pathname
    const files = directory => readdirSync(directory).flatMap(name => {
      const path = join(directory, name)
      return statSync(path).isDirectory() ? files(path) : [path]
    })
    const core = [...files(join(root, 'js/src')), join(root, 'js/index.esm.js'), join(root, 'js/index.umd.js')]
    expect(core.filter(file => /jquery/i.test(readFileSync(file, 'utf8'))).map(file => file.slice(root.length))).toEqual([])
  })
})
