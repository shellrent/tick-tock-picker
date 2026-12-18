import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { nodeResolve } from '@rollup/plugin-node-resolve'
import terser from '@rollup/plugin-terser'
import banner from './banner.mjs'

const path = relative => fileURLToPath(new URL(relative, import.meta.url))
const metadataPath = path('../package.json')
const metadata = JSON.parse(readFileSync(metadataPath, 'utf8'))
const version = () => ({
  name: 'package-version',
  load(id) { if (id === metadataPath) return `export default ${JSON.stringify({ version: metadata.version })}` }
})
const outputOptions = minify => ({
  sourcemap: true,
  banner: banner(),
  plugins: minify ? [terser({ format: { comments: /^!/ } })] : []
})
const modules = ['es', 'cjs'].flatMap(format => [false, true].map(minify => ({
  input: { 'tick-tock-picker': path('../js/index.esm.js'), 'tick-tock-picker.jquery': path('../js/jquery.js') },
  external: ['@popperjs/core'],
  plugins: [version()],
  output: {
    dir: path('../dist/js'), format,
    entryFileNames: `[name]${format === 'es' ? '.esm' : ''}${minify ? '.min' : ''}.${format === 'es' ? 'mjs' : 'cjs'}`,
    chunkFileNames: `chunks/[name]-[hash].${format === 'es' ? 'mjs' : 'cjs'}`,
    ...outputOptions(minify)
  }
})))
const umd = [
  { filename: 'tick-tock-picker', bundle: false },
  { filename: 'tick-tock-picker.bundle', bundle: true },
  { filename: 'tick-tock-picker.jquery.bundle', bundle: true, jquery: true }
].map(({ filename, bundle, jquery }) => ({
  input: path(`../js/index.${jquery ? 'jquery.umd' : 'umd'}.js`),
  external: bundle ? [] : ['@popperjs/core'],
  plugins: [version(), ...(bundle ? [nodeResolve()] : [])],
  output: [false, true].map(minify => ({
    file: path(`../dist/js/${filename}${minify ? '.min' : ''}.js`),
    format: 'umd', name: jquery ? 'tickTockPickerJQuery' : 'tickTockPicker', exports: 'default',
    globals: { '@popperjs/core': 'Popper' },
    ...outputOptions(minify)
  }))
}))

export default [...modules, ...umd]
