# Brand guide PDF (builder C, 26 Dec 2026)

## Files
- `assets/guide-print.js/.css`: `StudioGuidePrint.pages(guide,{brand,pic,doc,lite,signal,onProgress})` lays the guide out as A4 landscape pages. Every block type has its own layout; everything measures itself. `fonts(brand)` loads the print fonts.
- `assets/guide-pdf.js`: `StudioGuidePdf.export({brand,cloud,guide?,onProgress(0..1,{step,page,pages}),signal})` → `{blob,name,pages,stats}`. Lays out in a hidden frame, then writes the PDF itself. `stats` (words, drift, raster, missing pictures) is for tests.
- `assets/vendor/harfbuzz/harfbuzz.wasm` (MIT, npm harfbuzzjs 1.6.4) shapes the letters. `assets/vendor/bidi/bidi.min.js` (MIT, npm bidi-js) finds the reading direction. No PDF library: the writer is about 60 lines and puts pictures straight into Blob parts (a phone never holds the file twice).
- `assets/fonts/pdf/`: IBM Plex Sans Arabic 400/600, used when a brand has no print fonts or a letter is missing.
- `brands/<id>/fonts/pdf/fonts.json` + `.ttf`: the brand's print fonts, one file per weight. Named by the kit key `fonts.pdf` (added to brand.js after the review); a kit without the key prints its text in the spare font on purpose.

## Rules when you change the pages
- The PDF writer reads: solid backgrounds, borders, border-radius, opacity, overflow:hidden, `<img>`, simple `<svg>`, text. NOT ::before/::after, gradients, shadows, transforms, z-index. Positioned elements are painted after the others.
- Anything out to the edge must go 3 mm past it (`-3mm`): that is the printer's bleed. Screens show the trimmed page.
- A new font weight: make a static .ttf (fontTools instancer, Latin + Arabic in one file, glyf outlines) and list it in fonts.json. A font without a print file is drawn as a sharp picture with hidden text.
- Colours: accent = the first strong colour of the guide's colour blocks; ink, paper and panel come from the kit.
- Arabic text: one letter per glyph in the letter map (a ligature leaves its other letters to empty glyphs), runs written left to right per line. This is what makes copy and search right in Chrome, Preview-like readers and poppler.
- `tests/guide-pdf.mjs` compares every PDF page with its page in the browser. Run it after any change (needs poppler). `KEEP=<folder>` keeps the pictures: look at them.

## Known limits
- WebKit could not be downloaded in the sandbox: the file is checked from Chromium only (phone and desktop). Try it once on an iPhone.
- Colours are RGB. The CMYK numbers are a plain calculation and marked "starting value".
- The hoodie cat of the label is 852 × 1496 px, so it prints at 218 dpi on its page.

## Polish round (lead's review)
- Posts and stories: with 3 to 6 designs, the first of an opener gets the opener to itself; the others stand on a soft band, names under them.
- Art on white paper (kind `paper`): the empty paper round the art is left out, one height, full width.
- Three tall photos without notes or text: side by side out to the edges. Rules that then stand alone get a two-colour page.
- A format with no safe areas shows a dashed centre guide; the circle says what shows.

## Dropped signal (independent review)
- A part that does not load (fonts list, font file, half a font, HarfBuzz, bidi, page styles, a picture that was there a moment ago) stops the export with a plain error (`plain:true`). Nothing that failed is kept, so Try again starts clean and gives the same file as a first clean export.
- Guard at the end: words drawn as pictures because a kit font is missing = no PDF. Emoji, letters no font has and samples of fonts outside the kit may still be drawn.
- `stats.missing`: pictures the guide asked for that could not be shown (the layout closes up). Every font in the kit's Font menu now has a print file (Anton added).
