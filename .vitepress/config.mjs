// The documentation site: VitePress with the repository as its source. The README
// is the home page, the public documents of docs/ are the reference, site/ has the pages
// that exist only on the site. Links to anything that is not a page of the site (tests,
// examples, workflows, internal documents) are rewritten to GitHub, so the same Markdown
// works in both places; every other dead link fails the build.
import { globSync } from 'node:fs'
import { dirname, posix } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, postcssIsolateStyles } from 'vitepress'
import metadata from '../package.json' with { type: 'json' }

const REPOSITORY = 'https://github.com/shellrent/tick-tock-picker'
// The source files published as pages; everything else in the repository is excluded.
const PAGES = [
  'README.md', 'CHANGELOG.md', 'docs/usage.md', 'docs/component-contract.md', 'docs/value-contract.md',
  'docs/interaction-contract.md', 'docs/lifecycle-contract.md', 'docs/style-contract.md',
  'docs/distribution-contract.md', 'site/demos.md'
]
// Pages served at another path: their links from other pages use the served path.
const REWRITES = { 'README.md': 'index.md', 'site/demos.md': 'demos.md' }
const root = fileURLToPath(new URL('../', import.meta.url))
const SKIPPED = new Set(['node_modules', '.cache', '.git', 'dist', 'coverage', 'test-results', '.vitepress'])
// Every other Markdown file of the repository (AGENTS.md, internal documents, examples…).
const EXCLUDED = globSync('**/*.md', { cwd: root, exclude: path => SKIPPED.has(posix.basename(path)) })
  .map(path => path.split('\\').join('/'))
  .filter(path => !PAGES.includes(path))

/** The GitHub address of a path of the repository: a folder (ending with /) or a file. */
const onGitHub = path => `${REPOSITORY}/${path.endsWith('/') ? 'tree' : 'blob'}/main/${path}`

/** A relative link of a source file: unchanged if it points to a page, else to GitHub. */
export const rewriteLink = (href, source) => {
  if (!href || /^([a-z][\w+.-]*:|#|\/)/i.test(href)) return href
  const [path, hash = ''] = href.split('#')
  const target = posix.normalize(posix.join(posix.dirname(source), path))
  if (target === 'README.md') return `/${hash ? `#${hash}` : ''}`
  if (target === 'site/demos.md') return `/demos${hash ? `#${hash}` : ''}`
  if (PAGES.includes(target)) return href
  return onGitHub(target) + (hash ? `#${hash}` : '')
}

const linksToGitHub = md => {
  md.core.ruler.push('tick-tock-picker-links', state => {
    const source = state.env.relativePath
    for (const block of state.tokens) {
      if (block.type === 'html_block') {
        block.content = block.content.replace(/href="([^"]+)"/g, (_, href) => `href="${rewriteLink(href, source)}"`)
      }
      for (const token of block.children ?? []) {
        if (token.type === 'link_open') token.attrSet('href', rewriteLink(token.attrGet('href'), source))
        if (token.type === 'html_inline') {
          token.content = token.content.replace(/href="([^"]+)"/g, (_, href) => `href="${rewriteLink(href, source)}"`)
        }
      }
    }
  })
}

const reference = [
  { text: 'Component', link: '/docs/component-contract' },
  { text: 'Values', link: '/docs/value-contract' },
  { text: 'Interaction', link: '/docs/interaction-contract' },
  { text: 'Lifecycle', link: '/docs/lifecycle-contract' },
  { text: 'Theme', link: '/docs/style-contract' },
  { text: 'Distribution', link: '/docs/distribution-contract' }
]

export default defineConfig({
  title: 'Tick Tock Picker',
  description: 'Date, date range and time pickers in plain JavaScript, without jQuery.',
  lang: 'en-US',
  srcDir: '.',
  srcExclude: EXCLUDED,
  rewrites: REWRITES,
  cleanUrls: true,
  lastUpdated: true,
  outDir: '.vitepress/dist',
  cacheDir: '.cache/vitepress',
  head: [
    ['link', { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }],
    ['meta', { property: 'og:image', content: 'https://tick-tock-picker.shellrent.dev/tick-tock-picker-social-1280x640.png' }],
    ['meta', { property: 'og:image:width', content: '1280' }],
    ['meta', { property: 'og:image:height', content: '640' }],
    ['meta', { name: 'twitter:card', content: 'summary_large_image' }]
  ],
  markdown: { config: linksToGitHub },
  vite: {
    // The logo, the cover and the favicon are served from docs/assets.
    publicDir: fileURLToPath(new URL('../docs/assets/', import.meta.url)),
    // The demos are .vp-raw: neither the base nor the document styles of VitePress reach the
    // pickers (the calendar is a table).
    css: { postcss: { plugins: [postcssIsolateStyles({ includeFiles: [/base\.css/, /vp-doc\.css/] })] }, preprocessorOptions: { scss: { api: 'modern-compiler' } } },
    server: { fs: { allow: [root, dirname(fileURLToPath(import.meta.url))] } }
  },
  themeConfig: {
    logo: { light: '/tick-tock-picker-logo.svg', dark: '/tick-tock-picker-logo-dark.svg', alt: 'Tick Tock Picker' },
    siteTitle: false,
    nav: [
      { text: 'Guide', link: '/docs/usage' },
      { text: 'Demos', link: '/demos' },
      { text: 'Reference', items: reference },
      { text: `v${metadata.version}`, items: [
        { text: 'Changelog', link: '/CHANGELOG' },
        { text: 'npm', link: 'https://www.npmjs.com/package/@shellrent/tick-tock-picker' }
      ] }
    ],
    sidebar: [
      { text: 'Guide', items: [{ text: 'Introduction', link: '/' }, { text: 'Usage guide', link: '/docs/usage' }, { text: 'Demos', link: '/demos' }, { text: 'Changelog', link: '/CHANGELOG' }] },
      { text: 'Reference', items: reference }
    ],
    outline: { level: [2, 3] },
    search: { provider: 'local' },
    socialLinks: [{ icon: 'github', link: REPOSITORY }, { icon: 'npm', link: 'https://www.npmjs.com/package/@shellrent/tick-tock-picker' }],
    editLink: { pattern: `${REPOSITORY}/edit/main/:path`, text: 'Edit this page on GitHub' },
    footer: { message: 'Released under the MIT License.', copyright: 'Copyright © 2026 Tobia Zanarella' }
  }
})
