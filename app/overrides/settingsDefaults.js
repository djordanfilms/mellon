// Wraps OpenTubeX's src/settingsDefaults.js in mellon's build.
import { createDefaultSettings as createUpstreamDefaults } from '../../upstream/src/settingsDefaults.js'

export * from '../../upstream/src/settingsDefaults.js'

export function createDefaultSettings(options) {
  return {
    ...createUpstreamDefaults(options),
    // It would offer OpenTubeX releases, which cannot be installed on a TV.
    checkForUpdates: false,
    // OpenTubeX starts with 1080p. Phones and computers keep their own quality.
    defaultQuality: '2160',
    syncServerSettingsExcluded: ['defaultQuality'],
  }
}
