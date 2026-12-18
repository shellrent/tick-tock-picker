import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import * as api from '../../js/index.esm.js'

const { Calendar, DatePicker, DateRangePicker, TimePicker, TimeRangePicker } = api

// The option tables of the usage guide (#26) must list every runtime option with its
// default and its HTML attribute: a new option in DefaultType fails here until documented.
const guide = readFileSync(new URL('../../docs/usage.md', import.meta.url), 'utf8')
const optionsSection = guide.slice(guide.indexOf('\n## Options\n'), guide.indexOf('\n## Methods and events\n'))
const TABLES = [
  ['DatePicker and DateRangePicker', [DatePicker, DateRangePicker]],
  ['TimePicker', [TimePicker]],
  ['TimeRangePicker', [TimeRangePicker]],
  ['Calendar', [Calendar]]
]
// Options that markup cannot set: the sanitizer settings and the callbacks.
const JS_ONLY = new Set(['allowList', 'sanitize', 'sanitizeFn'])
const isJsOnly = (Component, name) => JS_ONLY.has(name) || ['(function|null)', '(null|function)'].includes(Component.DefaultType[name])
const literal = value => typeof value === 'string' ? `\`'${value}'\`` : `\`${JSON.stringify(value)}\``

const rows = title => {
  const start = optionsSection.indexOf(`\n### ${title}\n`)
  expect(start, `missing section "${title}"`).toBeGreaterThan(-1)
  const end = optionsSection.indexOf('\n### ', start + 1)
  const table = optionsSection.slice(start, end === -1 ? undefined : end).split('\n').filter(line => /^\| `\w+` \|/.test(line))
  // Cells are split on pipes that are not escaped in a type such as `string \| null`.
  return new Map(table.map(line => {
    const cells = line.split(/(?<!\\)\|/).slice(1, -1).map(cell => cell.trim())
    return [cells[0].slice(1, -1), { type: cells[1], fallback: cells[2], attribute: cells[3], description: cells[4] }]
  }))
}

describe('usage guide options (#26)', () => {
  for (const [title, components] of TABLES) {
    describe(title, () => {
      const documented = rows(title)

      it('lists exactly the runtime options', () => {
        const runtime = new Set(components.flatMap(Component => Object.keys(Component.DefaultType)))
        expect([...documented.keys()].sort()).toEqual([...runtime].sort())
      })

      it('gives the runtime default, the attribute and a description of each option', () => {
        for (const Component of components) {
          for (const name of Object.keys(Component.DefaultType)) {
            const row = documented.get(name)
            const value = Component.Default[name]
            if (value === null || ['string', 'number', 'boolean'].includes(typeof value)) {
              expect(row.fallback, `${Component.NAME} ${name}`).toContain(literal(value))
            }
            expect(row.attribute, `${Component.NAME} ${name}`).toBe(isJsOnly(Component, name) ?
              '—' :
              `\`data-tick-tock-${name.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`)}\``)
            expect(row.type.length && row.description.length, `${Component.NAME} ${name}`).toBeGreaterThan(0)
          }
        }
      })
    })
  }
})

// The results written in the comments of the format/parse example are the real ones:
// `// "text"` is a string, `// null` is null, `// PlainDate 2026-10-23` a plain value.
describe('usage guide format and parse example (#26)', () => {
  const start = guide.indexOf("import { format, parse, PlainDate } from '@shellrent/tick-tock-picker'")
  const example = guide.slice(start, guide.indexOf('```', start))
  const lines = [...example.matchAll(/^(.+?)\s*\/\/ (".*"|null|Plain\w+ [\d-]+)/gm)]

  it('documents at least one result for format and for parse', () => {
    expect(lines.filter(([, code]) => code.startsWith('format(')).length).toBeGreaterThan(0)
    expect(lines.filter(([, code]) => code.startsWith('parse(')).length).toBeGreaterThan(0)
  })

  for (const [, code, expected] of lines) {
    it(`${code.trim()} gives ${expected}`, () => {
      const result = new Function(...Object.keys(api), `return ${code}`)(...Object.values(api))
      if (expected === 'null') {
        expect(result).toBeNull()
      } else if (expected.startsWith('"')) {
        expect(result).toBe(JSON.parse(expected))
      } else {
        const [type, value] = expected.split(' ')
        expect(result).toBeInstanceOf(api[type])
        expect(String(result)).toBe(value)
      }
    })
  }
})
