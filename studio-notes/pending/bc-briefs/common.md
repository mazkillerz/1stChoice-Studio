# Common rules (every builder of this round)
Read first: `CLAUDE.md`; then in `.claude/skills/studio-improver/SKILL.md` only the parts for your area (grep it), and `studio-notes/taste.md`.
- The owner's notes are examples: look for the same problem on every other screen in your area and fix it there too.
- Improve what exists, don't rebuild it. Every change makes Studio simpler; new controls stay out of the way. Few words on screen.
- Work ONLY in your worktree and branch. Serve it on your port: `npx http-server -p <port> -c-1 .` in the background from your worktree (check `readlink /proc/<pid>/cwd`). Never `git stash`, never `pkill -f`. Kill only your own server when done.
- Playwright is already linked (`/home/user/node_modules`). Suites read `BASE` (e.g. `BASE=http://127.0.0.1:8081/ node tests/board-touch.mjs`). Google Fonts / supabase.co are unreachable here: tests use `tests/fakecloud.js`.
- Hot files (`assets/studio.js`, `assets/studio.css`, `tests/run.mjs`): small, local edits; new CSS in one block marked `/* bc-<topic> */`. Prefer new files for new features. Do NOT touch: `VERSION`, `sw.js`, `studio-notes/changelog.md`, `PROGRESS.md`, the skill, README.
- Data: never delete files or data (archive to `_archive/<what> (2026-12-22)/`, `git add -f`). Do not run SQL or migrations on the live database; write migration files, the lead applies them.
- Saving goes only through the save service (`Studio.lab.teamSend`, `C.saveDesign`, `C.putFile`). Never add your own upload code.
- No 1st Choice names, colours or words in `assets/`, `tools/`, `lab/`. No invented Arabic.
- Phone first (390×844 touch, also 360), then 1280×800; light and dark; targets ≥ 44px (48 goal); Arabic RTL (`dir="auto"`).
- Write `tests/bc-<topic>.mjs` with real state waits (no fixed sleeps); add it to `tests/run.mjs` MAP. It must fail on the old code for each bug you fix. Then run it, `smoke`, `taste` and the suites of your area with JOBS=2. Testing stays light: no full sweep.
- Commit every working step on your branch. Commit messages end with:
  `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>` and `Claude-Session: https://claude.ai/code/session_01Y65H7Z8xYhL1SMpiB8zeyM`. Do not push, do not merge.
- Finish with `studio-notes/pending/bc-<topic>.md`: What's New draft (plain words for the team, short), new files for the sw.js shell, lessons, wording to approve.
- Do not spawn subagents. Final report to the lead under 250 words: root causes, what changed, tests run with real results (say what failed or was not checked), what the lead must wire.
