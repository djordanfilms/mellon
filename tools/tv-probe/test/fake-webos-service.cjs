// Stand-in for the module that webOS provides to JS services.
const Module = require('module')

const methods = {}
class Service {
  constructor() {
    this.activityManager = { create: (_name, callback) => callback({}) }
  }

  register(name, handler) {
    methods[name] = handler
  }
}

const load = Module._load
Module._load = function (request, ...rest) {
  return request === 'webos-service' ? Service : load.call(this, request, ...rest)
}

process.on('message', ({ id, method }) => {
  methods[method]({ payload: {}, respond: answer => process.send({ id, ...answer }) })
})
