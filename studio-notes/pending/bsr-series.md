# bsr-series: Part 8, Content Series (branch `claude/bsr-series`), 3.57.0

## What changed (owner words)
- **Series** have their own page (`#series` lists them, `#series/<id>` is one series). A series page has a big **Make an episode**
  button, its **Templates**, its **Asset kit**, its **History** (every episode with date, topic and caption, oldest first or newest
  first, so a topic is never repeated), what is **Coming** (planned calendar posts + ideas of the series, each opens) and an optional
  **Caption style** (`{topic}` becomes the episode's topic: the design name after “·”). ⋯ menu: Edit (name, cover, folder), Archive
  (hidden, nothing deleted; Archived list with Bring back).
- **New series:** one sheet, four short steps: name (+ which folder its episodes go in, or by size) → cover (a saved design or a photo,
  optional) → asset sections (chips from the brand kit's asset groups + the team's asset folders) → a template (or “Save one later”).
  6 taps for the minimum.
- **Make an episode** opens the series' template in its editor with `?series=<id>` (several templates → a small pick; none → the newest
  episode or Add a template). Inside a series: the **Asset sheet** (tool pages) and Create's **Add** sheet show only the series kit with
  a “Show all assets” button; in “all” every other asset has a small **+** that adds it to this series. The **Save sheet** starts in the
  series' folder, adds the series name as a tag, fills the caption from the caption style, and the save links the design to the series.
  A design that already belongs to a series does the same without `?series`. Drafts keep the series (like `?idea`).
- **Templates of a series:** “Add” on the page joins a team template to the series, or makes a template from an episode (a copy; the
  episode stays). A series template is a team template with `series_id`, so it also shows on the Templates page as before.
- **Calendar:** “Plan one” on the series page plans a post of the series; every calendar post of a series shows a small series chip; the
  edit sheet has one optional **Series** row. **Ideas:** a series chip on the card and one optional Series row in the edit form.
- **Board:** Add from Studio → Series tab now appears (`StudioSeries.boardItems`, `BD.addSeriesItem` was already there).

## Improvements on the plan (and why)
- `series.folder` (new column): the plan said “pre-pick the series' folder” but had no place for it; «من الآخر؟» lives in Posts.
- `designs_touch` now also ignores `series_id` (like tags): linking episodes must not reorder Saved's Recent.
- No series filter chip row in Plan (it would add a row to every Plan page; the chip on each item + the series page's Coming cover it).
- Home “next planned episode”: **not added** (Today row has no room without making Home taller; Coming on the series page has it).

## Lead to-dos
1. **Migration (not applied):** `supabase/migrations/20261219150000_series.sql`, then run `20261219150000_series_check.sql`:
   query 1 = the series with counts (expected 20 Dec: «من الآخر؟» 5 episodes, 0 templates, 1 calendar item, cover yes; «بين الرفوف» 0),
   query 2 = linked designs with their `updated_at` = the backup's; queries 3–7 must return **no rows**.
   Backups: `private.backup_series_designs_20261219`, `private.backup_series_calendar_20261219`. Tested twice on a local Postgres 16
   (second run changes nothing; checks 3–7 empty). The seed names the series **«من الآخر؟»** (as the owner's saved designs are named;
   the owner's brief wrote «من الآخر»; it also matches an existing «من الآخر» row so no copy) and gives it the kit section
   `من الآخر · AI scenes` (the brand kit's own group for it) and folder Posts. Before it is applied: #series says “No series yet”,
   saving a series says “Series switch on once the owner updates the database.”, every other save works as before (series_id dropped).
2. **Templates row (one line)** in `showTemplates()` in `assets/studio.js`, after `tplApi` is made (the `#tplSeries` slot from bsr-tpl):
   `{ const el=$('templatesView').querySelector('#tplSeries'); if(el) lazy('series',{css:1}).then(S=>S.fillTemplatesRow(el,{B,esc,designs:()=>all,open:id=>openSeries(id),openAll:()=>openSeries(null)}),()=>{}); }`
   (`openSeries` is a function in `home()`, defined after `showTemplates`, hoisted.)
3. **Search (Part 9):** `localStorage studio:series:<brand>` holds the live series (kept fresh by Home 1.5 s after it opens and by the
   series pages); open one with `openSeries(id)` (hub) or `index.html#series/<id>`. Hub entry point for “All series” is only Templates
   (row) and search: add a Home/Templates way in if you want one more.
4. **sw.js shell:** add `assets/series.js`, `assets/series.css`.
5. `tests/run.mjs`: I removed a stray `,,` after the `^lab\/` row (it made `--changed` crash: “.for is not iterable”).
6. Board's `ST.openSave` → shared picker is the fixup builder's; Board pages now load `../assets/series.js` (lab/board.html).

## Files
- New: `assets/series.js`, `assets/series.css`, `tests/bsr-series.mjs`, `supabase/migrations/20261219150000_series.sql` + `_check.sql`.
- Changed: `assets/cloud.js` (bsr-series block: seriesList, getSeries, saveSeries, archiveSeries, seriesAddAsset, setSeries,
  seriesItems, seriesCover, seriesTemplateFrom; saveDesign passes `series_id`; designs() reads `series_id`; calendar/idea saves drop
  series_id while the column is missing), `tests/fakecloud.js` (mirror; `fakecloud-noseries=1`, `fakecloud-savecalls`),
  `assets/studio.js` (global `bsr-series` helpers → `Studio.series`; hub #series view + `openSeries`; tool(): kit filter, Save prefill,
  drafts; planDesign passes series_id), `assets/studio.css` (bsr-series block: kit bar, + button, series chip), `assets/calendar.js`,
  `assets/ideas.js`, `tools/create.js`, `lab/board.html`, `tests/run.mjs` (MAP row → `bsr-series`).

## Tests (port 8083, one at a time)
`bsr-series` 67/67 (390 light + dark, 1280 dark, Create, before-migration). Pass: smoke, save-rebuild, save-ios, saveflow (35),
resave, cloud-api (23), bsr-saved (47), ideas (73).
Red only from the folder change (old collection picker, fixup's job, not series): `full` (expects “Save to “Suite””), `calendar`
(`.cp-chips [data-col="Restocks"]`), `create` (`#crCol`), `idea-draft` + `cal-make` (`#teamCols [data-newcol]`), `bsr-board`
(`Studio.debug.teamSave({collections:['Restock']})` → “Pick a folder first.”: pass `folder:'Restock'`).

## What's New card (3.57.0)
**Series have their own page.** Open a series (from Templates) to make the next episode in one tap: only its assets show, and the Save
sheet already has its folder, tag and caption. Its history lists every past episode with date and caption, so a topic never repeats.

## Archived
Nothing moved. Archive of a series = `archived_at` (never deleted).

## Wording for approval
No new Arabic in the app. Seed names are the owner's own: «من الآخر؟», «بين الرفوف». English UI: “Series”, “Make an episode”,
“Asset kit”, “History”, “Coming”, “Caption style”, “Show all assets”, “Only this series”, “Plan one”, “Save one later”.

## Lessons for the skill
- A sheet that closes and then navigates (pushState / Studio.nav.go) must wait for the dialog's `close` event: its NAV drop steps back a
  moment later and otherwise pops the new address (`closeThen` in series.js).
- The hub's popstate handler also fires for every layer's Back step: a view that re-renders on popstate must check that its own
  address really changed (`serIdNow()!==serApi.id`).
- `tests/run.mjs` MAP must not contain holes (`,,`): `for…of` over a hole crashes `--changed`.
