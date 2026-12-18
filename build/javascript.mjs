import { pathToFileURL } from 'node:url'
import { rollup } from 'rollup'
import configs from './rollup.config.mjs'
import { buildTypes } from './types.mjs'

export async function buildJavaScript() {
  for (const { output, ...input } of configs) {
    const bundle = await rollup(input)
    try {
      for (const options of Array.isArray(output) ? output : [output]) {
        await bundle.write(options)
      }
    } finally {
      await bundle.close()
    }
  }
  await buildTypes()
  console.log('JavaScript: built ESM, CommonJS, UMD, optional jQuery adapter and TypeScript declarations.')
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await buildJavaScript()
}
