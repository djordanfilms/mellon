// Stand-in for the TV's `webos-service` module, controlled over IPC:
// { id, method, isSubscription } calls a method, { cancel: id } ends its subscription.
const Module = require('node:module')

const methods = new Map()
class Service {
  register(name, onRequest, onCancel) { methods.set(name, { onRequest, onCancel }) }

  activityManager = {
    create: (name, callback) => { process.send?.({ activity: 'created' }); callback({ name }) },
    complete: () => process.send?.({ activity: 'completed' }),
  }
}

const load = Module._load
Module._load = (request, ...rest) => request === 'webos-service' ? Service : load(request, ...rest)

const calls = new Map()
process.on('message', ({ id, method, isSubscription = false, cancel }) => {
  if (cancel !== undefined) {
    const call = calls.get(cancel)
    call.onCancel?.(call.message)
    return
  }
  const { onRequest, onCancel } = methods.get(method)
  const message = { uniqueToken: String(id), isSubscription, respond: answer => process.send({ id, answer }) }
  calls.set(id, { message, onCancel })
  onRequest(message)
})

// `node -r service/test/fake-webos-service.cjs dist/mellon/service/service.js`
// opens the app in a desktop browser without a TV.
if (!process.send) setImmediate(() => methods.get('start').onRequest({ respond: answer => console.log(answer) }))
