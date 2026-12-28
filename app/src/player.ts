// Lets the remote put away the controls over a video. OpenTubeX keeps them for
// as long as one of them has the focus, and its Back button only shows them or
// leaves the video.
const PLAYER = '.ftVideoPlayer.fullWindow'
const CONTROLS = '.shaka-controls-container'
// These close with Escape or on their own Back button, as before.
const PANELS = [
  'dialog[open]', '.fullscreenDockSheet > .open', '.shaka-overflow-menu:not(.shaka-hidden)', '.shaka-settings-menu:not(.shaka-hidden)',
].join(', ')
const HIDE_AFTER_MS = 4000

export interface PlayerState {
  panelOpen: boolean
  controlFocused: boolean
  controlsShown: boolean
  paused: boolean
}

/** What Back does over a video. Each step gets closer to leaving it, so Back never goes round in circles. */
export function backOverVideo(state: PlayerState): 'close panel' | 'hide controls' | 'leave video' {
  if (state.panelOpen) return 'close panel'
  // While paused, OpenTubeX may keep showing the controls.
  if (state.controlFocused || (state.controlsShown && !state.paused)) return 'hide controls'
  return 'leave video'
}

const findPlayer = (): HTMLElement | null => document.querySelector<HTMLElement>(PLAYER)

function read(player: HTMLElement): PlayerState {
  const focused = document.activeElement
  return {
    panelOpen: Array.from(document.querySelectorAll(PANELS)).some(panel => panel.checkVisibility()),
    controlFocused: focused !== player && player.contains(focused),
    controlsShown: player.dataset.playerControlsShown === 'true',
    paused: player.querySelector('video')?.paused !== false,
  }
}

function hideControls(player: HTMLElement): void {
  player.focus({ preventScroll: true, focusVisible: true } as FocusOptions)
  // OpenTubeX shows the controls once more when they lose the focus.
  setTimeout(() => player.querySelector(CONTROLS)?.removeAttribute('shown'), 50)
}

/** Handles Back over a video. Returns false when it is left to the page. */
export function pressBackOverVideo(pressEscape: () => void): boolean {
  const player = findPlayer()
  if (player === null) return false
  switch (backOverVideo(read(player))) {
    case 'close panel':
      return false
    case 'hide controls':
      hideControls(player)
      return true
    case 'leave video':
      // OpenTubeX shows the controls at the first Escape and leaves at the second.
      pressEscape()
      pressEscape()
      return true
  }
}

let timer: ReturnType<typeof setTimeout> | undefined

/** Hides the controls some seconds after the last key, while the video plays. */
export function hideControlsWhenIdle(): void {
  addEventListener('keydown', () => {
    clearTimeout(timer)
    if (findPlayer() === null) return
    timer = setTimeout(() => {
      const player = findPlayer()
      if (player === null) return
      const state = read(player)
      if (state.controlFocused && !state.panelOpen && !state.paused) hideControls(player)
    }, HIDE_AFTER_MS)
  }, true)
}

export type PlayerRow = 'timeline' | 'suggestions' | null

/**
 * Whether the key moves to the play button. OpenTubeX goes to whatever is
 * exactly above or below the focus. From the middle of the screen that skips
 * the row of buttons, which has nothing there.
 */
export const movesToPlayButton = (key: string, row: PlayerRow): boolean =>
  (key === 'ArrowDown' && row === 'timeline') || (key === 'ArrowUp' && row === 'suggestions')

function focusedRow(player: HTMLElement): PlayerRow {
  const focused = document.activeElement
  if (focused === null || !player.contains(focused)) return null
  if (focused.closest('.shaka-seek-bar-container') !== null) return 'timeline'
  return focused.closest('.watchTvUpNext') !== null ? 'suggestions' : null
}

export function stopAtPlayButton(): void {
  addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    const player = findPlayer()
    if (player === null || !movesToPlayButton(event.key, focusedRow(player)) || read(player).panelOpen) return
    const button = player.querySelector<HTMLElement>('.shaka-controls-button-panel > .shaka-play-button')
    if (button?.checkVisibility({ visibilityProperty: true }) !== true) return
    event.preventDefault()
    event.stopPropagation()
    button.focus({ preventScroll: true, focusVisible: true } as FocusOptions)
  }, true)
}

/** What a key does to the video. LG's Magic Remote has no such keys, but LG's other remotes do. */
export function mediaKeyAction(keyCode: number): 'play' | 'pause' | null {
  if (keyCode === 415) return 'play'
  return keyCode === 19 ? 'pause' : null
}

export function listenToMediaKeys(): void {
  addEventListener('keydown', event => {
    const action = mediaKeyAction(event.keyCode)
    const video = document.querySelector<HTMLVideoElement>('.ftVideoPlayer video')
    if (action === null || video === null) return
    event.preventDefault()
    event.stopPropagation()
    if (action === 'pause') video.pause()
    else video.play().catch((error: unknown) => console.warn('Could not play', error))
  }, true)
}
