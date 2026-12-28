// Serves the files of the OpenTubeX build, and YouTube's answers, to this TV only.
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import * as http from 'node:http'
import * as path from 'node:path'
import { createYoutubeProxy, PREFIX } from './youtube'

const TYPES: Record<string, string> = {
  '.css': 'text/css',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.mjs': 'text/javascript',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
}
// The build puts a hash of the content in these names, so they never change.
const HASHED = /(^|[./])[0-9a-f]{16}\.\w+$/

/** Returns the file for a request path, or null if it is not inside `root`. */
export function resolveFile(root: string, urlPath: string): string | null {
  let decoded: string
  try {
    decoded = decodeURIComponent(urlPath)
  } catch {
    return null
  }
  if (decoded.includes('\0')) return null
  const file = path.join(root, decoded.endsWith('/') ? `${decoded}index.html` : decoded)
  return file.startsWith(root + path.sep) ? file : null
}

export function createAppServer(root: string): http.Server {
  const youtube = createYoutubeProxy()
  const server = http.createServer((request, response) => {
    const refuse = (status: number): void => { response.writeHead(status).end() }
    const address = server.address()
    const port = typeof address === 'object' && address !== null ? address.port : 0
    // A website that points its own name at 127.0.0.1 must not get an answer.
    if (request.headers.host !== `127.0.0.1:${port}`) return refuse(403)
    if (request.url?.startsWith(PREFIX)) return youtube(request, response)
    if (request.method !== 'GET' && request.method !== 'HEAD') return refuse(405)
    const file = resolveFile(root, (request.url ?? '/').split('?')[0]!)
    if (file === null) return refuse(404)
    stat(file).then(info => {
      if (!info.isFile()) return refuse(404)
      response.writeHead(200, {
        'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream',
        'Content-Length': info.size,
        'Cache-Control': HASHED.test(file) ? 'max-age=31536000, immutable' : 'no-store',
        'X-Content-Type-Options': 'nosniff',
      })
      if (request.method === 'HEAD') response.end()
      else createReadStream(file).on('error', () => response.destroy()).pipe(response)
    }).catch(() => refuse(404))
  })
  return server
}
