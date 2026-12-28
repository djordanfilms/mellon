// OpenTubeX's own web build with two modules replaced, so that upstream/ stays unchanged.
const { createRequire } = require('node:module')
const path = require('node:path')

// Rspack is installed for OpenTubeX, not for mellon.
const upstreamRequire = createRequire(path.join(__dirname, '../upstream/_scripts/rspack/web.config.js'))
const config = upstreamRequire('./web.config.js')
const { rspack } = upstreamRequire('@rspack/core')

const overrides = path.join(__dirname, 'overrides')
const replace = (pattern, file) => new rspack.NormalModuleReplacementPlugin(pattern, resource => {
  // The override itself imports the original.
  if (!resource.context.startsWith(overrides)) resource.request = path.join(overrides, file)
})

config.plugins.push(
  replace(/\/helpers\/television(\.js)?$/, 'television.js'),
  replace(/\/settingsDefaults(\.js)?$/, 'settingsDefaults.js'),
)

module.exports = config
