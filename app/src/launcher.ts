// Start page of the installed app. OpenTubeX keeps its library in the browser's
// private file system (OPFS), which webOS refuses to pages opened from file://.
// So the JS service serves OpenTubeX on this TV only, and this page opens it.
import { callService } from './bridge'

const status = document.getElementById('status')!
const fail = (reason: string): void => {
  clearTimeout(timeout)
  status.textContent = `mellon could not start: ${reason}`
}
const timeout = setTimeout(() => fail('its service did not answer.'), 20000)

const bridge = callService('start', {}, answer => {
  if (answer.returnValue !== true) {
    fail(String(answer.errorText))
    return
  }
  clearTimeout(timeout)
  // replace() keeps this page out of the history, so Back never returns to it.
  location.replace(String(answer.url))
})
if (bridge === null) fail('this page only works on an LG TV.')
