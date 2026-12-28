// YouTube puts some visitors into an experiment in which streams stop after
// about a minute. OpenTubeX notices this and asks once more as another visitor.
// If that one is in the experiment too, it turns to streams that need a token,
// which the web version cannot get, and the page stays without a player and
// without a message. On the TV that was about one start in ten. So this asks
// as a few more visitors before OpenTubeX sees the answer.
type Fetch = typeof globalThis.fetch

const PLAYER = 'https://www.youtube.com/youtubei/v1/player'
const VISITOR = 'https://www.youtube.com/youtubei/v1/visitor_id?prettyPrint=false'
// The same experiment as in upstream/src/renderer/helpers/api/visionos-streams.js
const EXPERIMENT = /[?&]fexp=(?:[^&"\\]*(?:,|%2C))?52227522(?!\d)/i
const FURTHER_VISITORS = 3

export const isInExperiment = (answer: string): boolean => EXPERIMENT.test(answer.replaceAll('\\u0026', '&'))

async function getVisitor(fetch: Fetch, client: unknown, signal?: AbortSignal | null): Promise<string> {
  const response = await fetch(VISITOR, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ context: { client } }),
    credentials: 'omit',
    signal,
  })
  const visitor: unknown = (await response.json()).responseContext?.visitorData
  if (!response.ok || typeof visitor !== 'string') throw new Error(`No visitor, HTTP ${response.status}`)
  return visitor
}

/** Repeats a request for a video's streams as another visitor while the answer belongs to the experiment. */
export function avoidExperiment(fetch: Fetch): Fetch {
  // The client that OpenTubeX itself asks for visitors with
  let client: unknown
  return async (input, init) => {
    const response = await fetch(input, init)
    if (typeof input !== 'string' || typeof init?.body !== 'string') return response
    if (input === VISITOR) client = JSON.parse(init.body).context?.client
    if (!input.startsWith(PLAYER) || client === undefined) return response
    let answer = response
    try {
      const body = JSON.parse(init.body)
      if (body.context?.client?.clientName !== 'VISIONOS') return response
      for (let i = 0; i < FURTHER_VISITORS && answer.ok && isInExperiment(await answer.clone().text()); i++) {
        const visitor = await getVisitor(fetch, client, init.signal)
        body.context.client.visitorData = visitor
        const headers = new Headers(init.headers)
        headers.set('X-Goog-Visitor-Id', visitor)
        const next = await fetch(input, { ...init, headers, body: JSON.stringify(body) })
        if (!next.ok) break
        answer = next
      }
    } catch (error) {
      console.warn('Could not ask YouTube as another visitor', error)
    }
    return answer
  }
}
