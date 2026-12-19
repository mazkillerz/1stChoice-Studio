# Builder `tpl` (Part 6): Templates. Effort: medium.

Read `common.md`, then `PROGRESS.md`. Part 1 (folders + tags) is merged: read how Saved and the Save sheet use `brand.folders` + tags.

## Owner's words
Simplify and improve the Templates page, matching the new Saved structure (main folders plus tags). Add a "Recent" or most-used row
at the top. Opening a template goes straight into the editor, no extra screens. Series templates will live inside their series (Part 8).

## Build
1. Audit `assets/templates.js/.css`, `tplEntries()` / `tplCols` / template categories (`create.templates[].cat`, `templateCats`, pack
   categories, `offSeason`), favourites + recent (`studio:tplFav`, `studio:tplRecent`), Peek (`tpl-peek`), Create's own template picker
   (`tools/create-templates.js`), the Games section (3.49.0), and why "Icons" shows twice.
2. One chip row = the same fixed folders as Saved (All, Stories, Posts, Restock, Occasions, Collabs, Games) — brand kit categories
   and team-template folders map into them (a brand template gets a folder from its format/category; add a `folder` key to the kit's
   template categories rather than hard-coding); category names that are not folders (seasons, packs, styles, "Icons") become tags under
   the chips (same tag row component as Saved, with Past for ended months/packs out of season). No duplicate chips.
3. Top: one **Recent** row (recently used + favourites, most used first; hidden when empty), then a `#tplSeries` slot (empty div the
   Series builder fills later; render nothing now), then the grid.
4. Tapping a template opens the editor directly (no Peek/start sheet in between; Peek stays on long-press/⋯ if it exists). Check every
   path: Templates page, search results, Create's picker, Home, calendar "Make the design" — none should show an extra screen.
5. Same rule in Create's template picker (same folders/tags, same Recent row) — one shared piece if possible.
6. Tests `tests/bsr-tpl.mjs` + keep green: templates, tplfav, tpl-peek, tpl-season, tplteam, tplthumbs (if a suite), postpresets,
   nd-templates, got-talent, packs, create-search, search, taste, smoke.
