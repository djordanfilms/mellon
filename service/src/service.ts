// mellon's JS service. It runs on the TV next to the app.
import * as path from 'node:path'
import { createAppServer } from './server'

interface Message {
  uniqueToken: string
  isSubscription: boolean
  respond(payload: Record<string, unknown>): void
}
interface WebosService {
  register(method: string, onRequest: (message: Message) => void, onCancel?: (message: Message) => void): void
  activityManager: {
    create(name: string, callback: (activity: unknown) => void): void
    complete(activity: unknown, callback?: () => void): void
  }
}
// Provided by webOS on the TV, not an npm dependency.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const Service = require('webos-service') as new (name: string) => WebosService

// The browser keeps the library per address, port included. Changing this
// number would make every library on the TV disappear.
const PORT = 18917
// Time for the page to load and subscribe, and to subscribe again after a reload.
const GRACE_MS = 60000

const service = new Service('io.github.djordanfilms.mellon.service')
const server = createAppServer(path.join(__dirname, 'web'))
const pages = new Set<string>()
let activity: unknown = null
let stopTimer: NodeJS.Timeout | undefined

// webOS stops a service after five idle seconds unless an activity is running.
function stayAwake(): void {
  clearTimeout(stopTimer)
  if (activity === null) service.activityManager.create('mellon', created => { activity = created })
}

function sleepWhenUnused(): void {
  clearTimeout(stopTimer)
  stopTimer = setTimeout(() => {
    if (pages.size > 0 || activity === null) return
    service.activityManager.complete(activity)
    activity = null
  }, GRACE_MS)
}

let listening: Promise<void> | undefined
function listen(): Promise<void> {
  listening ??= new Promise<void>((resolve, reject) => {
    server.once('error', reject)
    server.listen(PORT, '127.0.0.1', resolve)
  }).catch(error => {
    listening = undefined
    throw error
  })
  return listening
}

service.register('start', message => {
  stayAwake()
  listen().then(
    () => message.respond({ returnValue: true, url: `http://127.0.0.1:${PORT}/mellon.html` }),
    (error: Error) => message.respond({ returnValue: false, errorText: error.message }),
  )
  if (pages.size === 0) sleepWhenUnused()
})

service.register('keepAlive', message => {
  if (message.isSubscription) {
    pages.add(message.uniqueToken)
    stayAwake()
  }
  message.respond({ returnValue: true, subscribed: message.isSubscription })
}, message => {
  pages.delete(message.uniqueToken)
  if (pages.size === 0) sleepWhenUnused()
})
