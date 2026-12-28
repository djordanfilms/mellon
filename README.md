# mellon

OpenTubeX for LG TVs: the same YouTube subscriptions, playlists and history on phone, computer and TV, without a YouTube account and without ads.

mellon ports [OpenTubeX](https://github.com/OpenTubeX/OpenTubeX) to LG webOS. OpenTubeX already runs on Android, Windows, macOS and Linux, and syncs between them with encryption.

> [!NOTE]
> mellon is unofficial. It is not affiliated with YouTube, OpenTubeX or LG. Please report problems with mellon [here](https://github.com/djordanfilms/mellon/issues), not to OpenTubeX.

**Status: early test phase.** It works on the one TV it has been tested on, an LG C2 with webOS 26. Other models and versions are untested, and older versions of webOS probably do not work, because their web engine is too old. There is no ready-made package yet, so you have to build it yourself.

## What it can do

- Search, channels, subscriptions, playlists and history
- Playback on the TV itself, up to 4K and HDR, without a server at home
- Sync with OpenTubeX on your other devices. Connect the TV with a QR code under Settings > Sync.
- Control with the LG remote: arrow keys, OK and Back

Downloads, YouTube login and comments are not planned.

## Install

You need a computer with [Node.js](https://nodejs.org) 22 or newer, and a TV in LG's [Developer Mode](https://webostv.developer.lge.com/develop/getting-started/developer-mode-app). That needs a free LG developer account.

1. Get the code:

   ```bash
   git clone --recurse-submodules https://github.com/djordanfilms/mellon.git
   ```

   ```bash
   cd mellon
   ```

2. Install what the build needs:

   ```bash
   npm ci
   ```

   ```bash
   npm run upstream:install
   ```

3. Build the package. The result is `dist/io.github.djordanfilms.mellon_<version>_all.ipk`.

   ```bash
   npm run app:package
   ```

4. [Connect the TV and install the package](tools/tv-probe/README.md#install).

Developer Mode runs out after a while. **Extend it in time in the Developer Mode app on the TV.** Otherwise the TV removes mellon, probably together with the library stored on it. Synced data stays on your other devices.

## Privacy

mellon has no ads, no tracking and no telemetry. That does not make you invisible:

- YouTube sees your IP address and every video you open.
- If you turn on sync, the sync server sees your IP address, but not the content, which is encrypted on the TV.
- At the start, OpenTubeX checks the internet connection with `connectivitycheck.grapheneos.network`.

## Folder structure

```text
app/             Start page, remote control and TV settings
service/         Small server that runs on the TV next to the app
upstream/        OpenTubeX, unchanged (git submodule)
docs/            Design, measurements and decisions
tools/           Build script
tools/tv-probe/  Small test app that shows what a TV supports
CLAUDE.md        Instructions for AI coding agents
```

[docs/architecture.md](docs/architecture.md) describes how the parts work together.

## Contribute

See [CONTRIBUTING.md](CONTRIBUTING.md). Reports from other TV models help a lot. Security problems go through [SECURITY.md](SECURITY.md).

## License

[AGPL-3.0-or-later](LICENSE), the same license as OpenTubeX, whose code mellon contains. OpenTubeX is based on [FreeTube](https://github.com/FreeTubeApp/FreeTube).
