import assert from 'node:assert/strict'
import http from 'node:http'
import { after, before, beforeEach, test } from 'node:test'
import { gzipSync } from 'node:zlib'
import { createYoutubeProxy, requestHeaders, targetOf } from '../src/youtube.ts'

// Stands in for YouTube. The proxy's requests are sent here instead.
let seen
let answer
const listen = server => new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve(server.address().port)))
const fake = http.createServer(async (request, response) => {
  const body = []
  for await (const part of request) body.push(part)
  seen.push({ method: request.method, url: request.url, host: request.headers['x-test-host'], headers: request.headers, body: Buffer.concat(body).toString() })
  answer(request, response)
})
let proxy
let base
before(async () => {
  const port = await listen(fake)
  const send = (url, options, onResponse) => http.request({
    hostname: '127.0.0.1', port, path: url.pathname + url.search, method: options.method, headers: { ...options.headers, 'x-test-host': url.hostname },
  }, onResponse)
  proxy = http.createServer(createYoutubeProxy(send))
  base = `http://127.0.0.1:${await listen(proxy)}`
})
beforeEach(() => {
  seen = []
  answer = (_, response) => response.end('ok')
})
after(() => { fake.close(); proxy.close(); fake.closeAllConnections(); proxy.closeAllConnections() })

const ask = (path, { headers, ...options } = {}, body) => new Promise((resolve, reject) => {
  const request = http.request(base + path, { ...options, headers: { 'sec-fetch-site': 'same-origin', ...headers } }, async response => {
    const parts = []
    for await (const part of response) parts.push(part)
    resolve({ status: response.statusCode, headers: response.headers, body: Buffer.concat(parts) })
  })
  request.on('error', reject)
  request.end(body)
})

test('allows only YouTube over https', () => {
  assert.equal(targetOf('/youtube/www.youtube.com/watch?v=1').href, 'https://www.youtube.com/watch?v=1')
  assert.equal(targetOf('/youtube/rr1---sn-x.googlevideo.com/videoplayback').hostname, 'rr1---sn-x.googlevideo.com')
  for (const path of ['example.com/', 'youtube.com.example.com/', 'notyoutube.com/', 'www.youtube.com:8080/', 'www.youtube.com@example.com/',
    'a:b@www.youtube.com/', '127.0.0.1/', '/www.youtube.com/', '']) {
    const target = targetOf(`/youtube/${path}`)
    assert.ok(target === null || target.hostname === 'www.youtube.com' && target.port === '' && target.username === '', path)
  }
  assert.equal(targetOf('/youtube/www.youtube.com@example.com/'), null)
})

test('sends the headers that the browser extension sets, and nothing private', () => {
  const headers = requestHeaders(new URL('https://www.youtube.com/youtubei/v1/player'), {
    host: '127.0.0.1', cookie: 'a=b', authorization: 'x', origin: 'http://127.0.0.1', referer: 'http://127.0.0.1/', 'sec-fetch-site': 'same-origin',
    'user-agent': 'SmartTV', 'x-mellon-redirect': 'manual', 'content-type': 'application/json', range: 'bytes=0-1', 'x-goog-visitor-id': 'v',
  })
  assert.doesNotMatch(headers['user-agent'], /SmartTV|Web0S/)
  delete headers['user-agent']
  assert.deepEqual(headers, {
    'content-type': 'application/json', range: 'bytes=0-1', 'x-goog-visitor-id': 'v',
    origin: 'https://www.youtube.com', referer: 'https://www.youtube.com/', 'x-youtube-bootstrap-logged-in': 'false',
  })
  assert.equal(requestHeaders(new URL('https://www.youtube.com/api/timedtext?v=1'), {}).referer, 'https://www.youtube.com/sw.js')
  assert.equal(requestHeaders(new URL('https://a.googlevideo.com/'), {})['x-youtube-bootstrap-logged-in'], undefined)
})

test('passes the body on and the answer back unchanged', async () => {
  const packed = gzipSync('hello')
  answer = (_, response) => response.writeHead(206, { 'content-encoding': 'gzip', 'content-range': 'bytes 0-1/2', 'set-cookie': 'a=b' }).end(packed)
  const result = await ask('/youtube/www.youtube.com/youtubei/v1/player?x=1', { method: 'POST' }, '{"a":1}')
  assert.deepEqual([seen[0].method, seen[0].url, seen[0].body], ['POST', '/youtubei/v1/player?x=1', '{"a":1}'])
  assert.equal(result.status, 206)
  assert.deepEqual(result.body, packed)
  assert.equal(result.headers['content-encoding'], 'gzip')
  assert.equal(result.headers['set-cookie'], undefined)
  assert.equal(result.headers['x-mellon-url'], 'https://www.youtube.com/youtubei/v1/player?x=1')
})

test('follows redirects between video servers only', async () => {
  answer = (request, response) => request.url === '/a'
    ? response.writeHead(302, { location: 'https://r2.googlevideo.com/b' }).end()
    : response.end('video')
  const result = await ask('/youtube/r1.googlevideo.com/a')
  assert.equal(result.body.toString(), 'video')
  assert.equal(seen[1].host, 'r2.googlevideo.com')
  assert.equal(result.headers['x-mellon-url'], 'https://r2.googlevideo.com/b')

  answer = (_, response) => response.writeHead(302, { location: 'https://example.com/' }).end()
  assert.equal((await ask('/youtube/r1.googlevideo.com/a')).status, 502)
})

test('shows a redirect to the page when it asks for that', async () => {
  answer = (_, response) => response.writeHead(302, { location: 'https://www.youtube.com/sorry' }).end()
  const result = await ask('/youtube/www.youtube.com/', { headers: { 'x-mellon-redirect': 'manual' } })
  assert.equal(result.status, 302)
  assert.equal(result.headers.location, undefined)
})

test('refuses other websites and methods', async () => {
  assert.equal((await ask('/youtube/www.youtube.com/', { headers: { 'sec-fetch-site': 'cross-site' } })).status, 403)
  assert.equal((await ask('/youtube/www.youtube.com/', { method: 'DELETE' })).status, 405)
  assert.equal((await ask('/youtube/example.com/')).status, 403)
  assert.equal(seen.length, 0)
})

test('stops loading when the page gives up', async () => {
  const stopped = new Promise(resolve => {
    answer = (_, response) => { response.write('start'); response.on('close', resolve) }
  })
  const request = http.get(`${base}/youtube/r1.googlevideo.com/a`, { headers: { 'sec-fetch-site': 'same-origin' } }, response => {
    response.once('data', () => request.destroy())
  })
  request.on('error', () => {})
  await stopped
})
