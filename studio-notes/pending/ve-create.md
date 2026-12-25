# ve-create (video in Create)
**What's New (team, a feature: middle number):** *Put a video in any post or story.* In Create tap **Photo** (or Add → **Video**) and pick a video, just like a photo. Move it, crop it, turn it, give it round corners or a shape (circle, heart, star, arch, blob). Tap **Video** to trim it, change the sound or stop it looping. Words, stickers and frames go over it or under it. **Save video** makes a full-quality MP4 while you carry on; it asks before you leave. *New Got Talent templates:* **Winner video · Post** and **Winner video · Story**: open one, tap the frame, pick the winner's video, done. Your own templates keep their video spots too.
Also: photos get the same shapes (Size → Shape).

**New files for the sw.js shell:** `assets/photo-shapes.js` (loaded by create.html on every visit). Loaded only when a design has a video (cache on first use, or shell): `assets/video-layers.js/.css`, `assets/video-controls.js/.css`, `assets/video-engine.js`, `assets/video-jobs.js/.css`.
**run.mjs:** `[/assets\/(video-(layers|controls|engine|jobs)|photo-shapes)\./,['video-create']]`, add `video-create` to the `tools/create` row and `got-talent` to `packs/gt`; SLOW about 60 s.

**Lead / others must do**
- `lab/board.html` + `lab/board.js`: the three hooks in studio-notes/video-engine.md, and load `photo-shapes.js` so masks draw on the Board (until then a masked photo or a video from Create shows square / empty there).
- `assets/render.js` (Post now, Save pictures): ask `renderer.kind(pg)` and use `renderer.video(pg,…)`; until then such a page is saved as its cover picture.
- `assets/teamassets.js`: a picked video should reach `onPick` as `{kind:'video',id}` (or `{video:{id}}`); Create already takes it.
- Videos stay in the phone's own storage when a draft is removed (nothing deletes them). Settings could show that one day.

**Lessons**
- Keep a video layer's crop in the ORIGINAL's pixels; scale it to whatever copy is drawn. The small copy arriving later then changes nothing.
- Undo rebuilds Konva nodes: anything alive (a player) is kept by node id, never on the node.
- Redraw for a new video frame with `layer.drawScene()`, not `batchDraw()`: the touch map is not redrawn 30 times a second.
- A `<video>` draws nothing while it seeks or changes source: keep the last frame as a small canvas, or the page blinks at every loop.
- A hand-drawn frame's opening is never a rectangle: measure it from the PNG's alpha and give the spot that outline (`mask`), pushed out to the middle of the line.

**Wording to approve:** none in Arabic (the new templates use the pack's existing lines). In the design an empty video spot says "Add video" (replaced by the video).
