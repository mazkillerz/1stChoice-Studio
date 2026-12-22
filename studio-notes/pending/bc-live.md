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
1. The database update is applied (lead, 22 Dec).
2. Merged with 3.59.0 (bc-work + bc-layers), conflicts solved. The three new files are in `sw.js`; the version is not bumped.
3. A board that was put away is out of Saved, Move to, series pages and Unfinished (Mine and Team). Sharing keeps its folder, tags and series.
4. Try the preview with two real devices before the owner gets it (list below).

## Only proven against the fake
Tests use the real supabase-js and Yjs, but a made-up database and Realtime server (`tests/_supa.mjs`). Not proven:
- the security rules and the private-channel rules on a real project, with a real sign-in
- real delays, the real limits, sign-in renewal during a long session
- Safari on a real iPhone: leaving the app, coming back, bad signal
Free plan limits from Supabase's docs: 100 messages a second, 256 KB a message. Changes go out at most every 80 ms and anything over 60 KB goes through the table. Pointers: up to 20 a second a person, 8 when more than 3 others are there. Several people moving at once can reach 100, because delivery to each person may count too (not checked). A lost message is caught up from the table. The connection and presence limits were not checked.

## Behaviour to know
- A shared board is never "unfinished": it saves itself. The copy that stays after sharing ends is only listed once it changes.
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

- taste "the page does not scroll while a dialog is open" is an old race in `NAV` (`assets/studio.js`, `flush` / `landed`), not live boards. Closing a dialog remembers the scroll place, steps back in history, then puts that place back. Anything scrolled in between is thrown back (26 ms in the recorded failure). The code before this branch does it 10 of 10 times when the scroll lands in that gap. Not changed here. Possible fix: put the place back only if nothing but the step itself moved the page.
- `#unfinished` opened by its address could ask for the team's list before Home was ready (error swallowed, "Nothing from the team"). It now starts last.

## Wording to approve
English only: "Share with team", "Everyone on the team can open and change it. It saves by itself.", "Saved to team", "Live", "Live: changes show up as they happen.", "Changed by two", "Work on a board together". No new Arabic.
