// Runs in OpenTubeX's page before its own scripts and adds what webOS needs.
import { BACK_KEY, pressBack } from './back'
import { preferReducedMotion } from './motion'
import { hideControlsWhenIdle, listenToMediaKeys, pressBackOverVideo, stopAtPlayButton } from './player'
import { moveByRowsOnHome } from './rows'
import { isWatchPage, untilVideoStarts } from './startOrder'
import { avoidExperiment } from './visitor'
import { routeYoutube } from './youtube'

declare const navigation: {
  currentEntry: { index: number } | null
  entries(): Array<{ sameDocument: boolean }>
}

// OpenTubeX's browser extension sets this marker to say that YouTube can be
// reached without a server in between. Without it, the app would contact public
// Invidious servers. mellon's service does what the extension does.
Object.defineProperty(globalThis, 'opentubexExtension', { value: Object.freeze({ protocol: 1 }) })
window.fetch = avoidExperiment(routeYoutube(window.fetch.bind(window), location.href,
  async (path, signal) => { if (isWatchPage(path)) await untilVideoStarts(signal) }))
window.matchMedia = preferReducedMotion(window.matchMedia.bind(window))
hideControlsWhenIdle()
stopAtPlayButton()
listenToMediaKeys()
moveByRowsOnHome()

// The welcome tour of a new installation cannot be used with a remote.
try {
  localStorage.setItem('opentubex.tutorial.audience', 'completed')
} catch (error) {
  console.error('Could not skip the welcome tour', error)
}

type TvWindow = Window & { webOSSystem?: { platformBack?: () => void } }

const OPEN_LAYERS = 'dialog[open], [role="dialog"], [role="menu"], [role="listbox"], .topNav.phoneSearchOpen, .ftVideoPlayer.fullWindow'

/** Returns whether something used the key. */
function pressEscape(): boolean {
  const escape = new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true })
  return !(document.activeElement ?? document.body).dispatchEvent(escape)
}

function closeOpenLayer(): boolean {
  if (pressBackOverVideo(pressEscape)) return true
  const open = Array.from(document.querySelectorAll(OPEN_LAYERS)).some(layer => layer.checkVisibility())
  return pressEscape() || open
}

addEventListener('keydown', event => {
  if (event.keyCode !== BACK_KEY) return
  event.preventDefault()
  event.stopImmediatePropagation()
  if (event.repeat) return
  pressBack({
    closeOpenLayer,
    // An entry of another document would load the whole app again.
    canGoBack: () => navigation.entries()[(navigation.currentEntry?.index ?? 0) - 1]?.sameDocument === true,
    goBack: () => history.back(),
    // The TV's own functions belong to the outer page, see frame.ts.
    leaveApp: () => (top as TvWindow | null)?.webOSSystem?.platformBack?.(),
  })
}, true)

// OpenTubeX moves right only to something level with the focus. A short
// settings page, such as Sync, has nothing beside most of the categories, so
// the remote could not enter it. Then this enters the page at its first control.
addEventListener('keydown', event => {
  const category = document.activeElement
  if (event.key !== 'ArrowRight' || !category?.matches('.settingsMenu button')) return
  // After OpenTubeX has handled the key.
  setTimeout(() => {
    if (document.activeElement !== category) return
    const controls = document.querySelectorAll<HTMLElement>(
      '.settingsContentPane :is(a[href], button, input, select, textarea, [tabindex="0"]):not(:disabled)')
    const first = Array.from(controls).find(control => control.tabIndex >= 0 && control.checkVisibility())
    first?.focus({ focusVisible: true } as FocusOptions)
    first?.scrollIntoView({ block: 'nearest' })
  })
}, true)
