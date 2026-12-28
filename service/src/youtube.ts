// Forwards the app's requests to YouTube and streams the answers back. A web
// page may neither read YouTube's answers nor set these headers itself. On the
// desktop, OpenTubeX's browser extension does this (upstream/browser-extension/rules.json).
import * as http from 'node:http'
import * as https from 'node:https'
import { pipeline } from 'node:stream'

export const PREFIX = '/youtube/'
const HOSTS = ['youtube.com', 'googlevideo.com', 'ytimg.com', 'ggpht.com', 'googleusercontent.com']
const MAX_REDIRECTS = 5
const IDLE_MS = 30000

// The TV's own name in this header would get YouTube's TV pages, which
// OpenTubeX cannot read. Its mobile apps send a desktop browser's name too.
const USER_AGENT = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/132.0.0.0 Safari/537.36'

const isOn = (host: string, domain: string): boolean => host === domain || host.endsWith(`.${domain}`)

/** The address behind a request path such as /youtube/www.youtube.com/robots.txt, or null if it is not allowed. */
export function targetOf(requestUrl: string): URL | null {
  if (!requestUrl.startsWith(PREFIX)) return null
  return allowed(`https://${requestUrl.slice(PREFIX.length)}`)
}

function allowed(address: string | URL, base?: URL): URL | null {
  let url: URL
  try {
    url = new URL(address, base)
  } catch {
    return null
  }
  const ok = url.protocol === 'https:' && url.port === '' && url.username === '' && url.password === '' &&
    HOSTS.some(domain => isOn(url.hostname, domain))
  return ok ? url : null
}

const DROPPED_REQUEST_HEADERS = /^(host|connection|keep-alive|transfer-encoding|upgrade|te|trailer|cookie|authorization|origin|referer|user-agent|dnt|sec-.*|proxy-.*|x-mellon-.*)$/

export function requestHeaders(url: URL, original: http.IncomingHttpHeaders): http.OutgoingHttpHeaders {
  const headers: http.OutgoingHttpHeaders = {}
  for (const [name, value] of Object.entries(original)) {
    if (value !== undefined && !DROPPED_REQUEST_HEADERS.test(name)) headers[name] = value
  }
  headers['user-agent'] = USER_AGENT
  headers.origin = 'https://www.youtube.com'
  headers.referer = 'https://www.youtube.com/'
  if (isOn(url.hostname, 'youtube.com')) headers['x-youtube-bootstrap-logged-in'] = 'false'
  if (url.hostname === 'www.youtube.com' && url.pathname === '/api/timedtext') headers.referer = 'https://www.youtube.com/sw.js'
  return headers
}

const DROPPED_RESPONSE_HEADERS = /^(connection|keep-alive|transfer-encoding|upgrade|trailer|set-cookie|location|alt-svc|strict-transport-security|content-security-policy.*|report-to|reporting-endpoints|nel|clear-site-data|access-control-.*|cross-origin-.*)$/

function responseHeaders(url: URL, original: http.IncomingHttpHeaders): http.OutgoingHttpHeaders {
  const headers: http.OutgoingHttpHeaders = {}
  for (const [name, value] of Object.entries(original)) {
    if (value !== undefined && !DROPPED_RESPONSE_HEADERS.test(name)) headers[name] = value
  }
  // The page needs the final address, for example to continue at the same video server.
  headers['x-mellon-url'] = url.href
  return headers
}

type Send = (url: URL, options: https.RequestOptions, onResponse: (response: http.IncomingMessage) => void) => http.ClientRequest

const agent = new https.Agent({ keepAlive: true, maxSockets: 32 })

export function createYoutubeProxy(send: Send = https.request) {
  return (request: http.IncomingMessage, response: http.ServerResponse): void => {
    const fail = (status: number): void => {
      if (response.headersSent) response.destroy()
      else response.writeHead(status).end()
    }
    // Browsers set this header themselves, so other websites cannot use the service.
    if (request.headers['sec-fetch-site'] !== 'same-origin') return fail(403)
    const method = request.method ?? 'GET'
    if (!['GET', 'HEAD', 'POST'].includes(method)) return fail(405)
    const target = targetOf(request.url ?? '')
    if (target === null) return fail(403)
    const follow = request.headers['x-mellon-redirect'] !== 'manual'

    let current: http.ClientRequest | undefined
    // The page gave up, for example because another video was opened.
    response.on('close', () => { if (!response.writableFinished) current?.destroy() })

    const forward = (url: URL, redirects: number): void => {
      current = send(url, { method, agent, headers: requestHeaders(url, request.headers) }, answer => {
        const status = answer.statusCode ?? 502
        const location = answer.headers.location
        // A sent body is gone, so only requests without one can be repeated elsewhere.
        if (follow && method !== 'POST' && status >= 300 && status < 400 && location !== undefined) {
          answer.resume()
          const next = allowed(location, url)
          if (next === null || redirects >= MAX_REDIRECTS) return fail(502)
          return forward(next, redirects + 1)
        }
        response.writeHead(status, responseHeaders(url, answer.headers))
        pipeline(answer, response, () => {})
      })
      const sent = current
      sent.setTimeout(IDLE_MS, () => sent.destroy(new Error('timeout')))
      sent.on('error', () => { if (!response.destroyed) fail(502) })
      if (method === 'POST') request.pipe(sent)
      else sent.end()
    }
    forward(target, 0)
  }
}
