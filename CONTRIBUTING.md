# Contributing to mellon

Thanks for helping. mellon is a small spare-time project, so small and tested changes are the easiest to accept.

## Where does it belong?

mellon is a thin layer around [OpenTubeX](https://github.com/OpenTubeX/OpenTubeX), which does most of the work.

- The problem also happens in OpenTubeX on a computer or phone: report it [there](https://github.com/OpenTubeX/OpenTubeX/issues).
- It only happens on the TV, or concerns the remote: report it here.

Security problems go through [SECURITY.md](SECURITY.md), never into a public issue.

## Before you start

- Open an issue first for anything bigger than a small fix.
- Downloads, YouTube login and comments are not planned. [docs/decisions.md](docs/decisions.md) lists ideas that were already turned down.
- [docs/architecture.md](docs/architecture.md) explains how the parts work together.

## Set up and test

The [README](README.md#build-it-yourself) shows how to install everything. Then:

| Command | What it does |
| --- | --- |
| `npm run typecheck` | Checks types, unused code and missing returns |
| `npm run app:build` | Builds the app. Add `-- --skip-upstream` to reuse the last OpenTubeX build. |
| `npm test` | Tests the shell and the service. Needs `app:build` first. |
| `npm run probe:test` | Builds and tests the TV probe |

You can use the app in a desktop browser at `http://127.0.0.1:18917`:

```bash
node -r ./service/test/fake-webos-service.cjs dist/mellon/service/service.js
```

The same checks run on GitHub for every pull request. They cannot prove that videos play, because YouTube often blocks cloud servers. If your change touches playback or the remote, say in the pull request what you tried, and on which TV.

## Rules

- Never change files in `upstream/`. OpenTubeX stays pinned to a release. If a change belongs there, offer it to OpenTubeX first.
- Never change the port in `service/src/service.ts`. The library on every TV belongs to that address.
- No ads, tracking or telemetry.
- Ask before you add a dependency. Its license must be compatible with AGPL-3.0-or-later.
- Copy code only if its license allows it, and credit it.
- Write code, comments and docs in English. Add new decisions to `docs/decisions.md`.
- Keep passwords, tokens, IP addresses, video titles and account names out of code, issues and screenshots.
- AI tools are welcome, and [CLAUDE.md](CLAUDE.md) has instructions for them. Name the tool in the pull request. You are responsible for the result.

## Pull requests

- Branch from `main` and keep each pull request to one topic.
- Use [Conventional Commits](https://www.conventionalcommits.org), such as `fix(app): keep the focus in the row`.
- Add a line to [CHANGELOG.md](CHANGELOG.md) if users will notice the change.

Your contribution is published under [AGPL-3.0-or-later](LICENSE).
