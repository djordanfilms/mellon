// OpenTubeX starts a video from its streams alone and then loads the page
// around it: description, suggestions and comments. Building that page keeps
// the TV busy for more than a second, often just before the first picture, and
// the video covers it anyway. So the page's data waits until the video plays.
const MAX_WAIT_MS = 6000
// Lets the first pictures through before the page is built.
const AFTER_START_MS = 300

export const isWatchPage = (path: string): boolean => path.startsWith('/youtube/www.youtube.com/watch?')

/** The video that is about to start, or null when nothing would be gained by waiting. */
function startingVideo(): HTMLVideoElement | null {
  // Without a player, OpenTubeX needs the page to find the streams.
  if (document.querySelector('.videoPlayerPlaceholder') !== null) return null
  const video = document.querySelector<HTMLVideoElement>('.ftVideoPlayer.fullWindow video, .ftVideoPlayer video')
  const plays = video !== null && !video.paused && video.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA
  return plays || video?.error ? null : video
}

export function untilVideoStarts(signal?: AbortSignal | null): Promise<void> {
  const video = startingVideo()
  if (video === null || signal?.aborted) return Promise.resolve()
  return new Promise(resolve => {
    const finished = new AbortController()
    const finish = (): void => {
      finished.abort()
      clearTimeout(timer)
      resolve()
    }
    const timer = setTimeout(finish, MAX_WAIT_MS)
    const options = { signal: finished.signal }
    video.addEventListener('playing', () => setTimeout(finish, AFTER_START_MS), options)
    video.addEventListener('error', finish, options)
    signal?.addEventListener('abort', finish, options)
  })
}
