# bc-calm: fewer words on every screen

## What's New draft
**Calmer screens**
- The Board panel, its dialogs, Save, Settings and the tools say less. What you need to decide is still there.
- On the Board, longer explanations sit behind a small **?** next to a section's name. Tap it to read, tap again to close.
- Board: "Grid" and "Guides" are one section now, and so are "Shadow" and "Blur". Every control in them is still there.
- A field shows one ring when you type in it, not two.

## Words per screen (390 x 844, light)
| Screen | Before | After | Change |
| --- | --- | --- | --- |
| Board: list | 74 | 29 | -61% |
| Board: canvas | 5 | 5 | 0% |
| Board: panel, nothing picked | 99 | 38 | -62% |
| Board: panel, frame | 81 | 54 | -33% |
| Board: panel, photo | 62 | 43 | -31% |
| Board: Effects | 58 | 59 | 2% |
| Board: Export tab | 24 | 19 | -21% |
| Board: panel, text | 73 | 62 | -15% |
| Board: Layers | 16 | 16 | 0% |
| Board: Assets | 18 | 18 | 0% |
| Board: file menu | 36 | 34 | -6% |
| Board: photo menu | 52 | 50 | -4% |
| Board: Image to layers | 39 | 32 | -18% |
| Board: crop | 12 | 12 | 0% |
| Board: Export | 25 | 23 | -8% |
| Board: Print | 8 | 8 | 0% |
| Board: Share | 18 | 15 | -17% |
| Board: Save | 50 | 27 | -46% |
| Board: Add from Studio | 54 | 43 | -20% |
| Board: new board | 73 | 59 | -19% |
| Board: print frame | 83 | 60 | -28% |
| Board: versions | 29 | 14 | -52% |
| Board: QR code | 19 | 10 | -47% |
| Board: barcode | 25 | 21 | -16% |
| Board: find and replace | 19 | 16 | -16% |
| Board: replace a colour | 32 | 16 | -50% |
| Board: shortcuts | 170 | 170 | 0% |
| Board: repeat | 35 | 24 | -31% |
| Studio: Home | 60 | 51 | -15% |
| Studio: + menu | 47 | 31 | -34% |
| Studio: All tools | 100 | 93 | -7% |
| Studio: Settings | 47 | 29 | -38% |
| Studio: Templates | 29 | 29 | 0% |
| Studio: Saved | 54 | 54 | 0% |
| Studio: design sheet | 25 | 24 | -4% |
| Studio: filter | 6 | 6 | 0% |
| Studio: Series | 27 | 16 | -41% |
| Studio: restock | 10 | 10 | 0% |
| Studio: collage | 9 | 9 | 0% |
| Studio: create | 36 | 36 | 0% |
| Studio: highlight | 12 | 12 | 0% |
| Studio: carousel | 14 | 14 | 0% |
| Studio: video | 10 | 10 | 0% |
| Studio: photo sheet | 19 | 4 | -79% |
| Studio: save sheet | 29 | 20 | -31% |
| Studio: save sheet, team | 66 | 50 | -24% |
| Studio: Settings, Brand | 35 | 29 | -17% |
| Studio: Settings, Team | 34 | 31 | -9% |
| Studio: Settings, App | 79 | 52 | -34% |
| Studio: Settings, About | 45 | 31 | -31% |

Not cut, on purpose: Shortcuts (it is a list), All tools (the lines help to choose), Templates, Saved, the tools' first view (already short), Effects (control names only).

## Files
- No new shipped files, so nothing to add to the `sw.js` shell. Many shipped files changed: bump the cache version.
- New tests: `tests/_words.mjs` (screens, budgets), `tests/bc-calm.mjs` (`TEXT=1` prints the words, `SHOTS=dir` takes pictures). `taste` checks the same budgets.
- After a merge that adds a line to a screen on purpose, change that screen's number in `BUDGET`.

## Tests changed because the text changed on purpose
- `collections-save`: the "It goes in ..." line is still read out and is shown while a new tag is typed; the picked folder already shows it otherwise.
- `bsr-series`: the empty Series page has one New series button (top right), not two.

## Lessons
- A control named by its section title does not need its own label.
- `white-space:nowrap` on dialog buttons needs `flex-wrap` and a look at 360 px.

## English wording to approve
- Save sheet: "Full quality." and "In your Photos" / "Also in Saved".
- Delete a design: "It is removed for the whole team, with its pictures. It can't be undone."
- Sign in: "Saved designs are shared with your team."
- Home: "Hold a tool to start from a photo." and the footer "Unfinished stories stay on this phone."
- Board list: "Boards stay on this device until you save or share them."
- No Arabic was changed.
