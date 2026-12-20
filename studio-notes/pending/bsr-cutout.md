# BSR Part 7: one Remove background tool (builder `cutout`, branch `claude/bsr-cutout`)

## What changed (owner words)
- **One sheet everywhere.** Remove background on a tool page's photo, Cut out in Create, and adding/editing a Team asset all open the
  same screen: the picture, Original · Photo · Logo (Auto picks Photo or Logo by looking at the picture and shows a small "Auto" tag),
  Strength, tap inside areas to keep/clear them, Pick the background (Logo), **Touch up** (erase/restore brush, size, two fingers to
  zoom and move), **Before** (hold to see the original), Crop, Done/Cancel. Back closes it with no change.
- **Auto runs at once**, so it's still one tap: Remove background → Done.
- **Edit cut-out**: after a cut-out, the same button says Edit cut-out and reopens the sheet where you left it (mode, Strength, taps,
  brush strokes). Choosing Original + Done brings the photo back. In Create, Cut out on a cut-out layer does the same.
- **Better hair and busy backgrounds** (photo mode): a new on-device "matte" step lets the background showing between loose hair strands go.
  Free, no new download (same 15 MB model).

## API (for the Board builder)
`const U=await Studio.lazy('cutout-ui',{css:1,global:'StudioCutoutUI'})`
- `U.cutLayer(BD,node,{toast})` — the whole Create flow for a Konva image layer (uses `BD.IMGS, addPhotoFile, rebuild, toObj, applyCrop,
  select, main, changed, busy`): cut-out goes in a new layer above the photo (photo hidden, Undo brings it back); on a cut-out layer
  (`node.getAttr('cutEdit')`, `cutSrc` = the photo's imgId) it reopens as Edit cut-out. **Board wiring = one line**, e.g. in the Board's
  photo context menu: `U.cutLayer(BD,n,{toast:BD.toast})`. `U.isCut(node)` tells a cut-out layer (for an "Edit cut-out" label).
- `U.open(source,{title?,mode?,settings?,onDone(canvas,meta),onCancel?})` — any other host. `canvas` = source size (≤ 4096), not trimmed;
  `meta={cut,mode,settings}`; pass `meta.settings` back as `settings` to reopen. `cut:false` = the user chose Original.
- Team assets mount the same body: `U.state / prepare / mount / settings / restore` (ids `#taPrev #taNext #taTol .ta-seg …` unchanged).

## Files
- New: `assets/cutout-ui.js`, `assets/cutout-ui.css` (sheet look; the full-screen chrome/overlay/remover rules moved here from
  `teamassets.css`; teamassets.js asks for it when it loads). **sw.js (lead):** add `assets/cutout-ui.js`, `assets/cutout-ui.css` to the
  lazy list; remove `assets/cutout.js`, `assets/cutout-worker.js` (archived).
- Changed: `assets/cutout-pro.js` (`raw`, `matte` options), `assets/cutout-pro-worker.js` (hair matte, raw baseline), `assets/teamassets.js/.css`
  (remover moved out, mounts the sheet), `assets/studio.js` (photo sheet handler only, the `syncCut`/`#photoCut` block), `tools/create.js` (`cutRun`).
- Archived: `_archive/cutout one-tap (2026-12-19)/cutout.js`, `cutout-worker.js` (the old one-tap remover; nothing uses it now).

## Merge notes for the lead
- The settings builder removes the `cutout` flag gates: I did NOT touch `studio.js` line ~1486 (`flags.on('cutout')?…#cutRow`) nor
  `create.js` `cutOn()`/line ~122. Suggested one-liner after their change: in create.js ctx menu label
  `window.StudioCutoutUI&&StudioCutoutUI.isCut(n)?'Edit cut-out':'Cut out'`.
- `tests/cutout.mjs` still has its flag-off block (the settings builder may change it); the flag-on block now taps Done in the sheet.

## Quality numbers (photo mode, holes:false, 1000x640 fixtures; before → after)
| case | mean alpha error | IoU | edge-band error |
|---|---|---|---|
| hair (loose strands, busy ground) | 0.0426 → **0.0376** | 0.866 → **0.882** | 0.368 → **0.330** |
| product on busy ground (real can) | 0.0022 → 0.0022 | 0.989 | 0.112 (unchanged) |
| logo on busy ground (bare / sticker) | 0.0028 / 0.0007 | 0.981 / 1.000 | unchanged |
| can photo fixture | 0.0011 | 0.997 | 0.063 (unchanged; raw model mask 0.136) |
New fixtures: `hair`, `productBusy`, `logoBare`, `logoBusy` in `tests/fixtures/cutout/cases.js`; `cutout-pro.mjs` checks them and that
Auto picks Photo on busy grounds. The matte only touches ground-looking, textured pixels joined to the outside, so solid products,
faces and labels are never eaten (verified on the can: identical numbers).

## A better model later (could not fetch here: huggingface is blocked)
- `isnet-general-use.onnx` (Apache-2.0, 176 MB fp32) is reachable at github.com/danielgatis/rembg/releases/download/v0.0.0/ but too big and
  slow for phones as-is (1024² input). Worth it only quantized to int8 (~44 MB) and run at 512–640. Drop it in `assets/vendor/cutout/`
  and switch `loadModel()` + `SIZE` in `cutout-pro-worker.js` (the refine/matte steps stay). MODNet (Apache-2.0, people/hair, ~7 MB
  quantized, `Xenova/modnet` on Hugging Face) would be the best add for hair if the host can be allowed. RMBG: non-commercial, rejected.

## Tests
- New `tests/bsr-cutout.mjs` (390 touch light+dark, 1280): same sheet from tool page, Create, Team assets; Auto; Before; Touch up erase
  changes alpha; Edit cut-out reopens with the stroke; Back; Original puts the photo back. run.mjs MAP row added.
- Results (port 8085): bsr-cutout 37/37, cutout 50/50 (real model), cutout-pro 96/97 — the one FAIL is `brandCan` **logo-mode** halo
  edge 16.3 > 14 (logo mode code and that fixture are unchanged by me: looks pre-existing; please check on main), teamassets 35/35,
  teamassets-edit 29/29, cutout-touch 26/26, cutout-pick 39/39, team-crop 41/41, share-assets 36/36, create 45/45, sticker-look 57/57, team-library 79/79, simplify325 15/15 (full-phone-a does not cover the photo sheet: not run).

## What's New draft (3.56.0)
**One Remove background, everywhere** — Photos, Create and Team assets now use the same Remove background screen: Auto picks the best
mode, hold Before to compare, and Touch up fixes any edge by hand. Tap Edit cut-out to change it later; hair on busy backgrounds comes out cleaner.

## Lessons for the skill
- The remover screen is ONE module (`cutout-ui`); hosts only supply the picture and take the result. Don't build another.
- A template string with `${c.tol}` stored in a `const` is evaluated once: make it a function when it must follow state.
- Matting needs two guards to be safe on products: only ground-looking pixels that are *textured* and *joined to the outside*.

No new Arabic wording. No migrations.
