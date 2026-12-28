// Shows OpenTubeX enlarged. At the TV's 1920 × 1080 its text is too small, and
// the 1280 × 720 mode of webOS is blurry, because the TV stretches the finished
// picture. Zooming the frame lays the page out at 1280 × 720 but draws every
// pixel of the screen.
import { callService } from './bridge'

const LAYOUT_WIDTH = 1280

const frame = document.getElementById('app') as HTMLIFrameElement

function fit(): void {
  const zoom = innerWidth / LAYOUT_WIDTH
  frame.style.zoom = String(zoom)
  frame.style.width = `${LAYOUT_WIDTH}px`
  frame.style.height = `${innerHeight / zoom}px`
}
fit()
addEventListener('resize', fit)

// The remote's keys only reach the page that has the focus.
const focusApp = (): void => frame.contentWindow?.focus()
frame.addEventListener('load', focusApp)
addEventListener('focus', focusApp)
document.addEventListener('visibilitychange', () => { if (!document.hidden) focusApp() })

// The service stops when no page holds this subscription any more.
Object.assign(globalThis, { mellonKeepAlive: callService('keepAlive', { subscribe: true }, () => {}) })

frame.src = './'
