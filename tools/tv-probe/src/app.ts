// Measures what this TV offers to OpenTubeX and shows it on one screen, so a
// photo is enough to report it. The results are not sent anywhere, and no network
// address or account data is shown. Must run on Chromium 87.
const SERVICE = 'luna://io.github.djordanfilms.mellonprobe.service/'
const BACK_KEY = 461

type State = 'ok' | 'no' | 'info'
type Result = [State, string]
interface Bridge {
  onservicecallback: ((message: string) => void) | null
  call(uri: string, payload: string): void
}
declare const PalmServiceBridge: (new () => Bridge) | undefined

const results = document.getElementById('results')!
const yes = (value: string): Result => ['ok', value]
const no = (value: string): Result => ['no', value]
const info = (value: string): Result => ['info', value]
const describe = (error: unknown): string =>
  (error instanceof Error ? `${error.name}: ${error.message}` : String(error)).slice(0, 90)

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error(`no answer in ${ms / 1000} s`)), ms)),
  ])
}

async function check(name: string, run: () => Result | Promise<Result>): Promise<void> {
  const row = document.createElement('div')
  const cells = ['mark', 'name', 'value'].map(className => {
    const cell = document.createElement('div')
    cell.className = className
    row.appendChild(cell)
    return cell
  })
  const show = (state: State | 'wait', value: string): void => {
    row.className = `row ${state}`
    cells[0]!.textContent = { ok: 'OK', no: 'NO', info: 'INFO', wait: '…' }[state]
    cells[2]!.textContent = value
  }
  cells[1]!.textContent = name
  show('wait', '')
  results.appendChild(row)
  try {
    show(...await withTimeout(Promise.resolve().then(run), 20000))
  } catch (error) {
    show('no', describe(error))
  }
}

// A blocked read and a missing connection give the same error. A `no-cors`
// request also succeeds when only reading the answer is blocked.
async function fetchFromPage(url: string, init: RequestInit = {}): Promise<Result> {
  try {
    const response = await fetch(url, { ...init, credentials: 'omit' })
    return response.ok ? yes(`readable, HTTP ${response.status}`) : no(`readable, HTTP ${response.status}`)
  } catch {
    const reachable = await fetch(url, { mode: 'no-cors', credentials: 'omit' }).then(() => true, () => false)
    return no(reachable ? 'blocked by CORS' : 'no connection')
  }
}

function callService(method: string): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    if (typeof PalmServiceBridge === 'undefined') {
      reject(new Error('no service bridge'))
      return
    }
    const bridge = new PalmServiceBridge()
    bridge.onservicecallback = message => {
      const answer = JSON.parse(message) as Record<string, unknown>
      if (answer.returnValue === false) reject(new Error(String(answer.errorText)))
      else resolve(answer)
    }
    bridge.call(SERVICE + method, '{}')
  })
}

function startWorker(url: string): Promise<Result> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(url)
    worker.onmessage = () => resolve(yes('starts'))
    worker.onerror = () => reject(new Error('blocked'))
  })
}

function countLaunchesInIndexedDb(): Promise<Result> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('probe', 1)
    open.onupgradeneeded = () => open.result.createObjectStore('values')
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const store = open.result.transaction('values', 'readwrite').objectStore('values')
      const read = store.get('launches')
      read.onerror = () => reject(read.error)
      read.onsuccess = () => {
        const launches = (Number(read.result) || 0) + 1
        const write = store.put(launches, 'launches')
        write.onerror = () => reject(write.error)
        write.onsuccess = () => resolve(yes(`launch number ${launches}`))
      }
    }
  })
}

// The same steps and parameters as OpenTubeX's encrypted sync.
async function measureSyncCrypto(): Promise<Result> {
  const started = performance.now()
  const text = new TextEncoder().encode('probe')
  const material = await crypto.subtle.importKey('raw', text, 'PBKDF2', false, ['deriveKey'])
  const key = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', iterations: 600000, salt: new Uint8Array(16) },
    material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'],
  )
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, text)
  const decrypted = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, encrypted)
  if (new TextDecoder().decode(decrypted) !== 'probe') return no('wrong result')
  return yes(`works, key in ${Math.round(performance.now() - started)} ms`)
}

async function testCompression(): Promise<Result> {
  if (typeof CompressionStream === 'undefined') return no('missing')
  const packed = new Blob(['probe']).stream().pipeThrough(new CompressionStream('gzip'))
  const text = await new Response(packed.pipeThrough(new DecompressionStream('gzip'))).text()
  return text === 'probe' ? yes('works') : no('wrong result')
}

function listCodecs(): Result {
  const codecs: Array<[string, string]> = [
    ['H.264 1080p', 'video/mp4; codecs="avc1.640028"'],
    ['VP9 4K60', 'video/webm; codecs="vp09.00.51.08"'],
    ['VP9 HDR', 'video/webm; codecs="vp09.02.51.10.01.09.16.09.00"'],
    ['AV1 4K60', 'video/mp4; codecs="av01.0.13M.08"'],
    ['AV1 HDR', 'video/mp4; codecs="av01.0.13M.10.0.110.09.16.09.0"'],
    ['AAC', 'audio/mp4; codecs="mp4a.40.2"'],
    ['Opus', 'audio/webm; codecs="opus"'],
  ]
  if (typeof MediaSource === 'undefined') return no('no MediaSource')
  const missing = codecs.filter(([, type]) => !MediaSource.isTypeSupported(type)).map(([name]) => name)
  return missing.length === 0 ? yes('all: H.264, VP9, AV1, HDR, AAC, Opus') : no(`missing: ${missing.join(', ')}`)
}

async function measureLoopback(base: string): Promise<Result> {
  const size = 64 * 1024 * 1024
  const started = performance.now()
  const response = await fetch(`${base}/bytes?n=${size}`)
  const received = (await response.arrayBuffer()).byteLength
  if (received !== size) return no(`${received} of ${size} bytes`)
  return yes(`${Math.round(size * 8 / 1000 / (performance.now() - started))} Mbit/s`)
}

function testFrame(base: string): Promise<Result> {
  return new Promise(resolve => {
    addEventListener('message', event => {
      const data = event.data as { probeFrame?: boolean, secure: boolean, fetchOk: boolean, workerOk: boolean }
      if (data.probeFrame !== true) return
      const text = `secure ${data.secure}, files ${data.fetchOk}, worker ${data.workerOk}`
      resolve(data.secure && data.fetchOk && data.workerOk ? yes(text) : no(text))
    })
    const frame = document.createElement('iframe')
    frame.style.display = 'none'
    frame.src = `${base}/frame.html`
    document.body.appendChild(frame)
  })
}

function listenForKeys(): void {
  const line = document.getElementById('keys')!
  const seen: string[] = []
  let last = 0
  addEventListener('keydown', event => {
    if (event.keyCode === BACK_KEY && last === BACK_KEY) window.close()
    last = event.keyCode
    const label = `${event.key || '?'}=${event.keyCode}`
    if (seen.indexOf(label) === -1) seen.push(label)
    line.textContent = `Keys: ${seen.slice(-10).join('  ')}`
  })
}

async function run(): Promise<void> {
  listenForKeys()
  const engine = Number((/Chrome\/(\d+)/.exec(navigator.userAgent) || [])[1]) || 0
  await check('Chromium', () => engine >= 111 ? yes(String(engine)) : no(`${engine}, needs 111`))
  await check('Screen', () => info(`${innerWidth} × ${innerHeight}, ratio ${devicePixelRatio}`))
  await check('Processor, memory', () => info(
    `${navigator.hardwareConcurrency} cores, ${(navigator as { deviceMemory?: number }).deviceMemory || '?'} GB`))
  await check('App runs from', () => info(`${location.protocol} origin ${location.origin}`))
  await check('Secure context', () => isSecureContext ? yes('yes') : no('no'))
  await check('Read own files', async () => (await (await fetch('data.json')).json()).ok ? yes('works') : no('wrong file'))
  await check('Worker', () => startWorker('worker.js'))
  await check('IndexedDB', countLaunchesInIndexedDb)
  await check('Sync encryption', measureSyncCrypto)
  await check('Compression', testCompression)
  await check('WebAssembly', async () => {
    await WebAssembly.compile(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0]))
    return yes('works')
  })
  await check('Video and audio', listCodecs)
  await check('YouTube page direct', () => fetchFromPage('https://www.youtube.com/robots.txt'))
  await check('YouTube API direct', () => fetchFromPage('https://www.youtube.com/youtubei/v1/visitor_id?prettyPrint=false', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ context: { client: { clientName: 'WEB', clientVersion: '2.20261201.00.00', hl: 'en' } } }),
  }))
  await check('Sync server', () => fetchFromPage('https://sync.opentubex.org/health'))
  let base = ''
  await check('JS service', async () => {
    const answer = await callService('start')
    base = String(answer.base)
    return yes(`Node.js ${String(answer.node)}`)
  })
  const needsService = (test: () => Promise<Result>) => (): Result | Promise<Result> =>
    base === '' ? no('service did not start') : test()
  await check('App to service', needsService(() => measureLoopback(base)))
  await check('Page from service', needsService(() => testFrame(base)))
  await check('YouTube by service', needsService(async () => {
    const answer = await callService('youtube')
    return answer.hasVisitorData === true ? yes(`HTTP ${String(answer.status)}`) : no(`HTTP ${String(answer.status)}, no data`)
  }))
  document.getElementById('title')!.textContent = 'mellon probe: finished'
}

void run()

export {}
