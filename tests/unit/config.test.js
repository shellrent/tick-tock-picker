import { describe, expect, it } from 'vitest'
import Config from '../../js/src/util/config.js'
import Data from '../../js/src/dom/data.js'
import Manipulator from '../../js/src/dom/manipulator.js'
import * as api from '../../js/index.esm.js'

// A minimal element for the markup readers, without a DOM.
const element = (attributes = {}) => {
  const dataset = {}
  for (const [name, value] of Object.entries(attributes)) {
    dataset[name.replace(/^data-/, '').replace(/-([a-z])/g, (_, letter) => letter.toUpperCase())] = value
  }
  return { nodeType: 1, dataset, getAttribute: name => attributes[name] ?? null }
}

class Sample extends Config {
  static get Default() { return { format: null, name: null, required: true } }
  static get DefaultType() { return { format: '(string|null)', name: '(string|null)', required: 'boolean' } }
  static get NAME() { return 'sample' }
}

describe('configuration merge', () => {
  it('puts the values read from adopted inputs between the defaults and the markup (#11)', () => {
    const sample = new Sample()
    // Without an element there is no markup: derived values override the defaults only.
    expect(sample._mergeConfigObj({}, null, { name: 'giorno', required: false })).toEqual({ format: null, name: 'giorno', required: false })
    expect(sample._mergeConfigObj({ required: true }, null, { name: 'giorno', required: false })).toEqual({ format: null, name: 'giorno', required: true })
    expect(sample._mergeConfigObj(null, null)).toEqual({ format: null, name: null, required: true })
  })

  it('checks the types of the merged configuration', () => {
    const sample = new Sample()
    expect(sample._getConfig({ format: 'd/m/Y' })).toEqual({ format: 'd/m/Y', name: null, required: true })
    expect(() => sample._getConfig({ required: 'yes' })).toThrow(/SAMPLE: Option "required" provided type "string"/)
    expect(() => new Config()._getConfig({})).not.toThrow()
    expect(() => Config.NAME).toThrow(Error)
  })
})

describe('markup attributes (#30)', () => {
  it('normalizes the attribute values, reading JSON before the encoded form of Bootstrap', () => {
    expect(Manipulator.getDataAttributes(element({ 'data-tick-tock-required': '', 'data-tick-tock-calendars': '2', 'data-tick-tock-format': 'null' })))
      .toEqual({ required: '', calendars: 2, format: null })
    // JSON with a "%" is read as JSON; the encoded form and plain text with "%" still work.
    expect(Manipulator.getDataAttributes(element({ 'data-tick-tock-ranges': '{"url":"/s/%QUERY"}', 'data-tick-tock-y': '%7B%22a%22%3A1%7D', 'data-tick-tock-z': '50%' })))
      .toEqual({ ranges: { url: '/s/%QUERY' }, y: { a: 1 }, z: '50%' })
  })

  it('reads an empty attribute as the presence of the option, as for HTML boolean attributes', () => {
    class Markup extends Config {
      static get Default() { return { cancelButton: 'Annulla', format: null, labels: {}, locale: 'it-IT', required: false } }
      static get DefaultType() { return { cancelButton: '(boolean|string)', format: '(string|null)', labels: 'object', locale: 'string', required: 'boolean' } }
      static get NAME() { return 'markup' }
    }
    const markup = new Markup()
    const source = element({
      'data-tick-tock-cancel-button': '', 'data-tick-tock-format': '', 'data-tick-tock-locale': '',
      'data-tick-tock-required': '', 'data-tick-tock-undeclared': ''
    })
    // Boolean or undeclared: true; null allowed: null; only strings: the empty string.
    expect(markup._mergeConfigObj({}, source)).toEqual({ cancelButton: true, format: null, labels: {}, locale: '', required: true, undeclared: true })
    // Neither null nor a string: null, which the type check rejects.
    expect(() => markup._typeCheckConfig(markup._mergeConfigObj({}, element({ 'data-tick-tock-labels': '' }))))
      .toThrow(/MARKUP: Option "labels" provided type "null"/)
  })

  it('has no option that accepts both a boolean and null, so an empty attribute is never ambiguous', () => {
    const components = Object.entries(api).filter(([, component]) => component?.DefaultType)
    expect(components.map(([name]) => name)).toEqual(expect.arrayContaining(['Calendar', 'DatePicker', 'DateRangePicker', 'TimePicker', 'TimeRangePicker']))
    for (const [name, component] of components) {
      for (const [option, types] of Object.entries(component.DefaultType)) {
        expect(new RegExp(types).test('boolean') && new RegExp(types).test('null'), `${name}.${option}`).toBe(false)
      }
    }
  })

  it('throws a clear error for data-tick-tock-config that is not a JSON object', () => {
    const sample = new Sample()
    const merge = value => sample._mergeConfigObj({}, element({ 'data-tick-tock-config': value }))
    expect(merge('')).toEqual(Sample.Default)
    expect(merge('  ')).toEqual(Sample.Default)
    expect(merge('{"name":"giorno","format":"d/m/Y"}')).toEqual({ ...Sample.Default, name: 'giorno', format: 'd/m/Y' })
    expect(() => merge('{"name":')).toThrow(TypeError)
    expect(() => merge("{'name':'giorno'}")).toThrow(/data-tick-tock-config attribute does not contain valid JSON/)
    try {
      merge('{"name":')
    } catch (error) {
      expect(error.cause).toBeInstanceOf(SyntaxError)
    }
    for (const value of ['[]', '"giorno"', '42', 'null', 'true']) {
      expect(() => merge(value)).toThrow(/data-tick-tock-config attribute must contain a JSON object/)
    }
    // A single attribute still wins over the JSON, and an empty string inside the JSON stays one.
    expect(sample._mergeConfigObj({}, element({ 'data-tick-tock-config': '{"name":"","format":"Y"}', 'data-tick-tock-format': 'd/m/Y' })))
      .toEqual({ ...Sample.Default, name: '', format: 'd/m/Y' })
  })

  it('keeps the sanitizer options out of the markup', () => {
    const source = element({ 'data-tick-tock-config': '{"sanitize":false,"allowList":{},"name":"giorno"}', 'data-tick-tock-sanitize-fn': 'untrusted' })
    expect(new Config()._mergeConfigObj({}, source)).toEqual({ name: 'giorno' })
  })
})

describe('instance registry', () => {
  it('keeps one component per element and frees the element when it is removed', () => {
    const input = {}
    const host = {}
    const instance = {}
    Data.set(input, 'tick-tock.date-picker', instance)
    Data.set(host, 'tick-tock.date-picker', instance)
    expect(Data.get(input, 'tick-tock.date-picker')).toBe(instance)
    expect(Data.get(input, 'tick-tock.time-picker')).toBeNull()
    expect(Data.get({}, 'tick-tock.date-picker')).toBeNull()
    expect(() => Data.set(input, 'tick-tock.time-picker', {})).toThrow(TypeError)
    expect(() => Data.assertAvailable(input, 'tick-tock.date-picker')).not.toThrow()
    Data.remove(input, 'tick-tock.date-picker')
    Data.remove(input, 'tick-tock.date-picker')
    Data.remove(host, 'tick-tock.date-picker')
    expect(Data.get(input, 'tick-tock.date-picker')).toBeNull()
    expect(() => Data.set(input, 'tick-tock.time-picker', {})).not.toThrow()
    Data.remove(input, 'tick-tock.time-picker')
  })
})
