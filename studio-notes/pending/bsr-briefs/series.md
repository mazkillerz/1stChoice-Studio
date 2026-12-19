# Builder `series` (Part 8): Content Series. Effort: high.

Read `common.md`, then `PROGRESS.md` (the Series plan is the contract; improve it where the code shows a better way and say so in your note).

## Owner's words
1st Choice runs recurring content series (سلاسل), e.g. «بين الرفوف» and «من الآخر», and will add more. Build a Series space, fully
connected to templates, assets, ideas and the calendar. Each series has its own page:
- Its templates, ready to use.
- Its asset kit: a new series starts empty, and I pick only the asset sections it needs. Inside that series only those assets show,
  with a small "Show all assets" button to pull from anywhere else, and a quick "add to this series" tap.
- Its history: every past episode in order, with date and caption, so we never repeat a topic.
- What's coming: planned episodes on the calendar and ideas tagged for the series.
- An optional saved caption style (format and hashtags), so each new episode starts with the right caption.
Creating a new series: name it, pick a cover, choose asset sections, add a template. Done.

## Facts
- «من الآخر؟» today: 5 Create carousels (kind 'design', tool 'create', format post) named "من الآخر؟ · <topic>", in Posts with tag
  "December 2026"/"hoodie cat" (after the Part 1 migration); one calendar item posted 17 Dec. «بين الرفوف» has nothing saved yet.
- Folders + tags are live (Part 1): `designs.tags`, `brand.folders`, the shared folder+tags picker in the Save sheet.
- Templates page was rebuilt in Part 6 with a `#tplSeries` slot at the top for you to fill (check the merged code).

## Build
1. Migration `supabase/migrations/20261219150000_series.sql` (do NOT apply): table `series` + `series_id` on designs, calendar_items,
   ideas (nullable uuid, index), RLS one policy; plus a seed block that creates the two series for brand '1stchoice' (idempotent by name)
   and links the five «من الآخر؟» designs (by name prefix) and their calendar item. Backup first for the updates.
2. `assets/series.js/.css` (lazy, `window.StudioSeries`), cloud functions in cloud.js marked `/* bsr-series */` (list, get, save,
   archive (never delete), link design/calendar/idea, add asset ref) with missing-table fallbacks, mirrored in fakecloud.
3. Hub: a Series view (`#series`, `#series/<id>`) with Back via Studio.nav + hub memory; entries: Templates `#tplSeries` row, Plan
   (a series chip on calendar items and ideas, a series filter), Home (next planned episode if any, only if it fits the existing Today row
   without making Home taller), search (Part 9 will index; give `StudioSeries.list()` a cached `studio:series:<brand>` for it).
4. Series page: cover + name, **Make an episode** (opens the series' first template in its editor with `?series=<id>`; several
   templates → a small pick), Templates, Asset kit, History (oldest → newest or newest first with a toggle: date, picture, caption,
   topic = the name after "·"), Coming (calendar items with a date ≥ today + ideas of the series, each opens), Caption style (edit).
   "⋯" menu: Edit, Archive.
5. New series sheet: one sheet, 4 short steps (name, cover from a saved design or a photo, asset sections as chips from the brand kit's
   asset groups + team asset sections, a template: pick an existing template or "Save one later"), Done. Under 6 taps for the minimum.
6. Editors with `?series=<id>` (tool pages `tool()`, Create, and Board if trivial): the Asset sheet / Add sheet shows only the series kit
   (its sections + its added assets) with a small "Show all assets" button; in "all" mode every other asset has a quick "+ Add to this
   series". The Save sheet pre-picks the series' folder + adds the series name as a tag + fills caption from the caption style
   (`{topic}` = the design name after "·"), and saving links `series_id`. Keep `?series` in drafts like `?idea`/`?post` (see SKILL.md Round 8
   notes `ideaKeep`/`postKeep`). A series template saved from the series page ("Save as a series template") sets series_id + kind template.
7. Calendar: planning a post from the series page sets series_id; the calendar sheet shows a series picker (optional, one row).
   Ideas: a series chip on the idea form (optional).
8. Tests `tests/bsr-series.mjs` (create a series in ≤ 6 taps, page sections, Make an episode → editor with series kit + Show all + add
   to series, save → history + tag + caption filled, calendar item + idea show in Coming, archive keeps data, 390 light/dark + 1280),
   and keep green the suites mapped to the files you touch (calendar, ideas, templates, full, create, saveflow, smoke…).
