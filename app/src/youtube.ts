// Sends OpenTubeX's requests to YouTube through mellon's service, see service/src/youtube.ts.
const HOSTS = /(^|\.)(youtube|googlevideo|ytimg|ggpht|googleusercontent)\.com$/

/** The service's path for a YouTube address, or null for every other address. */
export function servicePath(address: string, base: string): string | null {
  let url: URL
  try {
    url = new URL(address, base)
  } catch {
    return null
  }
  if (url.protocol !== 'https:' || url.port !== '' || !HOSTS.test(url.hostname)) return null
  return `/youtube/${url.hostname}${url.pathname}${url.search}`
}

type Fetch = typeof globalThis.fetch

/** `before` can delay a request, given its path and signal. */
export function routeYoutube(fetch: Fetch, base: string, before?: (path: string, signal?: AbortSignal | null) => Promise<void>): Fetch {
  return async (input, init) => {
    const original = input instanceof Request ? input : null
    const path = servicePath(original?.url ?? String(input), base)
    if (path === null) return fetch(input, init)
    await before?.(path, init?.signal ?? original?.signal)

    const method = init?.method ?? original?.method ?? 'GET'
    const headers = new Headers(init?.headers ?? original?.headers)
    if ((init?.redirect ?? original?.redirect) === 'manual') headers.set('x-mellon-redirect', 'manual')
    const response = await fetch(new URL(path, base), {
      method,
      headers,
      // A Request offers its body only as a stream, which HTTP/1.1 cannot upload.
      body: init?.body ?? (original?.body ? await original.arrayBuffer() : undefined),
      signal: init?.signal ?? original?.signal,
      cache: init?.cache ?? original?.cache,
      priority: init?.priority,
    })
    // OpenTubeX continues at the address that answered, so show YouTube's instead of the service's.
    const finalUrl = response.headers.get('x-mellon-url')
    if (finalUrl !== null) Object.defineProperty(response, 'url', { value: finalUrl })
    return response
  }
}
