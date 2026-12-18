import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { resolve, extname, sep } from 'node:path'
import { root } from '../package/consumer.mjs'

const directory = resolve(root, '.cache/integrations')
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' }
createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname)
    const filename = resolve(directory, `.${pathname.endsWith('/') ? pathname + 'index.html' : pathname === '/next' ? '/next/index.html' : pathname}`)
    if (!filename.startsWith(directory + sep)) throw new Error('Invalid path')
    const content = await readFile(filename)
    response.writeHead(200, { 'Content-Type': types[extname(filename)] || 'application/octet-stream' })
    response.end(content)
  } catch {
    response.writeHead(404)
    response.end('Not found')
  }
}).listen(4174, '127.0.0.1')
