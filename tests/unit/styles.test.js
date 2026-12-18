import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import * as sass from 'sass'
import postcss from 'postcss'

const directory = new URL('../../scss/', import.meta.url)
const entries = ['tick-tock-picker.scss', 'tick-tock-picker.rtl.scss', 'themes/bootstrap/bootstrap.scss', 'themes/bootstrap/bootstrap.rtl.scss']

describe('standalone picker styles', () => {
  for (const entry of entries) {
    it(`${entry} compiles only scoped selectors and resolved namespaced variables`, () => {
      const result = sass.compile(fileURLToPath(new URL(entry, directory)), { sourceMap: true })
      const root = postcss.parse(result.css)
      const properties = new Set()
      root.walkRules(rule => {
        expect(rule.selector).toMatch(/tick-tock-/)
        expect(rule.selector).not.toMatch(/\.(?:btn|row|navbar|sidebar|calendar|date-picker|time-picker|show|disabled)(?![\w-])/)
      })
      root.walkDecls(declaration => {
        if (declaration.prop.startsWith('--')) {
          expect(declaration.prop).toMatch(/^--tick-tock-/)
          properties.add(declaration.prop)
        }
      })
      root.walkDecls(declaration => {
        for (const [, variable, ending] of declaration.value.matchAll(/var\((--[\w-]+)\s*([,)])/g)) {
          expect(variable).toMatch(/^--tick-tock-/)
          if (ending === ')') {
            expect(properties.has(variable), `Missing default or fallback for ${variable}`).toBe(true)
          }
        }
      })
      expect(result.css).not.toMatch(/--bs-|\.sidebar|\.navbar/)
      expect(result.css).toContain('data:image/svg+xml,%3csvg')
      expect(result.css).toContain('prefers-reduced-motion: reduce')
      // Forced colors (#23): every entry, Bootstrap and RTL included, carries the rules.
      const forced = root.nodes.find(node => node.type === 'atrule' && node.params === '(forced-colors: active)')
      expect(forced?.toString()).toMatch(/Highlight[\s\S]*GrayText[\s\S]*ButtonText|ButtonText[\s\S]*GrayText[\s\S]*Highlight/)
      expect(result.sourceMap.sources.length).toBeGreaterThan(0)
      expect(result.sourceMap.sources.join(' ')).not.toMatch(/reboot|grid|vendor/)
    })
  }

  it('allows Sass configuration without reintroducing framework defaults', () => {
    const result = sass.compileString('@use "tick-tock-picker" with ($primary: #125a42, $calendar-table-cell-size: 3rem);', {
      loadPaths: [fileURLToPath(directory)]
    })
    expect(result.css).toContain('--tick-tock-calendar-table-cell-size: 3rem')
    expect(result.css).toContain('var(--tick-tock-primary, #125a42)')
  })

  it('mirrors icons for the computed direction and gives RTL entries their direction', () => {
    const ltr = sass.compile(fileURLToPath(new URL(entries[0], directory))).css
    const rtl = sass.compile(fileURLToPath(new URL(entries[1], directory))).css
    expect(ltr).toContain('.tick-tock-calendar-nav-icon-next:dir(rtl)')
    expect(ltr).toContain('.tick-tock-date-picker-separator:dir(rtl)::before')
    expect(ltr).not.toContain('::before:dir(rtl)')
    expect(ltr).not.toContain('direction: rtl')
    expect(rtl).toContain('direction: rtl')
  })
})
