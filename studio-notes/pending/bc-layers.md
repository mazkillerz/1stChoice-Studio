# bc-layers: Image to layers (Try it)
## What's New draft
- **Image to layers (try it).** Pick a photo on the Board (… menu) or in Create (More) and pull it apart: tap a thing to cut it out, or let Auto find the big ones; "Find the words" turns English and Arabic words into text boxes you can edit. The background gets its holes filled softly. Everything lands in the same place, the photo is only hidden, and one Undo brings it back. Free, and the picture never leaves your device. First use downloads 23 MB for things, 8 MB for words.

## For the lead
- sw.js shell: add `assets/image-layers.js`, `assets/image-layers.css`, `assets/image-layers-worker.js`. Do NOT add `assets/vendor/cutout/layers/*` (20 MB): the existing `/assets/vendor/cutout/` rule already keeps .onnx, .wasm and .gz after first use.
- Optional: in sw.js move the `/assets/vendor/cutout/` line above the `.js` line, so the small tesseract/ORT scripts also survive an update offline (today .js is matched first = network first).
- Hooks: two lines in `lab/board-ui.js` (menu entry, `UI.toLayers`), two in `tools/create.js`. It reads the photo through `n.crop()` + `n.image()`, so an exact crop window from bc-crop works as long as it still sets Konva's `crop`. Re-run `tests/bc-layers.mjs` after merging bc-crop.
- `tests/run.mjs` MAP has `bc-layers`.

## Honest quality (drawn picture + two sample photos, headless Chromium on a 4-core PC, no real phone)
- Cut-outs: 0.99 overlap with the true outline on the drawn can. Real busy photos: good on clear things; Auto can group a sign with its pole, or miss people that are small.
- Words: clean printed fonts are read right. Missed or wrong: neon, tilted, curved and hand-drawn words, some Arabic display lettering, pale words on a pale ground. Doubtful lines are listed but off. Fonts are not recognised: the box uses the brand's body font.
- A product label counts as words when the product itself is not cut out; turn that row off.
- Background: smooth colour only. Fine on plain grounds and gradients, a visible blur on busy photos (the sheet says it is rough).
- Time on this PC: look 5-10 s once per picture, a tap 0.3-0.6 s, Auto 4-6 s, words 1-14 s (busy photos are slowest). Phones will be slower; not measured.
- Memory: the page peaked near 0.8-0.9 GB while looking at the picture. An older iPhone may reload the page; next time the sheet says so and the words still work.
- `Emulation.setCPUThrottlingRate` slows the page, probably not the workers, so the 4x test proves the page stays responsive, not how long the work takes on a phone.

## Lessons
- Weights can be stored as int8 with Cast + Mul in the graph: ONNX Runtime folds them back to float at load. A quarter of the size, no slower, nearly the same masks.
- Tesseract reads Arabic + English together well, but light words over a colour change need a second look at an evened-out picture, and an Arabic line with a doubtful word is better read again with Arabic only.
- ctx.filter is not something to rely on in Safari: do greys by hand in the worker.
- Wait for a sheet's slide-in animation before measuring targets.

## Wording to approve (English only, no Arabic added)
Image to layers · Try it · Cut out things / Tap what you want · Find the words / Become text boxes · New thing / Add / Take away · Auto · Background: Holes filled softly, it is rough · Add 5 layers
