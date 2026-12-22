# bc-crop: crop, zoom, print and safe pictures on the Board

## What's New (draft)
**Fixes**
- Crop cuts the side you pull. The other sides and the picture stay where they are.
- Double-tap a photo to crop: the whole picture shows, dimmed around the part you keep. Shapes 1:1, 4:5 and 9:16, Reset, Cancel, Done.
- Zooming the board never changes a crop. "Picture size" in crop mode does.
- Pictures that came out empty when they were too big for the phone are now made smaller by themselves, and Studio tells you.
- Create: pulling the side of a photo cuts that side too.

**New**
- Export without a frame: the selection, the whole board or frames.
- Print… in the board menu (Ctrl+P). Print frames keep their real size, anything else fits on A4.

## For the lead
- `sw.js` shell: add `lab/board-crop.js` (and bump the cache). Without it the Board has no crop offline.
- Shared places touched, check when merging: in `lab/board.js` applyCrop, select() keepRatio, bakeScale, transformend, dblclick, fillFrame, thumbSoon, BD.flushHist, the export section; in `lab/board-studio.js` thumb, renderer, the "Save the picture" link.
- No database change, no new saved fields for normal photos. New field `cropBox`, only on a stretched picture that was cropped. An older open copy of Studio shows that one uncropped.

## Behaviour to know
- Something selected → Export starts on Selection (as the brief says). Someone with one text selected gets only that text unless they tap Frame. The dialog shows it first.
- A side can't be pulled past the picture's edge (before, that made the photo bigger). Use a corner to make it bigger.
- "Selection as see-through PNG" in the Export tab is gone: Quick export > PNG does it.

## Lessons
- Konva handle names follow the box on the screen: on a flipped photo top and bottom swap. Work from the photo's own side and the pointer.
- Konva's `toCanvas` makes a helper canvas as big as x + width. A frame at x = 60000 needed 66 MP. Move the region to 0,0 first.
- Safari can hand back a good looking file with an empty picture: look at the pixels, not only the file size.
- `page.emulateMedia({media:'screen'})` also changes `page.pdf()`. Set it back to `null`.
- The runner's old-code check: a new test that passes on the old code proves nothing. One did, and was measuring the wrong thing.

## Not checked
- A real iPhone or iPad, a real printer or the iPhone print sheet. Page sizes were checked in Chromium only; Safari may ignore the page size and use the paper picked in its print sheet.
- Seen, not touched: on laptops a 15px strip shows on the right of the Board (`scrollbar-gutter: stable`, already there before).

## Wording to approve
No new Arabic.
