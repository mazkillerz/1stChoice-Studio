# bsr-board (Part 4: the Board) — 3.53.0

## Audit (19 Dec, before)
- **There:** Konva canvas with frames of any size (social + print mm/bleed), text, shapes, pen, photos (crop, looks), brand assets,
  team assets (Brand → Team assets), icons, stickers, masks, combine shapes, components, flex layout, smart guides + snapping,
  align/distribute, group, lock, hide, duplicate, layers panel with drag reorder, undo/redo, pinch zoom + two-finger pan, versions,
  .board files, export PNG/JPG/PDF/SVG at 2×, quick bar over the selection, 44px controls on touch.
- **Missing:** no link to Studio at all (no saved designs, no templates, no team saves, no folders/tags; boards lived only on the
  device); behind the lab passcode; phone: 9px corner handles (hard to grab), no way to select several without a keyboard except a box
  drag, double tap did nothing reliable on touch, no Remove background.
- **Confusing:** two ways to the brand kit (dock Brand kit pop + Assets panel); Export was the only primary action.

## What I did (owner words)
- **Board is a normal tool now:** in All tools ("Make anything"), no passcode. `tools/board.html` = Board page (your boards, New board,
  Open board file); any link with a board/design opens the editor (`lab/board.html`, kept so old links work). The Lab page says
  "Nothing to try right now".
- **Add from Studio** (dock button, replaces Brand kit; also in the board menu): tabs Saved · Templates · Assets (+ Series when
  `window.StudioSeries.boardItems` exists). Everything lands as real layers:
  - Create designs/templates (and board designs): every node rebuilt (text, photos with their team photos, shapes, slots, sticker
    look, picture-filled text now supported in Board).
  - Brand kit templates: built by Create's own code in a hidden `tools/create.html?render=1` frame, then read as layers.
  - Tool designs (Restock, Photo story, Offer, Collage, Carousel, Highlight…): the tool page in a hidden frame, `Studio.renderer.pieces()`
    cuts each page in drawing order. Screenshots matched the tool pixel-for-pixel by eye.
  - Assets tab: brand kit pictures, approved wording chips, Team assets.
  - An empty first frame is filled (no stray blank page); a new board takes the design's name.
- **Save** (top bar, blue): one folder (brand `folders`, required, guessed from the size), tags optional, the month pre-added, recent
  tags suggested. Goes through `Studio.lab.teamSend` → `C.saveDesign` as `tool:'board'`, recipe `{v:1,kind:'board',doc,imgs}` (Create's
  format), 360px cover. A second Save updates the same design (baseSig, conflict ask, same-name check, outbox). Saved opens it back in
  the Board; Save pictures from Saved renders it (`render=1`, 2× PNG). "Save the picture to this phone" in the sheet.
- **Phone:** 18px handles on touch, press-and-hold adds/removes a thing from the selection, double tap edits text / crops a photo,
  Export moves into the board menu on narrow phones (name keeps room). **Remove background** (the one remover) in the selection's
  More menu / right-click for photos and assets.

## What stays a picture (honest)
From tool designs: the tool's own background drawing (locked picture: grounds, shades, dots), and non-text layers — logo, buttons
(pills), place pins, flavour tags, offer tiles, stickers, brand/team assets — each become their own movable picture in place.
Photos are real photos (same crop/zoom; photo looks baked into the photo). Text layers are real text (font, size, colour, shadow,
pill background approximated). Pill/pin/tags words are not editable as text.

## Files
- New: `tools/board.html`, `lab/board-studio.js`, `tests/bsr-board.mjs`, `assets/thumbs/1stchoice/board.jpg`, `board-sm.jpg`.
- **sw.js shell needs:** `tools/board.html`, `lab/board-studio.js`, the two thumbs (and any lab/board files if not listed yet).
- Changed: `lab/board.html` (no passcode, Save button, script), `lab/board.js` (design open hook, Create extras, touch gestures,
  handles), `lab/board-ui.js` (dock Studio button, Remove background), `lab/board-dialogs.js` (menu), `lab/board.css` (bsr-board blocks),
  `lab/lab.js`, `lab/index.html`.
- `assets/studio.js` (marked `bsr-board`): one TOOLS row `board`; in `makeHelpers` `pieceTap` hooks in `layer()`/`photo()`, text reg
  carries `tfam/twt/tal/tlh/tls/tsh/tpx/tpy/tlines`; `Studio.renderer.pieces` after the renderer. No change when not cutting.
- `tests/run.mjs` MAP: `bsr-board` added to the `^lab/` row; new row `^tools/board.html$` → bsr-board, lab.
- Updated suites: `lab` (gate: Board opens without passcode; Board page lists boards), `board-touch` (Add from Studio scan; Export via
  menu on phones).

## Tests (port 8084, one at a time)
All pass: bsr-board, lab, board-touch, lab-pro, board-penpot, board-flex, board-stickers, board-laysearch, board-assets, board-flexwrap.

## What's New draft
**Board is ready** — Board left the lab: find it in All tools. Add any saved design, template or asset and every piece stays editable;
Save puts it in Saved with a folder and tags.

## Lead to do
- Switch my small folder+tags picker (`ST.openSave` in `lab/board-studio.js`) to the shared picker after merge; tags go to
  `C.saveDesign({tags})` already (fakecloud does not store them yet — my suite checks the call).
- Part 8: implement `StudioSeries.boardItems(brand,q)` → `[{name,series,thumb,design|template|asset|team}]`; the Series tab and
  `BD.addSeriesItem(item)` are ready.
- Search: add Board to hub search if tools aren't already (TOOLS entry has keys).
- sw.js shell + version bump.

## Lessons for the skill
- Tool designs can be rebuilt as layers by cutting the draw in order (`pieceTap` in `layer()`/`photo()`); clearRect inside a tool's clip
  only clears the clip (rare; worst case a doubled pixel).
- A hidden same-origin frame of Create (`?render=1`) builds brand templates for other editors; copy Blobs into the parent realm.
- Narrow phone top bars: every new button costs the name field; test `board-touch` "name keeps room".

## Wording for approval
None (interface English only; no new Arabic).
