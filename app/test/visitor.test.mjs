import assert from 'node:assert/strict'
import { test } from 'node:test'
import { avoidExperiment, isInExperiment } from '../src/visitor.ts'

const PLAYER = 'https://www.youtube.com/youtubei/v1/player?prettyPrint=false&alt=json'
const VISITOR = 'https://www.youtube.com/youtubei/v1/visitor_id?prettyPrint=false'
const answer = fexp => JSON.stringify({ streamingData: { adaptiveFormats: [{ url: `https://r1.googlevideo.com/x?a=1&fexp=${fexp}&c=VISIONOS` }] } })
const BAD = answer('51331020%2C52227522%2C51552689')
const GOOD = answer('51331020%2C51552689')

/** Plays YouTube: visitor n gets the n-th answer. */
function setUp(answers) {
  const visitors = []
  let issued = 0
  const fetch = avoidExperiment(async (url, init) => {
    if (url === VISITOR) return Response.json({ responseContext: { visitorData: `visitor${++issued}` } })
    const visitor = new Headers(init.headers).get('x-goog-visitor-id')
    assert.equal(JSON.parse(init.body).context.client.visitorData, visitor)
    visitors.push(visitor)
    const next = answers[visitors.length - 1]
    return typeof next === 'number' ? new Response('', { status: next }) : new Response(next)
  })
  const play = async (clientName = 'VISIONOS') => {
    const first = await fetch(VISITOR, { method: 'POST', body: JSON.stringify({ context: { client: { clientName: 'WEB' } } }) })
    const { visitorData } = (await first.json()).responseContext
    return (await fetch(PLAYER, {
      method: 'POST',
      headers: { 'X-Goog-Visitor-Id': visitorData },
      body: JSON.stringify({ videoId: 'v', context: { client: { clientName, visitorData } } }),
    })).text()
  }
  return { play, visitors }
}

test('recognizes the experiment', () => {
  for (const text of [BAD, BAD.replaceAll('&', '\\u0026'), answer('52227522'), answer('1,52227522')]) assert.equal(isInExperiment(text), true, text)
  for (const text of [GOOD, answer('522275221'), answer('152227522'), '{"id":"52227522"}']) assert.equal(isInExperiment(text), false, text)
})

test('asks only once when the streams are fine', async () => {
  const { play, visitors } = setUp([GOOD])
  assert.equal(await play(), GOOD)
  assert.deepEqual(visitors, ['visitor1'])
})

test('asks as other visitors until the streams are fine', async () => {
  const { play, visitors } = setUp([BAD, BAD, GOOD])
  assert.equal(await play(), GOOD)
  assert.deepEqual(visitors, ['visitor1', 'visitor2', 'visitor3'])
})

test('gives up after a few visitors, or on an error, with a readable answer', async () => {
  const all = setUp([BAD, BAD, BAD, BAD, GOOD])
  assert.equal(await all.play(), BAD)
  assert.equal(all.visitors.length, 4)
  const refused = setUp([BAD, 403, GOOD])
  assert.equal(await refused.play(), BAD)
  assert.equal(refused.visitors.length, 2)
})

test('leaves other clients alone', async () => {
  const { play, visitors } = setUp([BAD, GOOD])
  assert.equal(await play('WEB'), BAD)
  assert.equal(visitors.length, 1)
})
