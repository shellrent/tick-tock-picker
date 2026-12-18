import { rm } from 'node:fs/promises'
import { buildJavaScript } from './javascript.mjs'
import { buildStyles } from './styles.mjs'

await rm(new URL('../dist/', import.meta.url), { recursive: true, force: true })
await Promise.all([buildJavaScript(), buildStyles()])
