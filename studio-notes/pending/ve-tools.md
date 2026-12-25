# Videos in the story tools (branch claude/ve-tools)
## What's New card
**A video where a photo goes.** Photo story, Restock, Collage, Offer, Carousel, Two-photo split, New place and Cinematic bars take a video in any photo box: tap Add your photo and pick a video. It plays in the design. Drag it, zoom it, flip it, give it a look. Open Photo to trim it, turn the sound down or off, and loop it. Save makes a full-quality video while you keep working. In a Carousel only the slides with a video become videos; the others stay pictures.
## sw.js shell
`assets/video-photos.js`, `assets/video-photos.css` (loaded with the first video only)
## tests/run.mjs
`[/assets\/(video-|studio\.js)|tools\/(photo-story|collage|carousel|restock|offer)/,['video-tools']]`
## Lessons
- `assets/video-photos.js` = `StudioVideoPhotos.init(T)`: `VP` in `tool()`. A photo with `p.vid` has a poster canvas in the ORIGINAL's shape as `p.img`, never the small copy's, or a layout made from `photoAspect` differs between devices.
- `VIDF` (module variable) says what `h.photo` / `h.backdrop` draw now: playing frame, export frame, or null = poster. Thumbnails, covers and Board pieces get the poster by themselves.
- The tool's whole `draw()` runs per frame (33 ms against 28 bare, encoding included, in the test browser; Whole photo 80). Only the patterned ground is kept. Canvas painting happens after the call: measure the next frame, not the call.
- An export draws a snapshot: `within(sn,fn)` swaps S for one synchronous call.
- `recipe.photos[i].want='video'` = an empty box made for a video (templates). `p.lost` = a video that didn't load.
- A tool that must stay pictures only: `noVideo:true` (Highlight covers).
## Wording to approve
None in Arabic. English: "A video didn’t load. Tap it to try again.", "A video hasn’t loaded yet. Tap it to try again, then save.", "A video is not here any more. Tap its box to add it again.", "This one takes pictures only. Pick a photo."
