# mellon

Port of [OpenTubeX](https://github.com/OpenTubeX/OpenTubeX) to LG webOS TVs. These are the instructions for AI coding agents. People should start with [README.md](README.md) and [CONTRIBUTING.md](CONTRIBUTING.md).

- [docs/architecture.md](docs/architecture.md): how the parts work together
- [docs/webos-notes.md](docs/webos-notes.md): what was measured on a TV
- [docs/decisions.md](docs/decisions.md): what was decided and why, including ideas that were turned down

## Set up

- `git submodule update --init`: fetch OpenTubeX into `upstream/`
- `npm ci` and `npm run upstream:install`: install

## Test

- `npm run typecheck`: check types. It also finds unused code. There is no separate linter.
- `npm run app:build`: build the app into `dist/mellon`. Add `-- --skip-upstream` to reuse the last OpenTubeX build.
- `npm test`: test shell and service. Needs `app:build` first.
- `npm run probe:test`: build and test the TV probe
- `node -r ./service/test/fake-webos-service.cjs dist/mellon/service/service.js`: run the app at `http://127.0.0.1:18917` in a desktop browser

GitHub runs the same checks for every pull request. They cannot test playback, because YouTube often blocks cloud servers.

## On a TV

- `npm run app:package`: build the `.ipk` in `dist/`. [How to install it](tools/tv-probe/README.md#install).
- With LG's tools, `ares-inspect` opens a web inspector for the app on the TV.
- Never say that something works on a TV unless it was measured there or a person confirmed it.
- The TV may hold someone's real library. Ask before you change subscriptions, playlists, history or settings there.
- Test playback for longer than three minutes, because some streams stop after about one.
- Release: set the version in `app/appinfo.json`, `service/package.json` and `CHANGELOG.md`, and push the branch `release/<version>`. GitHub then puts the package into a draft. Go through [docs/tv-checklist.md](docs/tv-checklist.md) with it. A person publishes it, after the branch is merged.

## Rules

- mellon is a thin layer of TypeScript: shell, bridge and service. Never change files in `upstream/`. It stays pinned to a release, and general fixes are offered to OpenTubeX.
- Never change or work around OpenTubeX's sync code. A mistake could damage the library on every device.
- Never change the port in `service/src/service.ts`. The library on every TV belongs to that address.
- The service answers only the app on the same TV, and forwards requests only to YouTube's hosts.
- No ads, tracking or telemetry. Downloads, YouTube login and comments are out of scope.
- Ask before you add a dependency. Its license must be compatible with AGPL-3.0-or-later. Do not copy code without a license.
- Never invent APIs, specifications or results. Mark what is not verified.
- Never commit passwords, tokens, IP addresses, video titles, account names or other personal data.
- Use feature branches, small pull requests and [Conventional Commits](https://www.conventionalcommits.org). Never push to `main`.
- Ask the person you work for before you post anything to another project.
- Write code, comments and docs in plain English. Add decisions to `docs/decisions.md` and changes that users notice to `CHANGELOG.md`.

Keep your own notes and preferences in `CLAUDE.local.md`, which git ignores.
