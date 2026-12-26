# Brand guide: the contract (4.0 round, 26 Dec 2026)

One model, three readers: the Brand kit page, its editor and the PDF. Nobody hard-codes brand words, colours or pictures in `assets/`.

## Content
- `brands/<id>/guide.js` → `Studio.registerGuide({v,brand,title,subtitle,sections})`, named by the kit key `guide:'guide.js'`, loaded only when needed.
- Section `{id,title,lead,blocks}`. Block `{id,type,title?,text?,…}`. Types and fields: read `brands/1stchoice/guide.js` (it uses every type):
  `quote text points logos clearspace minsize misuse colours rules fonts scale pictures words swaps series formats checklist`.
- `pictures.layout`: hero | grid | row | pair | posts | stories. `rules.items`: `{ok,t}`. `draft:true` (item, block or section): shown in Studio with "Needs your words", never printed.
- Picture ref: `{asset}` | `{file}` (in the brand folder) | `{design,file?}` (8+ characters of the id are enough) | `{team}` | `{path}` (bucket).

## Module `assets/guide.js` (`window.StudioGuide`, lazy, no UI) — owner: builder B
- `load({brand,cloud}) → Promise<{title,subtitle,sections,edited:{[sectionId]:{by,at}},updatedAt,online}>`: starting content + the team's sections (a team section replaces the whole section; unknown types are kept). Draws from the device's cache first; `onChange(fn)`.
- `pic(ref,{brand,cloud,want:'screen'|'print',px}) → Promise<{url,w,h,alpha,source}|null>`: the best file for that use (`px` = the longest side needed). A design is drawn by Studio's own renderer when signed in (kept on the device by `updated_at`), else its `file`.
- `saveSection(section)`, `resetSection(id)`, `versions(id)`, `restore(id,versionId)`.
- `printable(guide)`: a copy without drafts and empty blocks (the PDF uses it).

## Cloud
Table `public.brand_guide` (brand, section, data jsonb, updated_by, updated_at; one row per section) + `public.brand_guide_versions` (every earlier version, written by a trigger; nothing is ever deleted). RLS like `series`. The page works read-only when the tables are missing.

## PDF — owner: builder C
- `assets/guide-print.js/.css` = `StudioGuidePrint.pages(guide,{brand,pic,doc}) → Promise<HTMLElement[]>`: A4 landscape pages (297 × 210 mm) as DOM.
- `assets/guide-pdf.js` = `StudioGuidePdf.export({brand,cloud,guide?,onProgress,signal}) → Promise<{blob,name,pages}>`: makes a real PDF from those pages on any device: vector text with embedded fonts, vector shapes, pictures at ~300 dpi. No print dialog needed.
- The kit page only calls `StudioGuidePdf.export` and hands the blob to `Studio.lab.shareFiles` / `downloadFiles`.

## Added while building (compatible)
- Guide: `cover:{pics:[ref,…]}` (up to three pictures) and `picsAt` (ISO time: a saved design changed after it no longer uses its shipped `file`). Any block or item may have `hide:true` (kept, not shown, not printed).
- The cover is edited like a section: row `_cover` = `{id,title,subtitle,pics}` (`StudioGuide.COVER`).
- `brand_guide.data = null` means "back to the original" (nobody can delete). `updated_at` is set by the database: `guide.stamps[id]` is sent back as `was`, and a save that is not based on the newest version is refused with `code:'conflict'` and `.row`.
- `load({fresh:true})` waits for the team's newest (8 s at most); without it the copy on the device comes at once and `onChange` follows. `guide.state`: team | cache | signedout | offline | off.
- A team picture ref also keeps its path: `{team,path}`. A brand with no `guide` key gets a small guide made from its kit.
- `StudioGuidePdf.export` calls `onProgress(0..1,{step,page,pages})`.
- Everything stored (cloud rows, the device's copy, old versions) passes one gate in `assets/guide.js` (`cleanSection`): right shapes, real hex colours, weights 1–1000, plain font names, clean relative picture paths. `printable()` passes it too, so the PDF never sees anything odd. A new field must be added to its lists (TEXT, NUM, FLAG, HEX), or it is dropped. Parts of an unknown type are kept whole (`_raw`).
- A saved section keeps `_base`, a mark of the original it started from. When Studio ships another original, `guide.news[id]` is set and editors see one line (See it → Keep ours / Use this).
- `views:{dir,ids}` in guide.js: 800 px copies for the page only. After changing the guide's pictures run `python3 studio-notes/guide_views.py`.
