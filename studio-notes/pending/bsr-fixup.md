# bsr-fixup: tests follow folders + tags, Board uses the shared picker, flag tidy

## What changed (owner words)
- Board's Save now uses the same folder + tags picker as every other Save sheet (one folder, guessed from the size; tags optional, this month suggested).
- Old "is Team workflow / Remove background on?" checks removed from the engine (they were always on).
- Tests updated to the folder picker (no app behaviour changed for them): team-retry, review (Approved tag), calendar (Restock chip), create, video (+polish, timeline), hub-offline (folder menu check → folder chip offline), hub-fixes (part 2: chosen folder chip on screen), polish71 saved part (⋯ menu checks retired: folders are fixed), batch-saved, full (button names the folder), r6-nav, bsr-board (teamSave takes `folder`, picker selectors).

## Files
- lab/board-studio.js (openSave), assets/studio.js (flag checks only: cut row, rvSend, captions, design-sheet team rows). No new shell files, no new suites.

## Notes for the lead
- Port 8081 was taken by another builder's server mid-run; I moved to 8097. All results below are from 8097.
- Old Board CSS for `.bs-tags`/`.bs-sugg` is now unused (left in place).
- Also fixed: idea-draft, cal-make (chooseTeam), review part 1 "flag off" retired (Team workflow always on).

## Lessons
- Check your http-server is really yours (`readlink /proc/<pid>/cwd`) before trusting results.
