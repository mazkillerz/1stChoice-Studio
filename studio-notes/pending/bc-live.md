# bc-live: Share with team, and working on a board together

## What's New (draft)
**New**
- Share with team: one switch at the top of every board. On = it's in Team boards and Saved, and it saves itself.
- Turn it off and your copy stays. The team's copy is put away, not deleted.
- Two people can change the same shared board. Both changes stay.

**Fixes**
- Boards saved to the team now say who saved them.

**Preview, off** `[flag:live]`
- Work on a board together: see each other's changes and pointers as they happen.

## For the lead
1. Apply `supabase/migrations/20261222130000_board_live.sql`, then run `…_board_live_check.sql`. Not applied and never run on a real database. Before it, the Share switch says "Sharing switches on once the owner updates the database."
2. `sw.js` shell: `lab/board-share.js`, `lab/board-live.js`, `assets/vendor/yjs/yjs.js`; bump the cache.
3. Merge with `claude/bc-work` has two conflicts:
   - `assets/cloud.js` saveDesign1: keep `put({...})` (this branch; it guards against overwriting) and take `'series_id' in extra` from bc-work.
   - `assets/cloud.js` end: put `wipList,wipPut,wipDone,wipSeen` in the `StudioCloud={…}` list and keep the whole bc-live block after it.
   - `tests/run.mjs`: keep both sets of lines, one `^lab/` line with `bc-live` in it.
4. Try the preview with two real devices before the owner gets it (list below).

## Only proven against the fake
Tests use the real supabase-js and Yjs, but a made-up database and Realtime server (`tests/_supa.mjs`). Not proven:
- the migration, its security rules and the private-channel rules on a real project
- real delays, the real limits, sign-in renewal during a long session
- Safari on a real iPhone: leaving the app, coming back, bad signal
Free plan limits from Supabase's docs: 100 messages a second, 256 KB a message. Changes go out at most every 80 ms and anything over 60 KB goes through the table. Pointers: up to 20 a second a person, 8 when more than 3 others are there. Several people moving at once can reach 100, because delivery to each person may count too (not checked). A lost message is caught up from the table. The connection and presence limits were not checked.

## Behaviour to know
- The table `board_updates` is the truth; the channel only makes it quick. Rows are folded into `board_snapshots` after 120.
- One person (lowest id on screen) keeps the saved design fresh, about 6 s after the last change.
- Someone without the preview still works by saving; their save is taken into the live board.
- Two people set the same thing at the same moment: one value wins, the same for both. Changed while someone deletes it: same result for both.
- A frame deleted while someone puts a thing in it: the thing stays on the board where it was.
- Live photos sit in the bucket under `<design>/live/` and stay until the design is deleted.

## Lessons
- Never trust an "unsent" list alone. On opening, put the local document on a copy of the table; what the copy didn't know is what is missing.
- The browser's database may not finish when a page closes. Unsent changes also go to localStorage, which always does.
- The board kept on the device is saved 0.9 s late. Compared with the newer live document it looked like "you deleted this" and would have taken it back for everyone.
- "Red under load, green alone" was three real bugs. Repeat a flaky suite 4 at a time before calling it a flake.
- `lab.mjs` "no console errors" is flaky before this branch too (1 of 6 runs): the test itself blocks the series request on Home.

## Wording to approve
English only: "Share with team", "Everyone on the team can open and change it. It saves by itself.", "Saved to team", "Live", "Live: changes show up as they happen.", "Changed by two", "Work on a board together". No new Arabic.
