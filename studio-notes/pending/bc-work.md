# bc-work: unfinished work, Series on save, Move to, series page

## What's New (draft)
- **See all your unfinished work.** Home → Continue editing → See all. Boards are there too, and open straight back on the Board. Mine · Team shows whose it is.
- **Team’s unfinished work.** You see the name, a small picture and whose phone it is on. It opens on that phone until they save it.
- **Series when you save.** Every Save sheet, the Board’s too, has an optional Series next to the folder.
- **Move to.** One button moves designs and boards to a folder or a series, one or many. Undo puts them back.
- **Series pages.** Got Talent shows its templates. Add puts saved designs in a series, many at once.

## To wire (lead)
- sw.js shell: `assets/moveto.js`, `assets/unfinished.js`, `assets/unfinished.css`, `assets/wip.js`.
- Apply `supabase/migrations/20261222120000_work_in_progress.sql` (new table only, safe to run twice). Before it, everything works; the Team list shows only designs in review. Not run against a real database here.
- Move the 12 old Got Talent designs (database).
- Any other series with kit templates: add it to `series:[…]` in `brands/1stchoice/brand.js`.

## Good to know
- Teammates see the name and a small picture (160 px) of each other’s unfinished work.
- Save pictures moved from Home to the Unfinished page (Select). Home shows the 12 newest.
- A board is unfinished when it has something on it and is not in Saved, or changed since it was saved. Boards already in Saved before this version count from the next time they are opened. "Take off this list" never touches the board.

## Lessons
- Compare a board with a fingerprint of its layers, not its date: opening or zooming a board changes the date.
- An update sends `series_id` only when someone touched the Series row; otherwise it would undo a move made on another phone.
- No foreign key on "quiet" tables: one stale link refuses the whole batch and nobody sees it.

## Wording to approve
English only, no new Arabic: "Unfinished", "On their devices, or in review", "Not saved to the team yet, so it opens only on that device", "Take off this list".
