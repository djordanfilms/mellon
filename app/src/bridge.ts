// Calls to mellon's own JS service over webOS' message bus.
const SERVICE = 'luna://io.github.djordanfilms.mellon.service/'

interface Bridge {
  onservicecallback: ((message: string) => void) | null
  call(uri: string, payload: string): void
}
declare const PalmServiceBridge: (new () => Bridge) | undefined

export type Answer = Record<string, unknown>

/** Returns the bridge, which must stay referenced for as long as answers are expected, or null outside webOS. */
export function callService(method: string, payload: Answer, onAnswer: (answer: Answer) => void): Bridge | null {
  if (typeof PalmServiceBridge === 'undefined') return null
  const bridge = new PalmServiceBridge()
  bridge.onservicecallback = message => onAnswer(JSON.parse(message) as Answer)
  bridge.call(SERVICE + method, JSON.stringify(payload))
  return bridge
}
