// JS service of the probe. It must also start on Node.js 12, because an older
// engine than expected is one of the things the probe has to detect.
import * as crypto from 'crypto'
import * as fs from 'fs'
import * as http from 'http'
import * as https from 'https'
import * as path from 'path'
import type { AddressInfo } from 'net'

interface Message {
  payload: Record<string, unknown>
  respond(payload: Record<string, unknown>): void
}
interface WebosService {
  register(method: string, handler: (message: Message) => void): void
  activityManager: { create(name: string, callback: (activity: unknown) => void): void }
}
// Provided by webOS on the TV, not an npm dependency.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const Service = require('webos-service') as new (name: string) => WebosService

const service = new Service('io.github.djordanfilms.mellonprobe.service')
// Other apps on the TV must not be able to use the server.
const token = crypto.randomBytes(16).toString('hex')
const CHUNK = Buffer.alloc(256 * 1024, 7)
const MAX_BYTES = 128 * 1024 * 1024
const FRAME_FILES: Record<string, string> = {
  'frame.html': 'text/html',
  'frame.js': 'text/javascript',
  'worker.js': 'text/javascript',
  'data.json': 'application/json',
}

function sendBytes(response: http.ServerResponse, total: number): void {
  let left = total
  response.writeHead(200, {
    'Access-Control-Allow-Origin': '*',
    'Content-Type': 'application/octet-stream',
    'Content-Length': total,
  })
  const write = (): void => {
    while (left > 0) {
      const part = left < CHUNK.length ? CHUNK.slice(0, left) : CHUNK
      left -= part.length
      if (!response.write(part)) {
        response.once('drain', write)
        return
      }
    }
    response.end()
  }
  write()
}

const server = http.createServer((request, response) => {
  const url = new URL(request.url || '/', 'http://127.0.0.1')
  const [, requestToken, file = ''] = url.pathname.split('/')
  if (requestToken !== token) {
    response.writeHead(403)
    response.end()
    return
  }
  if (file === 'bytes') {
    sendBytes(response, Math.min(Math.max(Number(url.searchParams.get('n')) || 0, 0), MAX_BYTES))
    return
  }
  const type = FRAME_FILES[file]
  if (type === undefined) {
    response.writeHead(404)
    response.end()
    return
  }
  response.writeHead(200, { 'Content-Type': type })
  fs.createReadStream(path.join(__dirname, 'frame', file)).pipe(response)
})

let started: Promise<number> | undefined
function start(): Promise<number> {
  if (!started) {
    started = new Promise((resolve, reject) => {
      server.once('error', reject)
      server.listen(0, '127.0.0.1', () => resolve((server.address() as AddressInfo).port))
    })
    // webOS stops idle services after a few seconds.
    service.activityManager.create('probe', () => {})
  }
  return started
}

service.register('start', message => {
  start().then(
    port => message.respond({ returnValue: true, node: process.version, base: `http://127.0.0.1:${port}/${token}` }),
    (error: Error) => message.respond({ returnValue: false, errorText: error.message }),
  )
})

// The signed-out request that OpenTubeX starts with, with the headers that its
// browser extension sets. The response body never leaves the service.
service.register('youtube', message => {
  const body = JSON.stringify({ context: { client: { clientName: 'WEB', clientVersion: '2.20261201.00.00', hl: 'en' } } })
  const request = https.request(
    'https://www.youtube.com/youtubei/v1/visitor_id?prettyPrint=false',
    {
      method: 'POST',
      timeout: 10000,
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(body),
        Origin: 'https://www.youtube.com',
        Referer: 'https://www.youtube.com/',
      },
    },
    response => {
      let text = ''
      response.setEncoding('utf8')
      response.on('data', (part: string) => { text += part })
      response.on('end', () => message.respond({
        returnValue: true,
        status: response.statusCode || 0,
        hasVisitorData: text.indexOf('visitorData') !== -1,
      }))
    },
  )
  request.on('timeout', () => request.destroy(new Error('timeout')))
  request.on('error', (error: Error) => message.respond({ returnValue: false, errorText: error.message }))
  request.end(body)
})
