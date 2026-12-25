# ve-board (video on the Board)
**What's New (team, a feature: middle number):** *Videos on the Board.* Add a video with the upload button, drop it on the canvas, paste it, or pick a clip from Team assets. Move, crop, turn and group it, give it a shape, put words over it. **Video** trims it and sets sound and loop. **Export** makes a full-quality MP4 of every frame with a video (the others stay pictures) while you carry on. Shared boards show your video to everyone. Present plays it.

**New files for the sw.js shell:** `assets/photo-shapes.js` (loaded by lab/board.html on every visit). On first use only: `lab/board-video.js` (+ the video files Create already uses).
**run.mjs:** `[/lab\/board/,['video-board']]` next to the Board rows, `video-board` also for `assets/(video-(layers|controls|engine|jobs)|photo-shapes)`. SLOW about 90 s. `ONLY=desk|phone|files|team|live`.

**Lead must wire**
- `assets/studio.js` `renderer.pieces()` (tool pages, ve-tools): give a photo piece its video: `...(p.vid?{vid:{...p.vid}}:{})` in the `Object.assign(x,{iw,ih,…})`. The Board already takes `x.vid`; without it a tool page's video arrives as its picture.
- Team assets: the Board opens the picker with `video:true` and takes `{type:'video',vid}` (ve-hub's teamassets.js).

**Known limits:** no shadow, outline, blur or looks on a video (they are hidden). A selection or the whole board is exported as a picture; a video on the open canvas needs a frame to become an MP4 (the dialog says so). The clip that plays in Saved is refreshed at most every 10 minutes on a shared board.

**Lessons**
- Many frames on one canvas: never `main.drawScene()` per video frame. Clip to whole device pixels under the video, clear, draw only what touches it; the plan is kept until the next full drawing.
- A video inside a mask group: cut it with a picture of the mask (white box in its place, `destination-in`). Groups, combined shapes and masks without a video are drawn whole: taking them apart loses blur and booleans.
- A kept (cached) Konva picture freezes a video: `applyFx` must refuse a video and a blurred group that holds one.
- `BD.rendering` may only be on while the picture is drawn, not while it is encoded, or the screen flashes covers.
- A see-through frame needs a colour under it in an MP4 (video has no see-through).

**Wording to approve:** none in Arabic.
