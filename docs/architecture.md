# Architecture

mellon packages [OpenTubeX](https://github.com/OpenTubeX/OpenTubeX) for LG webOS and adds only what webOS needs. Library, sync, import, player and YouTube access stay OpenTubeX code.

```mermaid
flowchart LR
  subgraph TV[LG TV]
    START[Start page]
    APP[OpenTubeX web build with TV layout]
    BR[mellon bridge]
    SVC[mellon JS service]
  end
  PHONE[OpenTubeX on phone and computer]
  SYNC[Sync server, encrypted data only]
  YT[YouTube]
  START --> APP
  SVC -- serves the files --> APP
  APP --> BR --> SVC --> YT
  APP <--> SYNC
  PHONE <--> SYNC
```

## Parts

| Part | Job |
| --- | --- |
| Start page (`app/index.html`, `launcher.ts`) | Starts the service and opens the app |
| Frame (`app/frame.html`, `frame.ts`) | Shows OpenTubeX enlarged 1.5 times, so that text is large and sharp |
| Shell (`app/src/shell.ts` and the files it imports, `shell.css`) | Runs in OpenTubeX's page: Back and media keys, moving by rows, hiding the controls, the look of the focus, faster starts |
| Bridge (`bridge.ts`, `youtube.ts`, `visitor.ts`) | Sends OpenTubeX's YouTube requests to the service |
| Overrides (`app/overrides/`) | Two small modules that replace OpenTubeX's at build time: TV mode on, and defaults for the TV |
| Service (`service/`) | Serves the app on `http://127.0.0.1:18917`, to this TV only. Makes the YouTube requests with the headers that OpenTubeX's browser extension would set. |

webOS refuses OpenTubeX's storage to pages opened from `file://`, so the service serves the app over HTTP. The library belongs to the address, so **the port must never change**. Pages at this address cannot read YouTube directly, so the bridge is required.

## Rules

- **Pin a release, never follow the main branch.** OpenTubeX changes many times a day.
- **Upstream first.** Fixes that are not about webOS are offered to OpenTubeX.
- **Never change the sync code.** All devices share one library.
- The service accepts requests only from the app, and forwards them only to the YouTube hosts in OpenTubeX's extension rules.
- No telemetry and no remote configuration.
- The app uses its own name and icon, and credits OpenTubeX and FreeTube.

## Tests

| What | Where |
| --- | --- |
| Header rules, host list, byte ranges, remote keys, start page | GitHub, for every pull request |
| Playback, remote and sync | On a real TV before every release, see [tv-checklist.md](tv-checklist.md). Cloud servers are often blocked by YouTube. |
