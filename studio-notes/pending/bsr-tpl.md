# bsr-tpl: Part 6, Templates → folders + tags, one Recent row, straight into the editor (branch `claude/bsr-tpl`)

## What changed (owner words)
- Templates now uses the same folders as Saved: **All, Stories, Posts, Restock, Occasions** (Collabs and Games show once they hold templates). No more duplicate chips (the two "Icons", Team, Highlights, Reels, packs).
- Everything that is not a folder is a **tag** in a slim row under the chips (the same row as Saved): Highlights, Reels, Got Talent, GTA VI, team template tags (Omani cat, Quiz…). National Day sits in **Occasions** and is tagged National Day; out of season it folds under **Past**, like ended months.
- One **Recent** row at the top of All: templates you used plus your favourites, the most used first. Hidden until you use or star one. (The separate Favourites section is gone; stars still put favourites first in each folder.)
- Under Recent an empty `#tplSeries` slot for Series (Part 8); it hides while a folder or tag is chosen.
- Tapping a template still opens the editor at once (checked: Templates page, search, the occasion banner, the brand kit's pack button). Create's picker opens straight on a blank page; it only asks Add / Replace when the page already has work on it (kept: that protects work).
- Create's template picker: the same folder chips + tag row above its templates, search also matches folder and tag words, and its Recently used row uses the same list and order (most used first, favourites included).

## Engine (studio.js, region `bsr-tpl` after `/bsr-saved`)
`Studio.folders.tagRow(lists,{active,pastOpen,isPast})` (Saved now uses it too), `tplPlace(B,{folder,cat,catLabel,tool,format,tags})`,
`tplUse(id,brand)`, `tplRecent(max,brand)` (new key `studio:tplUses:<brand>` = use counts; `studio:tplRecent` now keeps 24). Kit: a pack's
`templateCat` may carry `folder:'Occasions'` (nd26 has it; PACKS.md + `_template/pack.js` say so). `templates.js` takes `folders` (old `cats` still works); remembered choice key is now `studio:tplCat2` (`Folder` or `Folder\nTag`).

## Files for sw.js
No new files. Changed shell files: assets/studio.js, assets/templates.js/.css, tools/create.js/.css, brands/1stchoice/packs/nd26/pack.js.

## Tests
- New `tests/bsr-tpl.mjs` (folders, tags, Past, Recent most-used, favourites in Recent, series slot, straight to editor, team templates in Games, Create picker). MAP: added to the `assets/templates.|brands/` row and a new `tools/create.(js|css)` row.
- Updated for folders/tags: templates, tplfav, tpl-season, postpresets, nd-templates, got-talent, gta6, packs, bk-packs, reels-hub, r6-nav, taste.
- Results (port 8092, one at a time): bsr-tpl, templates 80/0, tplfav, tpl-peek, tpl-season, tplteam, postpresets, nd-templates, got-talent, gta6, packs, bk-packs, reels-hub, create-search, search, bsr-saved 47/47, taste 35/0, smoke 19/0: all pass.
  r6-nav: all Templates checks pass; it then stops on Saved's old `#colChips [data-f="c:Restocks"]` (Part 1 folder change, for fixup).
- `node tests/run.mjs --dry --changed` crashes ("for is not iterable", tests/run.mjs:144) already at HEAD 6c8dd06, before my change: lead please look.
- Port 8082 was still taken by an old http-server from /home/user/studio-settings (pid 557, not mine, left running); I served on 8092.

## What's New card draft (3.55.0)
**Templates match Saved.** Templates now sit in the same folders as Saved, with tags under them (Highlights, Reels, Got Talent…), and past seasons fold into Past. Your most used templates and favourites wait in one Recent row at the top.

## Archived
Nothing.

## Wording
No Arabic. English: "Recent", "Past", "Team templates" (heading of the sign-in note in All).

## Lessons for the skill
- Moving a category from a chip to a tag touches many suites (packs, nd-templates, got-talent, gta6, reels-hub, bk-packs, r6-nav, taste): grep `tp-chip[data-id=` before changing chip ids.
- A pack's place in Templates comes from the kit (`templateCat.folder`), never hard-coded in the engine.

## For the lead / Series builder
- Series: fill `#tplSeries` inside `#templatesView`; it is hidden by CSS while a folder/tag is chosen (`.tp[data-filtered] .tp-series`). It survives redraws (outside `.tp-body`).
- Board's own template list (if any) was not touched.
