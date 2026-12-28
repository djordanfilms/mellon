# Notes on webOS

What was measured or read while porting OpenTubeX `v0.39.1-beta`. The measurements come from one LG C2 (2022) with webOS 26, in December 2026. Other models can differ. The [TV probe](../tools/tv-probe/README.md) shows the values of any TV.

## Platform

| Item | Result |
| --- | --- |
| Web engine | Chromium 132. LG lists [Chromium 87 for webOS TV 22](https://webostv.developer.lge.com/develop/specifications/web-api-and-web-engine). OpenTubeX needs at least 111. |
| JS service | [Node.js 20.12.2](https://webostv.developer.lge.com/develop/guides/js-service-basics). It [exits after 5 idle seconds](https://webostv.developer.lge.com/develop/guides/js-service-faq) unless an activity keeps it alive. |
| Processor, memory | 4 cores, 2 GB as reported by the browser, which gives a rounded value |
| Formats reported as supported | H.264 1080p, VP9 and AV1 in 4K60 and HDR, AAC, Opus |
| Page to service over loopback HTTP | 1180 Mbit/s |
| Keys | Up 38, Down 40, Left 37, Right 39, OK 13, Back 461. [LG's other remotes](https://webostv.developer.lge.com/develop/guides/magic-remote) also have play 415, pause 19, stop 413, fast-forward 417 and rewind 412. |

## Pages and storage

- A packaged app opened from `file:` can read youtube.com, but webOS refuses it the browser's private file system (OPFS), where OpenTubeX keeps its library.
- A page served from `http://127.0.0.1` by the app's own service gets OPFS, locks and workers, but cannot read youtube.com. The public OpenTubeX sync server is readable.
- Library and settings stay when a new version is installed.
- A viewport `meta` tag has no effect. `"resolution": "1280x720"` in `appinfo.json` gives large but blurry text. A frame with CSS `zoom: 1.5` on a 1920 × 1080 page gives the same size and stays sharp, and costs no measurable time.
- Developer Mode is limited in time. When it runs out and the TV restarts, the apps installed through it are removed.

## Playback

- 4K at 60 frames per second (AV1) ran for more than five minutes without dropped frames. After a jump, it took about 5 seconds to continue.
- HDR in 4K at 60 frames per second (AV1) ran for one minute without dropped frames.
- From the key press to the first picture, a video takes about 4 to 7 seconds. The TV computes for 3 to 4 seconds of that, spread over many small parts.
- 4 of 37 starts never showed a player, because YouTube had put two visitors in a row into its experiment `52227522`, whose streams stop after about a minute. With `app/src/visitor.ts`, 30 of 30 starts worked.
- Screenshots of a playing video taken with LG's tools are white.

## Remote

- One press moves the focus within 20 to 40 ms, with peaks of 100 to 200 ms.
- Changing the page takes about 0.4 seconds for Subscriptions and Home, and 0.75 for History and Channels. Most of it is OpenTubeX building the page.
- Test the movement with rows that are longer than the screen. Short rows behave differently.

## Not verified

- Other TV models and other versions of webOS
- What happens to the app in the background after a long press on Back
