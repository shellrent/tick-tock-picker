import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import * as sass from 'sass'
import postcss from 'postcss'
import autoprefixer from 'autoprefixer'
import cssnano from 'cssnano'
import banner from './banner.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const entries = [
  ['tick-tock-picker.scss', 'tick-tock-picker'],
  ['tick-tock-picker.rtl.scss', 'tick-tock-picker.rtl'],
  ['themes/bootstrap/bootstrap.scss', 'themes/bootstrap/tick-tock-picker'],
  ['themes/bootstrap/bootstrap.rtl.scss', 'themes/bootstrap/tick-tock-picker.rtl']
]

export async function buildStyles() {
  for (const [entry, filename] of entries) {
    const source = path.join(root, 'scss', entry)
    const compiled = await sass.compileAsync(source, {
      style: 'expanded', sourceMap: true, sourceMapIncludeSources: true
    })
    const sourceMap = { ...compiled.sourceMap, sources: compiled.sourceMap.sources.map(url =>
      path.relative(path.dirname(source), fileURLToPath(url)).split(path.sep).join('/')) }

    for (const minify of [false, true]) {
      const destination = path.join(root, 'dist/css', `${filename}${minify ? '.min' : ''}.css`)
      const result = await postcss([
        { postcssPlugin: 'tick-tock-banner', Once(stylesheet) {
          // Keep the generated header embedded in source maps instead of an anonymous source.
          stylesheet.prepend(postcss.parse(banner(), { from: path.join(root, 'tick-tock-banner.css') }).first)
        } },
        autoprefixer(),
        ...(minify ? [cssnano({ preset: 'default' })] : [])
      ]).process(compiled.css, {
        // Sass already maps its real sources. Unmapped CSS belongs to this virtual intermediate.
        from: source.replace(/\.scss$/, '.sass.css'),
        to: destination,
        map: { prev: sourceMap, inline: false, sourcesContent: true }
      })
      for (const warning of result.warnings()) {
        console.warn(warning.toString())
      }
      await mkdir(path.dirname(destination), { recursive: true })
      await writeFile(destination, result.css)
      await writeFile(`${destination}.map`, result.map.toString())
    }
  }
  console.log('Styles: built default and Bootstrap themes, LTR and RTL, with minified files and source maps.')
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await buildStyles()
}
