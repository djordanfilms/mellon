// Runs the built service against a stand-in for the TV's `webos-service` module.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import http from 'node:http'
import path from 'node:path'
import { after, before, test } from 'node:test'

const here = import.meta.dirname
let child
let url
let nextId = 0

const call = method => new Promise(resolve => {
  const id = ++nextId
  child.on('message', function listener(message) {
    if (message.id !== id) return
    child.off('message', listener)
    resolve(message.answer)
  })
  child.send({ id, method })
})

// fetch() cleans paths and sets the Host header itself.
const rawStatus = (requestPath, options = {}) => new Promise((resolve, reject) => {
  const { hostname, port } = new URL(url)
  http.request({ hostname, port, path: requestPath, ...options }, response => {
    response.resume()
    resolve(response.statusCode)
  }).on('error', reject).end()
})

before(async () => {
  child = spawn(process.execPath, [
    '--require', path.join(here, 'fake-webos-service.cjs'),
    path.join(here, '../../dist/mellon/service/service.js'),
  ], { stdio: ['ignore', 'inherit', 'inherit', 'ipc'] })
  const answer = await call('start')
  assert.equal(answer.returnValue, true, answer.errorText)
  url = answer.url
})
after(() => child.kill())

test('keeps its address, because the library belongs to it', async () => {
  assert.equal(url, 'http://127.0.0.1:18917/mellon.html')
  assert.equal((await call('start')).url, url)
})

test('serves OpenTubeX with the shell in front of it', async () => {
  assert.match(await (await fetch(url)).text(), /mellon-frame\.js/)
  const response = await fetch(new URL('/', url))
  assert.match(response.headers.get('content-type'), /^text\/html/)
  const html = await response.text()
  assert.ok(html.indexOf('mellon-shell.js') < html.search(/web\.[0-9a-f]+\.js/))
  assert.doesNotMatch(html, /register-service-worker/)
  const script = await fetch(new URL('mellon-shell.js', url))
  assert.equal(script.headers.get('content-type'), 'text/javascript')
  assert.equal(script.headers.get('cache-control'), 'no-store')
})

test('lets the browser keep files with a hash in their name', async () => {
  const [name] = (await (await fetch(new URL('/', url))).text()).match(/web\.[0-9a-f]+\.js/)
  assert.match((await fetch(new URL(name, url))).headers.get('cache-control'), /immutable/)
})

test('serves nothing outside its folder', async () => {
  for (const requestPath of ['/../service.js', '/..%2Fservice.js', '/%2e%2e/package.json', '/%', '/%00', '/static']) {
    assert.equal(await rawStatus(requestPath), 404, requestPath)
  }
})

test('refuses other host names and methods', async () => {
  assert.equal(await rawStatus('/', { headers: { host: 'example.com:18917' } }), 403)
  assert.equal(await rawStatus('/', { method: 'POST' }), 405)
})
