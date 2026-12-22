# bc-core: a Board that stays smooth, and nothing gets lost

## What's New (draft)
**Fixes**
- The Board stays smooth however long you work on it. The short freeze after every change is gone.
- Things moved into a frame no longer vanish. Words stay above the photo they came with.
- Old boards with lost things are repaired when you open them. What you see stays where it is.
- Tap a layer and the Board goes to it. If it can't be seen, a note says why, with one button to fix it.
- Copy, zoom, paste: the copy lands beside the original at the same size.
- Send to back stops above a locked background.

## For the lead
- `sw.js` shell: add `lab/board-safe.js` (and bump the cache). The Board does not start without it.
- No database change, no new saved fields.
- bc-crop is merged in here; one line of `lab/board-crop.js` changed (its light copy goes through `BD.tidy`).

## Causes
- Freeze and memory: every autosave and page picture made full canvases that nobody emptied (about 100 megapixels a round), and every edit worked out all photo looks again, about half a second at a time.
- Konva 9.3 `releaseCanvas` empties its wrapper, not the real canvas, so every look or crop left four behind. Fixed in `lab/board.js`, not in the vendor file.
- Lost things: each layer joined the frame when its own middle crossed the edge and went on top; arrow keys, typed places, Layers drops and paste never checked the frame's clip.

## Numbers (36 rounds of work, laptop size, processor slowed 4x)
| | lead with bc-crop | with bc-core |
| --- | --- | --- |
| Unfreed canvases | 3188 megapixels | 0 |
| Longest freeze after a drag | 830 ms | 66 ms |
| Frame time in a drag (middle) | 19.1 ms | 19.9 ms |
| JS memory | 5.2 to 7.2 MB | 5.3 to 7.3 MB |

A 2160 x 3840 export was compared with the old code: no visible difference (at most 4 of 255 in any pixel).

## Behaviour to know
- A layer completely outside its frame moves out to the board, same place on screen.
- A thing completely behind a frame comes in front of it.
- Undo keeps up to 120 steps, fewer (never under 12) on very big boards.

## Lessons
- Count canvases, not only memory: the JS heap looked healthy while phones ran out of picture memory. A FinalizationRegistry on canvas size finds them with the stack that made them.
- Draw a region from 0,0, inside `BD.tidy`, and never leave a canvas with a size.
- Any code that changes a layer's parent goes through `U.reparent`, then `BD.safe.settle` or `BD.safe.land`.
- Check who owns a port before measuring: a busy port serves someone else's tree.

## Not checked
- A real phone, or a real hours-long session: the longest run was 36 rounds, a few minutes.
- The drag itself is not faster, only the freezes around it are gone.

## Wording to approve
No Arabic. New notes: "It's hidden." / "Its frame is hidden." / "Its group is hidden." [Show], "Outside its frame." [Bring back], "It's see-through." [Show], "Something covers it." [Bring to front], "Only simple shapes can be combined."
