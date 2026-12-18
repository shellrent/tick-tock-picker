import { mkdir, readFile, writeFile } from 'node:fs/promises'

export async function buildTypes() {
  const directory = new URL('../dist/types/', import.meta.url)
  await mkdir(directory, { recursive: true })
  await writeFile(new URL('style.d.ts', directory), await readFile(new URL('../types/style.d.ts', import.meta.url), 'utf8'))
  for (const name of ['index', 'jquery']) {
    const source = await readFile(new URL(`../types/${name}.d.ts`, import.meta.url), 'utf8')
    for (const extension of ['mts', 'cts']) {
      await writeFile(new URL(`${name}.d.${extension}`, directory), source.replace('./index.js', `./index.${extension === 'mts' ? 'mjs' : 'cjs'}`))
    }
  }
}
