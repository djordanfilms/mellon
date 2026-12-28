// Home moves up and down row by row. OpenTubeX goes to whatever is exactly in
// line with the focus and keeps to the page before it enters a row that scrolls
// sideways. From the right side that led from one "View all" link to the next,
// past the videos in between.
export interface Box { left: number, right: number, top: number, bottom: number }

/** Groups boxes that are level with each other. Returns their indexes, from top to bottom. */
export function groupRows(boxes: Box[]): number[][] {
  const rows: Array<{ top: number, bottom: number, items: number[] }> = []
  const order = boxes.map((_, index) => index).sort((a, b) => boxes[a]!.top - boxes[b]!.top)
  for (const index of order) {
    const box = boxes[index]!
    const row = rows.at(-1)
    const shared = row === undefined ? 0 : Math.min(row.bottom, box.bottom) - Math.max(row.top, box.top)
    if (row !== undefined && shared > (box.bottom - box.top) / 2) {
      row.items.push(index)
      row.bottom = Math.max(row.bottom, box.bottom)
    } else {
      rows.push({ top: box.top, bottom: box.bottom, items: [index] })
    }
  }
  return rows.map(row => row.items)
}

/** The stop in the next row that is closest to the focus, or -1 at either end. */
export function findInNextRow(from: Box, stops: Box[], down: boolean, screenWidth: number): number {
  const middle = (from.top + from.bottom) / 2
  const rows = groupRows(stops).filter(row => row.every(index => {
    const { top, bottom } = stops[index]!
    return down ? top >= middle : bottom <= middle
  }))
  const row = down ? rows[0] : rows.at(-1)
  if (row === undefined) return -1
  const center = (box: Box): number => (box.left + box.right) / 2
  // A row that scrolls sideways goes on beyond the screen.
  const shown = row.filter(index => center(stops[index]!) > 0 && center(stops[index]!) < screenWidth)
  const aside = (index: number): number => Math.abs(center(stops[index]!) - center(from))
  return (shown.length > 0 ? shown : row).reduce((best, index) => aside(index) < aside(best) ? index : best)
}

const HOME = '.homePage'
const SECTION = '[data-home-section]'
const STOPS = ':is(a[href], button, input, select, [tabindex="0"]):not(:disabled)'
const HEADING = ':is(.sectionHeading, .viewAllFooter)'

const getStops = (root: Element): HTMLElement[] => Array.from(root.querySelectorAll<HTMLElement>(STOPS))
  .filter(stop => stop.tabIndex >= 0 && stop.closest('[inert], [aria-hidden="true"]') === null &&
    stop.checkVisibility({ visibilityProperty: true }))
const inHeading = (stop: Element): boolean => stop.closest(HEADING) !== null

function findUpDown(home: Element, from: Element, down: boolean): HTMLElement | undefined {
  // What is in a section's heading, such as "View all", is no row of its own,
  // unless the section has nothing else.
  const withContent = new Map<Element | null, boolean>()
  const stops = getStops(home)
  for (const stop of stops) if (!inHeading(stop)) withContent.set(stop.closest(SECTION), true)
  const rows = stops.filter(stop => stop !== from && !(inHeading(stop) && withContent.has(stop.closest(SECTION))))
  const box = (element: Element): Box => element.getBoundingClientRect()
  return rows[findInNextRow(box(from), rows.map(box), down, innerWidth)]
}

/** "View all" follows the last video of its row. */
function findBeside(from: Element, right: boolean): HTMLElement | undefined {
  const section = from.closest(SECTION)
  if (section === null) return undefined
  const stops = getStops(section)
  const heading = stops.filter(inHeading)
  const videos = stops.filter(stop => stop.closest('.mediaGrid') !== null)
  if (right) return from === videos.at(-1) ? heading[0] : undefined
  return from === heading[0] ? videos.at(-1) : undefined
}

export function moveByRowsOnHome(): void {
  let awaitsFrame = false
  addEventListener('keydown', event => {
    if (!event.key.startsWith('Arrow') || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    const home = document.querySelector(HOME)
    const from = document.activeElement
    if (home === null || from === null || !home.contains(from)) return
    const upDown = event.key === 'ArrowDown' || event.key === 'ArrowUp'
    // A held key repeats faster than the TV can draw.
    const wait = upDown && event.repeat && awaitsFrame
    const next = wait
      ? undefined
      : upDown
        ? findUpDown(home, from, event.key === 'ArrowDown')
        : findBeside(from, event.key === 'ArrowRight')
    if (!wait && next === undefined) return
    event.preventDefault()
    event.stopPropagation()
    if (next === undefined) return
    awaitsFrame = true
    requestAnimationFrame(() => { awaitsFrame = false })
    next.focus({ preventScroll: true, focusVisible: true } as FocusOptions)
    next.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, true)
}
