// Runs the built service against a stand-in for the TV's `webos-service` module.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import path from 'node:path'
import { after, before, test } from 'node:test'

const here = import.meta.dirname
let child
let base

before(async () => {
  child = spawn(process.env.PROBE_NODE ?? process.execPath, [
    '--require', path.join(here, 'fake-webos-service.cjs'),
    path.join(here, '../../../dist/tv-probe/service/service.js'),
  ], { stdio: ['ignore', 'inherit', 'inherit', 'ipc'] })
  const answer = await new Promise((resolve, reject) => {
    child.once('message', resolve)
    child.once('exit', code => reject(new Error(`service stopped with code ${code}`)))
    child.send({ method: 'start' })
  })
  assert.equal(answer.returnValue, true)
  assert.match(answer.node, /^v\d+/)
  base = answer.base
})
after(() => child.kill())

test('listens on loopback only', () => {
  assert.equal(new URL(base).hostname, '127.0.0.1')
})

test('refuses requests without the token', async () => {
  const response = await fetch(new URL('/wrong/bytes?n=1', base))
  assert.equal(response.status, 403)
  assert.equal(response.headers.get('access-control-allow-origin'), null)
})

test('serves only the listed files', async () => {
  assert.equal((await fetch(`${base}/frame.html`)).status, 200)
  assert.equal((await fetch(`${base}/service.js`)).status, 404)
  assert.equal((await fetch(`${base}/..%2Fservice.js`)).status, 404)
})

test('streams exactly the requested bytes and caps the size', async () => {
  const response = await fetch(`${base}/bytes?n=1000001`)
  assert.equal((await response.arrayBuffer()).byteLength, 1000001)
  const capped = await fetch(`${base}/bytes?n=999999999999`)
  assert.equal(capped.headers.get('content-length'), String(128 * 1024 * 1024))
  await capped.body.cancel()
})
