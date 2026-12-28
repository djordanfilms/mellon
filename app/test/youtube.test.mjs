import assert from 'node:assert/strict'
import { test } from 'node:test'
import { routeYoutube, servicePath } from '../src/youtube.ts'

const BASE = 'http://127.0.0.1:18917/'

test('routes only YouTube', () => {
  assert.equal(servicePath('https://www.youtube.com/a?b=c#d', BASE), '/youtube/www.youtube.com/a?b=c')
  assert.equal(servicePath('https://r1.googlevideo.com/x', BASE), '/youtube/r1.googlevideo.com/x')
  for (const other of ['static/a.json', 'https://sync.opentubex.org/health', 'https://notyoutube.com/', 'http://www.youtube.com/', 'blob:https://www.youtube.com/1']) {
    assert.equal(servicePath(other, BASE), null, other)
  }
})

test('keeps method, headers and body, and shows the final address', async () => {
  const calls = []
  const fetch = routeYoutube(async (url, init) => {
    calls.push({ url: String(url), init })
    return new Response('x', { headers: { 'x-mellon-url': 'https://r2.googlevideo.com/x' } })
  }, BASE)
  const response = await fetch(new Request('https://r1.googlevideo.com/x', { method: 'POST', body: 'abc', headers: { range: 'bytes=0-1' } }))
  assert.equal(response.url, 'https://r2.googlevideo.com/x')
  assert.equal(calls[0].url, `${BASE}youtube/r1.googlevideo.com/x`)
  assert.equal(calls[0].init.method, 'POST')
  assert.equal(new TextDecoder().decode(calls[0].init.body), 'abc')
  assert.equal(calls[0].init.headers.get('range'), 'bytes=0-1')
  await fetch(new URL('https://www.youtube.com/'), { redirect: 'manual' })
  assert.equal(calls[1].init.headers.get('x-mellon-redirect'), 'manual')
})

test('leaves other requests alone', async () => {
  const init = { method: 'POST' }
  let call
  await routeYoutube(async (...args) => { call = args; return new Response() }, BASE)('https://sync.opentubex.org/', init)
  assert.deepEqual(call, ['https://sync.opentubex.org/', init])
})

test('can hold a request back, but no others', async () => {
  const order = []
  const fetch = routeYoutube(async url => { order.push(String(url)); return new Response() }, BASE,
    async path => { order.push(`before ${path}`) })
  await fetch('https://www.youtube.com/watch?v=1')
  await fetch('https://sync.opentubex.org/')
  assert.deepEqual(order, ['before /youtube/www.youtube.com/watch?v=1', `${BASE}youtube/www.youtube.com/watch?v=1`, 'https://sync.opentubex.org/'])
})
