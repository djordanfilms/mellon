// OpenTubeX fades each page out before it builds the next one, and measures
// whole lists to animate them. On the TV, page changes finish 8 to 45 % sooner
// without, depending on the page. It follows the system's preference for less motion, which webOS does
// not offer, so this answers for it. Nothing is stored, so nothing syncs to
// other devices, and "Reduced motion" in OpenTubeX's settings still decides.
const QUERY = '(prefers-reduced-motion: reduce)'

type MatchMedia = typeof globalThis.matchMedia

export function preferReducedMotion(matchMedia: MatchMedia): MatchMedia {
  return query => {
    const result = matchMedia(query)
    if (query === QUERY) Object.defineProperty(result, 'matches', { value: true })
    return result
  }
}
