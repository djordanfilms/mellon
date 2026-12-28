# Decisions

What was decided and why, including ideas that were turned down. Add every new decision. Measurements are in [webos-notes.md](webos-notes.md).

## Basics

| Decision | Why |
| --- | --- |
| Port OpenTubeX instead of building a new app | The goal is one library on phone, computer and TV. OpenTubeX has everything except LG support. |
| Use OpenTubeX without changing it, and replace two small modules at build time | Updates stay easy |
| Never change OpenTubeX's sync code | A mistake could damage the library on every device |
| License: AGPL-3.0-or-later | The port contains OpenTubeX code, which uses this license |
| Put the license texts of everything the app contains into the package | The licenses ask for it |
| Keep LG's packaging tool out of the project's dependencies | It brings packages with known security issues. It is downloaded only when needed. |
| Stricter type checks instead of a linter | A linter would add several dependencies for a few small files |
| Build packages for others on GitHub, not on a personal computer | LG's tool writes the computer's user name into the package |

## On the TV

| Decision | Why |
| --- | --- |
| The app's own service serves OpenTubeX, always at the same address | The TV refuses OpenTubeX's storage to apps opened directly from their files. The library belongs to the address. |
| The service forwards requests to YouTube's own hosts only, for this app only, without cookies | Web pages may not read YouTube. The service sets the same headers as OpenTubeX's browser extension, plus a desktop browser's name. |
| Run at 1920 × 1080 and show OpenTubeX in a frame enlarged 1.5 times | Large enough and sharp from the sofa. 1080p is LG's maximum for app interfaces. |
| Videos start in 4K, and the quality setting is not synced | OpenTubeX starts with 1080p. Phones and computers keep their own quality. |
| Ask OpenTubeX for less motion, without saving the setting | Pages change sooner. A saved setting would sync to the other devices. |
| Turn off OpenTubeX's update check | It would offer versions that cannot be installed on a TV |
| A video starts on a black full screen, without the small player before it | The start zoomed, held and only then played |
| The data for the page around a video waits until the video plays, at most 6 seconds | Building that page kept the TV busy just before the first picture, and the video covers it anyway |
| When YouTube's answer belongs to its experiment with streams that stop after a minute, ask as up to three more visitors | OpenTubeX asks one more time and then ends without a player. A fix is [offered to OpenTubeX](https://github.com/OpenTubeX/OpenTubeX/pull/4931). |

## Remote

| Decision | Why |
| --- | --- |
| A gray area shows where the remote is, everywhere in the app | OpenTubeX's double border is distracting on a TV |
| On Home, Up and Down go strictly row by row, to the closest video there. "View all" follows the last video of its row, with Right. | Otherwise the remote jumped from one "View all" to the next, past the videos |
| Over a video, Down from the timeline and Up from the suggestions stop at play/pause | OpenTubeX goes to what is exactly in line, which skipped the row of buttons |
| Over a video, Back hides the controls first and leaves only when they are hidden. They also hide after 4 seconds without a key. | OpenTubeX keeps them for as long as one has the focus |
| Handle the play and pause keys | The Magic Remote does not have them, but LG's other remotes do |
| No own function for a long press on Back | The TV already goes to the home screen. The app only gets the key when it is released. |

## Turned down

| Idea | Why not |
| --- | --- |
| LG's 1280 × 720 setting | Large enough, but blurry, because the TV stretches the picture |
| Open OpenTubeX directly from the app's files | The TV refuses the storage it needs |
| A new TV-only app with its own library | Does not sync with phone and computer |
| A new app that copies OpenTubeX's sync | Much more work, and risky for the library |
| "View all" on Home as a stop of its own | Adds a press between any two rows |
| Hold back the subscriptions while a video starts | Would save half a second at most |
