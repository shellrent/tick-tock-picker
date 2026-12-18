import { readFile } from 'node:fs/promises'

const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'))

export default function banner() {
  return `/*! ${pkg.name} v${pkg.version}\n * Copyright (c) ${new Date().getFullYear()} ${pkg.author}\n * ${pkg.license} License. See LICENSE.\n */`
}
